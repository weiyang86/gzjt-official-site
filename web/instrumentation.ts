const SIX_HOURS = 6 * 60 * 60 * 1000;

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  // 只在生产服务进程内启用定时抓取，避免本地开发误写线上数据；手动触发请调用 /api/cron/gov-briefs。
  if (process.env.NODE_ENV !== 'production') return;
  if (process.env.GOV_BRIEFS_CRON_DISABLED === 'true') return;

  const holder = globalThis as typeof globalThis & { __gzjtGovBriefsTimer?: ReturnType<typeof setInterval> };
  if (holder.__gzjtGovBriefsTimer) return;

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { syncGovBriefs } = await import('./lib/cms/gov-briefs');
    const run = () => {
      syncGovBriefs().catch((error) => {
        console.error('[gov-briefs] 定时同步失败', error);
      });
    };
    setTimeout(run, 15_000);
    holder.__gzjtGovBriefsTimer = setInterval(run, SIX_HOURS);
  }
}
