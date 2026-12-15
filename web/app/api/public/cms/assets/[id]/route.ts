import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { cmsPublicAssetFetch, CmsRequestError } from '@/lib/cms/client';

/** 可压缩处理的位图类型；其它类型（PDF、SVG、视频等）保持原始字节返回。 */
const resizableTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
/** 未指定宽度时的默认上限：超过该宽度的原图按比例缩小，避免 8K 原图直接下发。 */
const defaultMaxWidth = 1600;
const defaultQuality = 76;
const maxWidth = 3840;
const minWidth = 64;
const derivativeCacheDir = () => process.env.CMS_ASSET_CACHE_DIR || path.resolve(process.cwd(), '.data/cms-asset-cache');
const derivativeCacheControl = 'public, max-age=31536000, immutable';

type ImageFormat = 'webp' | 'jpeg' | 'png';
type SharpFactory = typeof import('sharp');

/** 运行时动态加载 sharp；生产环境未安装时返回 null，由调用方退回原图。 */
const loadSharp = async (): Promise<SharpFactory | null> => {
  try {
    const imported = await import('sharp');
    return (imported as unknown as { default?: SharpFactory }).default || (imported as unknown as SharpFactory);
  } catch {
    return null;
  }
};

const parseWidth = (value: string | null) => {
  const width = Number(value);
  if (!Number.isFinite(width) || width < minWidth) return 0;
  return Math.min(Math.round(width), maxWidth);
};

const parseQuality = (value: string | null) => {
  const quality = Number(value);
  if (!Number.isFinite(quality)) return defaultQuality;
  return Math.min(Math.max(Math.round(quality), 40), 90);
};

const resolveFormat = (value: string | null, accept: string): ImageFormat => {
  if (value === 'webp' || value === 'jpeg' || value === 'png') return value;
  return accept.includes('image/webp') ? 'webp' : 'jpeg';
};

const passthrough = (bytes: Buffer, contentType: string, cacheControl: string) => new Response(
  new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) as unknown as BodyInit,
  {
    status: 200,
    headers: {
      'content-type': contentType,
      'content-length': String(bytes.length),
      'cache-control': cacheControl,
    },
  },
);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const assetResponse = await cmsPublicAssetFetch(id);
    const contentType = (assetResponse.headers.get('content-type') || 'application/octet-stream').toLowerCase().split(';')[0].trim();
    const originCacheControl = assetResponse.headers.get('cache-control') || 'public, max-age=604800';
    const bytes = Buffer.from(await assetResponse.arrayBuffer());
    const url = new URL(request.url);
    const original = () => passthrough(bytes, contentType, originCacheControl);

    if (!resizableTypes.has(contentType) || url.searchParams.get('raw') === '1') return original();

    const quality = parseQuality(url.searchParams.get('q'));
    const format = resolveFormat(url.searchParams.get('f'), request.headers.get('accept') || '');
    const requestedWidth = parseWidth(url.searchParams.get('w'));

    const sharp = await loadSharp();
    // 生产环境若未安装 sharp，则退回原始图片，保证功能不受影响。
    if (!sharp) return original();

    const metadata = await sharp(bytes).metadata().catch(() => null);
    const sourceWidth = Number(metadata?.width || 0);
    const sourceHeight = Number(metadata?.height || 0);
    if (!sourceWidth) return original();

    const targetWidth = Math.min(sourceWidth, requestedWidth || defaultMaxWidth);
    const needsResize = targetWidth < sourceWidth;
    const needsReencode = contentType !== `image/${format === 'jpeg' ? 'jpeg' : format}` || bytes.length > 800 * 1024;
    // 小图且无需缩放时直接返回原图，避免重复压缩与格式变化。
    if (!needsResize && !needsReencode) return original();

    // WebP 单边上限 16383px，超长图（如长截图）改回 JPEG，避免编码失败。
    const targetHeight = sourceHeight && sourceWidth ? Math.round(sourceHeight * targetWidth / sourceWidth) : 0;
    const outputFormat: ImageFormat = format === 'webp' && targetHeight > 16000 ? 'jpeg' : format;

    const extension = outputFormat === 'jpeg' ? 'jpg' : outputFormat;
    const cacheFile = path.join(derivativeCacheDir(), `${id}-w${targetWidth}-q${quality}.${extension}`);
    try {
      const cached = await readFile(cacheFile);
      return passthrough(cached, `image/${outputFormat}`, derivativeCacheControl);
    } catch {
      // 未命中缓存，继续生成。
    }

    try {
      const pipeline = sharp(bytes).resize({ width: targetWidth, withoutEnlargement: true });
      const output = outputFormat === 'webp'
        ? await pipeline.webp({ quality }).toBuffer()
        : outputFormat === 'png'
          ? await pipeline.png({ compressionLevel: 9 }).toBuffer()
          : await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer();

      await mkdir(derivativeCacheDir(), { recursive: true }).catch(() => undefined);
      await writeFile(cacheFile, output).catch(() => undefined);

      return passthrough(output, `image/${outputFormat}`, derivativeCacheControl);
    } catch {
      // 压缩失败（异常图片、格式不支持等）时退回原图，保证页面图片始终可用。
      return original();
    }
  } catch (error) {
    if (error instanceof CmsRequestError) {
      return NextResponse.json(
        { error: { code: 'PUBLIC_ASSET_FETCH_FAILED', message: error.message } },
        { status: error.status || 500 },
      );
    }
    return NextResponse.json(
      { error: { code: 'PUBLIC_ASSET_FETCH_FAILED', message: 'Asset fetch failed' } },
      { status: 500 },
    );
  }
}
