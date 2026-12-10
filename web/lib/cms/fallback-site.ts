import type { BusinessSector, Company, HistoryTimelineItem, PageContent } from '@/types/cms';

export const fallbackHistoryTimeline: HistoryTimelineItem[] = [
  {
    id: 'history-predecessor',
    year: '前身',
    title: '甘孜州交通基础设施建设领导小组办公室',
    description: '承担交通基础设施建设相关组织协调工作，为后续集团化运作奠定基础。',
    sort: 10,
  },
  {
    id: 'history-2018-05',
    year: '2018.05',
    title: '组建甘孜州交通投资建设集团有限公司',
    description: '根据改革发展需要，正式推进市场化、集团化、专业化建设。',
    sort: 20,
  },
  {
    id: 'history-2018-12',
    year: '2018.12',
    title: '更名为甘孜州交通和城乡建设投资集团有限公司',
    description: '甘孜州城投公司整体划入集团，交通与城乡建设职责进一步整合。',
    sort: 30,
  },
  {
    id: 'history-2025-05',
    year: '2025.05',
    title: '更名为甘孜州建设投资集团有限公司',
    description: '企业名称与发展定位更加统一，持续服务全州交通和城乡基础设施建设。',
    sort: 40,
  },
];

export const fallbackSinglePages: PageContent[] = [
  {
    id: 'about',
    title: '集团概况',
    slug: 'about',
    cover: '/img/banner-07.jpg',
    status: 'published',
    content: '<p>甘孜州建设投资集团有限公司为州属一级国有企业，是甘孜州交通和城乡基础设施建设的重要实施主体与国有资本运营平台。</p><p>集团主要承担全州政府性投资交通和城乡基础设施项目的投融资、建设、开发、资产经营等职责，经营范围涉及交通和城乡基础设施工程的建设、管理、测绘、勘察、监理、检测等业务。</p><p>集团以交通产业为引领，统筹基础设施建设、资产经营和产业协同发展，持续服务全州经济社会高质量发展。</p>',
  },
  {
    id: 'party',
    title: '党建群团',
    slug: 'party',
    cover: '/img/banner-10.jpg',
    status: 'published',
    content: '<p>坚持党建引领，凝聚奋进力量，推动企业高质量发展。聚焦理论学习、基层党建、工会青年、统战工作等重点板块。</p>',
  },
  {
    id: 'business-dynamics',
    title: '业务动态',
    slug: 'businessDynamics',
    cover: '/img/banner-01.jpg',
    status: 'published',
    content: '<p>业务动态集中发布集团重点项目推进、经营管理、工程服务、协同发展等业务一线信息，展示建设运营与改革发展的最新成果。</p>',
  },
  {
    id: 'clean-gov',
    title: '廉洁建投',
    slug: 'cleanGov',
    cover: '/img/banner-02.jpg',
    status: 'published',
    content: '<p>廉洁建投围绕纪律监督、廉洁教育、作风建设和风险防控展示集团清廉国企建设成果，持续营造风清气正的发展环境。</p>',
  },
  {
    id: 'responsibility',
    title: '社会责任',
    slug: 'responsibility',
    cover: '/img/banner-13.jpg',
    status: 'published',
    content: '<p>聚焦乡村振兴、公益活动、环保建设与社会贡献，形成可量化、可持续的责任体系与成果展示。</p>',
  },
  {
    id: 'contact',
    title: '联系我们',
    slug: 'contact',
    cover: '/img/banner-05.jpg',
    status: 'published',
    content: '<p>欢迎通过业务咨询、合作对接等方式与我们取得联系。联系方式由后台“联系我们配置”统一维护。</p>',
  },
  {
    id: 'projects',
    title: '重点项目',
    slug: 'projects',
    cover: '/img/banner-08.jpg',
    status: 'published',
    content: '<p>重点项目集中呈现集团重点交通、城乡基础设施、产业与文旅项目，展现服务区域发展和民生改善的建设成果。</p>',
  },
];

// 官网业务板块按《宣传手册》"1344"四大产业布局统一为 4 个。
export const canonicalBusinessSectorSlugs = ['construction', 'construction-service', 'franchise-operation', 'emerging-industry'] as const;

export const fallbackBusinessSectors: BusinessSector[] = [
  { id: 'construction', name: '建设施工', title: '建设施工', slug: 'construction', cover: '/img/sector-construction.jpg', intro: '巩固公路、房建、市政工程施工传统优势，向城市更新、乡村振兴、铁路、养护、大中修等多领域业务拓展。', undertaker: '建设公司及其他合资施工企业', status: 'published' },
  { id: 'construction-service', name: '建设服务', title: '建设服务', slug: 'construction-service', cover: '/img/sector-service.jpg', intro: '以代建管理为核心，带动工程检测、咨询、监理、勘察设计、招标代理、数智管理、建材生产与供应等业务发展，打造覆盖工程策划、建设、运维全周期的综合建设服务体系。', undertaker: '项管公司、咨询公司、勘察设计公司、供应链公司', status: 'published' },
  { id: 'franchise-operation', name: '特许经营', title: '特许经营', slug: 'franchise-operation', cover: '/img/sector-franchise.jpg', intro: '以砂石资源、路衍经济、物流园区、城镇公共基础设施等特许经营为重点，构建具有集团特色的投建运一体化模式。', undertaker: '企管公司、供应链公司、建设公司和各项目公司', status: 'published' },
  { id: 'emerging-industry', name: '新兴产业', title: '新兴产业', slug: 'emerging-industry', cover: '/img/sector-emerging.jpg', intro: '紧跟国家发展新质生产力导向，立足甘孜高原特色场景，布局低空经济、循环经济、新能源等新兴赛道。', undertaker: '集团总部、低飞公司、供应链公司、企管公司等相关新兴产业专业公司', status: 'published' },
];

/** 始终按“建设施工 / 建设服务 / 特许经营 / 新兴产业”的顺序返回 4 个板块，后台有同 slug 数据时覆盖文案与配图。 */
export function withCanonicalBusinessSectors(sectors: BusinessSector[]) {
  const bySlug = new Map(sectors.map((sector) => [sector.slug, sector]));
  return fallbackBusinessSectors.map((base) => {
    const remote = bySlug.get(base.slug);
    return remote ? { ...base, ...remote, undertaker: remote.undertaker || base.undertaker } : base;
  });
}

export const fallbackCompanies: Company[] = [
  { id: 'survey-design', name: '甘孜州建投工程勘察设计有限公司', shortName: '勘察设计', slug: 'survey-design', cover: '/img/company-survey-design.jpg', intro: '由甘孜州建设投资集团与四川省交通勘察设计研究院合资组建，集团持股51%，主营建设工程设计、勘察、测绘及规划管理等专业技术服务。', address: '四川省甘孜藏族自治州色达县色柯镇光明社区胜利街6号菜市场46号', mainBusiness: '建设工程设计、建设工程勘察、测绘服务、规划设计管理、工程管理服务、工程造价咨询', registeredCapital: '200万元', status: 'enabled' },
  { id: 'enterprise-management', name: '甘孜州天路企业管理有限公司', shortName: '企管公司', slug: 'enterprise-management', cover: '/img/company-enterprise-management.jpg', intro: '集团全资子公司，成立于2017年3月，前身为甘孜州城乡建设投资管理有限公司，聚焦交旅融合、交能融合、资产运营与服务区标杆打造。', address: '四川省甘孜藏族自治州康定市榆林街道榆磨路60号', mainBusiness: '资产运营、交旅融合、交能融合、新能源服务配套、服务区运营', registeredCapital: '2000万元', status: 'enabled' },
  { id: 'ganzi-tianlu-construction', name: '甘孜州天路工程建设有限公司', shortName: '天路建设', slug: 'ganzi-tianlu-construction', cover: '/img/company-tianlu-construction.jpg', intro: '以公路工程施工为主业，业务覆盖道路、桥梁、隧道、房屋建筑、市政基础设施等工程建设领域，并延伸至公路养护、工程材料供应等环节。', address: '四川省甘孜藏族自治州康定市炉城镇', mainBusiness: '公路工程、桥梁隧道、房屋建筑、市政基础设施、公路养护、工程材料供应', registeredCapital: '4000万元', status: 'enabled' },
  { id: 'tianlu-supply-chain', name: '甘孜州天路供应链管理有限公司', shortName: '供应链公司', slug: 'tianlu-supply-chain', cover: '/img/company-supply-chain.jpg', intro: '集团全资子公司，成立于2022年，围绕集团“1344”发展战略开展钢材、水泥、砂石、燃油、沥青等主要建材供应及机械设备租赁业务。', address: '四川省甘孜藏族自治州康定市', mainBusiness: '建材供应、机械设备租赁、建筑用石加工销售、数智化供应链平台', registeredCapital: '2000万元', status: 'enabled' },
  { id: 'consulting', name: '甘孜州天路工程咨询有限公司', shortName: '天路咨询', slug: 'consulting', cover: '/img/company-consulting.jpg', intro: '集团全资子公司，业务覆盖公路工程检测、市政/房建监理、数智化服务、招投标代理、资信服务五大板块，致力打造涉藏地区工程服务标杆企业。', address: '四川省甘孜藏族自治州康定市', mainBusiness: '公路工程检测、市政与房建监理、数智化服务、招投标代理、资信服务', registeredCapital: '1000万元', status: 'enabled' },
  { id: 'project-management', name: '甘孜州项目管理有限公司', shortName: '项目管理', slug: 'project-management', cover: '/img/company-project-management.jpg', intro: '集团全资子公司，成立于2018年7月，主要承担全州交通、建设、市政等领域政府投资项目代建管理，深耕交通基础设施建设管理业务。', address: '四川省甘孜藏族自治州康定市', mainBusiness: '政府投资项目代建管理、交通基础设施建设管理、工程测绘、公路施工', registeredCapital: '1亿元', status: 'enabled' },
];

export const fallbackPageBySlug = (slug: string) => fallbackSinglePages.find((item) => item.slug === slug) || null;
export const fallbackCompanyBySlug = (slug: string) => fallbackCompanies.find((item) => item.slug === slug) || null;
