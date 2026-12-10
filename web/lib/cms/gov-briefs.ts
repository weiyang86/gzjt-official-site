import { allRows, call } from './api-store';

export type GovBriefChannel = {
  id: string;
  name: string;
  source: string;
  listUrl: string;
};

export type GovBriefItem = {
  title: string;
  date: string;
  url: string;
  source: string;
};

const PROVINCE_LIST_URL = 'https://www.sc.gov.cn/10462/c110462/list_ft.shtml';
const PREFECTURE_LIST_URL = 'http://www.gzz.gov.cn/site-service/c/manuscript/getManuscriptListByColumnId';

export const govBriefChannels: GovBriefChannel[] = [
  { id: '596deff5-ce1a-4106-bdb8-5ea90f08a3c9', name: '省委、省政府', source: '四川省人民政府', listUrl: PROVINCE_LIST_URL },
  { id: 'c0fa0a28-6846-4c0c-af04-ca25ab752b74', name: '州委、州政府', source: '甘孜州人民政府', listUrl: PREFECTURE_LIST_URL },
];

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const KEEP_PER_CHANNEL = 5;

const decodeHtml = (value: string) => value
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&ldquo;/g, '“')
  .replace(/&rdquo;/g, '”')
  .replace(/\s+/g, ' ')
  .trim();

async function fetchProvinceBriefs(size = 20): Promise<GovBriefItem[]> {
  const response = await fetch(PROVINCE_LIST_URL, {
    headers: { 'User-Agent': BROWSER_UA, Accept: 'text/html,application/xhtml+xml' },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`四川省政府列表请求失败：${response.status}`);
  const html = await response.text();
  const pattern = /<a[^>]+href="([^"]+)"[^>]*title='([^']+)'[^>]*>[\s\S]*?<\/a>\s*<span>\s*\((\d{4}-\d{2}-\d{2})\)/g;
  const items: GovBriefItem[] = [];
  for (const match of html.matchAll(pattern)) {
    const href = match[1];
    const title = decodeHtml(match[2]);
    const date = match[3];
    if (!title || !date) continue;
    const url = /^https?:\/\//i.test(href) ? href : `https://www.sc.gov.cn${href}`;
    items.push({ title, date, url, source: '四川省人民政府' });
  }
  const unique = new Map(items.map((item) => [`${item.title}|${item.date}`, item]));
  return [...unique.values()]
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, size);
}

async function fetchPrefectureBriefs(size = 20): Promise<GovBriefItem[]> {
  const response = await fetch(PREFECTURE_LIST_URL, {
    method: 'POST',
    headers: {
      'User-Agent': BROWSER_UA,
      'Content-Type': 'application/json',
      Referer: 'http://www.gzz.gov.cn/gzyw',
    },
    body: JSON.stringify({ columnId: 8, current: 1, size, type: true, orderByType: 0 }),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`甘孜州政府列表请求失败：${response.status}`);
  const payload = await response.json() as { data?: { records?: Array<Record<string, unknown>> } };
  const records = payload.data?.records || [];
  const items = records.map((record) => {
    const id = String(record.id ?? '');
    const folder = String(record.columnFolder ?? 'gzyw');
    const releaseTime = String(record.releaseTime ?? record.time ?? '');
    return {
      title: decodeHtml(String(record.title ?? '')),
      date: releaseTime.slice(0, 10),
      url: id ? `http://www.gzz.gov.cn/${folder}/article/${id}` : 'http://www.gzz.gov.cn/gzyw',
      source: '甘孜州人民政府',
      releaseTime,
    };
  }).filter((item) => item.title && item.date);
  return items
    .sort((left, right) => right.releaseTime.localeCompare(left.releaseTime))
    .slice(0, size)
    .map(({ releaseTime: _releaseTime, ...item }) => item);
}

const briefContent = (item: GovBriefItem) => [
  `<p>来源：${item.source}</p>`,
  `<p>发布日期：${item.date}</p>`,
  `<p><a href="${item.url}" target="_blank" rel="noopener noreferrer">阅读原文</a></p>`,
].join('');

const briefFields = (item: GovBriefItem, channel: GovBriefChannel) => ({
  title: item.title,
  content: briefContent(item),
  summary: '',
  cover: '',
  status_: 'published',
  publish_at: `${item.date} 00:00:00`,
  main_channel: channel.id,
  source: channel.source,
  is_top: '',
  is_home_recommend: '',
  author: '',
  sort: '',
  subtitle: '',
  news_subcategory: '',
  related_company: '',
  related_sector: '',
  attachments: [],
  source_file: '',
});

type ExistingArticle = Record<string, unknown> & { rowId?: string; title?: string; status_?: string; publish_at?: string };

async function syncChannel(channel: GovBriefChannel, items: GovBriefItem[]) {
  const rows = (await allRows('articles')) as ExistingArticle[];
  const existing = rows
    .filter((row) => String(row.main_channel || '').includes(channel.id))
    .map((row) => ({ ...row, title: decodeHtml(String(row.title || '')) }));

  const byTitle = new Map(existing.map((row) => [String(row.title), row]));
  const merged = new Map<string, { item?: GovBriefItem; row?: ExistingArticle; date: string }>();
  existing.forEach((row) => {
    merged.set(String(row.title), { row, date: String(row.publish_at || '').slice(0, 10) });
  });
  items.forEach((item) => {
    const key = item.title;
    const current = merged.get(key);
    merged.set(key, { item, row: current?.row, date: item.date });
  });

  const ordered = [...merged.entries()]
    .sort((left, right) => right[1].date.localeCompare(left[1].date));
  const keep = new Set(ordered.slice(0, KEEP_PER_CHANNEL).map(([title]) => title));

  let created = 0;
  let restored = 0;
  let offline = 0;

  for (const [title, entry] of ordered) {
    const shouldKeep = keep.has(title);
    if (shouldKeep && !entry.row && entry.item) {
      await call('articles', 'create', {
        rows: [{ fields: Object.entries(briefFields(entry.item, channel)).map(([id, value]) => ({ id, value })) }],
        triggerWorkflow: false,
      });
      created += 1;
    } else if (shouldKeep && entry.row && entry.row.status_ !== 'published') {
      await call('articles', 'update', {
        rowIds: [entry.row.rowId],
        fields: [{ id: 'status_', value: 'published' }],
        triggerWorkflow: false,
      });
      restored += 1;
    } else if (!shouldKeep && entry.row && entry.row.status_ === 'published') {
      await call('articles', 'update', {
        rowIds: [entry.row.rowId],
        fields: [{ id: 'status_', value: 'draft' }],
        triggerWorkflow: false,
      });
      offline += 1;
    }
  }

  return { channel: channel.name, fetched: items.length, existing: existing.length, created, restored, offline, kept: keep.size };
}

let running: Promise<unknown> | null = null;

export async function syncGovBriefs() {
  if (running) return running;
  running = (async () => {
    const results = [];
    for (const channel of govBriefChannels) {
      try {
        const items = channel.id === govBriefChannels[0].id
          ? await fetchProvinceBriefs()
          : await fetchPrefectureBriefs();
        results.push(await syncChannel(channel, items.slice(0, KEEP_PER_CHANNEL)));
      } catch (error) {
        console.error(`[gov-briefs] ${channel.name} 同步失败`, error);
        results.push({ channel: channel.name, error: error instanceof Error ? error.message : String(error) });
      }
    }
    return { syncedAt: new Date().toISOString(), results };
  })().finally(() => { running = null; });
  return running;
}
