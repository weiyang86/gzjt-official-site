import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { defaultSeoConfig, getSiteBaseUrl } from '@/lib/seo/pages';
import Script from 'next/script';

export const metadata: Metadata = {
  metadataBase: new URL(getSiteBaseUrl()),
  title: {
    default: defaultSeoConfig.defaultTitle,
    template: `%s - ${defaultSeoConfig.siteName}`,
  },
  description: defaultSeoConfig.defaultDescription,
  keywords: ['甘孜州建设投资集团', '甘孜建投', '交通建设', '城乡建设', '基础设施投资'],
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    siteName: defaultSeoConfig.siteName,
    title: defaultSeoConfig.defaultTitle,
    description: defaultSeoConfig.defaultDescription,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/*
          Google 字体在境内网络经常不可达，直接 rel="stylesheet" 会阻塞首屏渲染十余秒。
          这里改为 media="print" 异步加载，加载成功后由下方脚本切回 all；失败时保持系统字体兜底。
        */}
        <link
          id="site-noto-fonts"
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700;900&family=Noto+Sans+SC:wght@300;400;500;700&display=swap"
          rel="stylesheet"
          media="print"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var l=document.getElementById('site-noto-fonts');if(!l)return;var on=function(){l.media='all'};l.addEventListener('load',on);l.addEventListener('error',on);})();`,
          }}
        />
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var root=document.documentElement;function apply(){var mobile=window.matchMedia('(pointer: coarse)').matches||window.innerWidth<=900;root.setAttribute('data-viewport',mobile?'mobile':'desktop');}apply();window.addEventListener('resize',apply,{passive:true});window.addEventListener('orientationchange',apply,{passive:true});})();`,
          }}
        />
        {children}
        <Script src="/js/analytics.js" strategy="afterInteractive" />
        <Script src="/js/article-stats.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
