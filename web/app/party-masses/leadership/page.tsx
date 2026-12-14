import { ModuleSinglePage } from '@/app/site-pages';
import { getPartyMassesBannerCover } from '@/lib/cms';
import { partyMassesBanner } from '@/lib/cms/module-banners';

export const dynamic = 'force-dynamic';

export default async function Page() {
  // 板块底图由后台「页面内容管理 → 党建群团 → 板块主视觉」维护，未配置时用内置底图。
  const cover = (await getPartyMassesBannerCover()) || partyMassesBanner;
  return (
    <ModuleSinglePage
      moduleCode="party-building"
      fallbackTitle="党建引领"
      kicker="PARTY BUILDING"
      active="partyMasses"
      cover={cover}
      parent={{ title: '党建群团', href: '/news?channel=party-mass' }}
    />
  );
}
