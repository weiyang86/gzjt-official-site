/** 党建群团板块统一主视觉底图，板块下全部栏目页共用。 */
export const partyMassesBanner = '/img/party-masses-banner.jpg';

/** 各栏目/模块页 banner 配图：优先保证主要栏目互不重复，公司及部门栏目按业务语义选用。 */
const channelBanners: Record<string, string> = {
  // 新闻中心
  'group-news': '/img/banner-05.jpg',
  'gov-briefs': '/img/banner-01.jpg',
  'gov-briefs-provincial': '/img/banner-03.jpg',
  'gov-briefs-prefecture': '/img/banner-04.jpg',
  'industry-news': '/img/banner-06.jpg',
  'media-focus': '/img/banner-02.jpg',

  // 业务动态
  'business-project-construction': '/img/module-14.jpg',
  'business-operation-management': '/img/module-16.jpg',
  'business-safety-environment': '/img/module-35.jpg',
  'business-reform-dynamics': '/img/module-34.jpg',
  'business-law-based-governance': '/img/module-42.jpg',
  'business-grassroots-dynamics': '/img/module-36.jpg',
  'business-1344-strategy': '/img/module-37.jpg',
  'business-investment-development': '/img/module-40.jpg',
  'sector-construction': '/img/module-15.jpg',
  'sector-services': '/img/module-17.jpg',
  'sector-transport-energy': '/img/module-18.jpg',
  'sector-transport-tourism': '/img/module-33.jpg',
  'sector-concession-services': '/img/module-23.jpg',
  'sector-emerging-industries': '/img/module-21.jpg',

  // 党建群团：板块首页与全部子栏目统一使用同一张底图
  'party-mass': partyMassesBanner,
  'party-grassroots-building': partyMassesBanner,
  'party-themed-education': partyMassesBanner,
  'party-20th-congress-study': partyMassesBanner,
  'party-special-study': partyMassesBanner,
  'party-union-work': partyMassesBanner,
  'party-youth-work': partyMassesBanner,
  'party-united-front-work': partyMassesBanner,
  'party-congress-focus': partyMassesBanner,

  // 廉洁建投
  'clean-discipline-work': '/img/module-39.jpg',
  'clean-party-rules': '/img/banner-07.jpg',
  'clean-warning-education': '/img/banner-08.jpg',
  'clean-party-inspection': '/img/banner-09.jpg',

  // 社会责任
  'responsibility-rural-revitalization': '/img/module-26.jpg',
  'responsibility-volunteer-service': '/img/module-27.jpg',
  'responsibility-public-welfare': '/img/module-25.jpg',
  'responsibility-emergency-rescue': '/img/module-30.jpg',

  // 信息公开
  'disclosure-basic-information': '/img/module-19.jpg',
  'disclosure-major-matters': '/img/module-22.jpg',
  'disclosure-operating-results': '/img/module-24.jpg',
  'disclosure-recruitment': '/img/module-28.jpg',
  'disclosure-personnel-management': '/img/module-29.jpg',
  'disclosure-public-notices': '/img/module-38.jpg',
  'disclosure-procurement-platform': '/img/banner-10.jpg',
  'disclosure-smart-road-platform': '/img/banner-11.jpg',
  'recruitment-internal-selection': '/img/banner-12.jpg',
  'recruitment-campus': '/img/banner-13.jpg',
  'recruitment-social': '/img/legacy-05.jpg',
  'announcements': '/img/legacy-06.jpg',
  'reli-notice': '/img/legacy-07.jpg',
  'zhaobiao-notice': '/img/legacy-08.jpg',
  'notice-notice': '/img/module-32.jpg',
};

/** 公司栏目按公司业务类型配图，避免所有公司页都是同一张路桥图。 */
const companyBanners: Array<[string, string]> = [
  ['company-zhongyou-jinhongda', '/img/module-23.jpg'],
  ['company-sichuan-jianjian-tianlu', '/img/module-15.jpg'],
  ['company-survey-design', '/img/company-survey-design.jpg'],
  ['company-low-altitude-flight', '/img/module-21.jpg'],
  ['company-consulting', '/img/company-consulting.jpg'],
  ['company-enterprise-management', '/img/company-enterprise-management.jpg'],
  ['company-tianlu-supply-chain', '/img/company-supply-chain.jpg'],
  ['company-tianlu-construction', '/img/company-tianlu-construction.jpg'],
  ['company-project-management', '/img/company-project-management.jpg'],
];

const fallbackBanners = [
  '/img/module-14.jpg', '/img/module-16.jpg', '/img/module-17.jpg', '/img/module-18.jpg',
  '/img/module-19.jpg', '/img/module-20.jpg', '/img/module-22.jpg', '/img/module-24.jpg',
  '/img/module-25.jpg', '/img/module-26.jpg', '/img/module-27.jpg', '/img/module-28.jpg',
  '/img/module-29.jpg', '/img/module-30.jpg', '/img/module-31.jpg', '/img/module-32.jpg',
  '/img/module-33.jpg', '/img/module-34.jpg', '/img/module-35.jpg', '/img/module-36.jpg',
  '/img/module-37.jpg', '/img/module-38.jpg', '/img/module-39.jpg', '/img/module-40.jpg',
  '/img/module-41.jpg', '/img/module-42.jpg',
];

export function getChannelBanner(slug?: string) {
  if (!slug || slug === 'all') return '/img/banner-05.jpg';
  if (channelBanners[slug]) return channelBanners[slug];
  const company = companyBanners.find(([prefix]) => slug.startsWith(prefix));
  if (company) return company[1];
  let hash = 0;
  for (let index = 0; index < slug.length; index += 1) {
    hash = (hash * 31 + slug.charCodeAt(index)) >>> 0;
  }
  return fallbackBanners[hash % fallbackBanners.length];
}
