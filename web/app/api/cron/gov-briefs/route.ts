import { NextResponse } from 'next/server';
import { syncGovBriefs } from '@/lib/cms/gov-briefs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const authorized = (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const url = new URL(request.url);
  const provided = request.headers.get('x-cron-secret') || url.searchParams.get('secret') || '';
  return provided === secret;
};

async function run(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    const result = await syncGovBriefs() as Record<string, unknown>;
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : '同步失败' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
