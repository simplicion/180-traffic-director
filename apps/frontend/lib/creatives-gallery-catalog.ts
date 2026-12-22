export type CreativeScope = 'service' | 'course';

export interface CreativeBannerItem {
  id: string;
  src: string;
  title: string;
  subtitle: string;
  badge: string;
  scope: CreativeScope;
  group: 'promo';
  targetSlug:
    | 'sales-leads'
    | 'sales-generation-services'
    | 'meta-ads-mastery-bootcamp';
}

export const SERVICE_PROMO_BANNERS: CreativeBannerItem[] = [
  {
    id: 'promo-s1-b1',
    src: '/creatives/promo/service1_banner1.png',
    title: 'Traffic Shield & Ad Protection Suite',
    subtitle: 'Edge filtering, clean review paths & compliant campaign delivery setup.',
    badge: 'Edge Shield',
    scope: 'service',
    group: 'promo',
    targetSlug: 'sales-generation-services',
  },
  {
    id: 'promo-s1-b2',
    src: '/creatives/promo/service1_banner2.png',
    title: 'Confident Campaign Approval Desk',
    subtitle: 'Protect ad account standing while delivering conversion funnels cleanly.',
    badge: 'Account Protection',
    scope: 'service',
    group: 'promo',
    targetSlug: 'sales-leads',
  },
  {
    id: 'promo-s1-b3',
    src: '/creatives/promo/service1_banner3.png',
    title: 'Dedicated Edge & Routing Architecture',
    subtitle: 'Custom traffic rules engineered for strict verticals and multi-geo buyers.',
    badge: 'Edge Architecture',
    scope: 'service',
    group: 'promo',
    targetSlug: 'sales-generation-services',
  },
  {
    id: 'promo-s2-b1',
    src: '/creatives/promo/service2_banner1.png',
    title: 'Rejected Ads Recovery & Funnel Fix',
    subtitle: 'Resolve policy flags, align landing disclosures & restore lead/sales flow.',
    badge: 'Rejection Fix',
    scope: 'service',
    group: 'promo',
    targetSlug: 'sales-generation-services',
  },
  {
    id: 'promo-s2-b2',
    src: '/creatives/promo/service2_banner2.png',
    title: 'Disabled Ad Account & BM Support',
    subtitle: 'Structured audit checklists for restricted Business Managers and campaigns.',
    badge: 'BM Recovery',
    scope: 'service',
    group: 'promo',
    targetSlug: 'sales-leads',
  },
  {
    id: 'promo-s2-b3',
    src: '/creatives/promo/service2_banner3.png',
    title: 'Restricted Industry Growth Desk',
    subtitle: 'Managed execution built around Ayurvedic, Wellness, Skill Gaming & Fintech rules.',
    badge: 'High-Scrutiny',
    scope: 'service',
    group: 'promo',
    targetSlug: 'sales-generation-services',
  },
];

export const COURSE_PROMO_BANNERS: CreativeBannerItem[] = [
  {
    id: 'promo-s3-b1',
    src: '/creatives/promo/service3_banner1.png',
    title: 'Complete Meta Ads & Edge Training Program',
    subtitle: 'Learn edge setup, approval strategy, creative hooks & scaling systems step by step.',
    badge: 'Core Track',
    scope: 'course',
    group: 'promo',
    targetSlug: 'meta-ads-mastery-bootcamp',
  },
  {
    id: 'promo-s3-b2',
    src: '/creatives/promo/service3_banner2.png',
    title: 'Operator Blueprint + Support Community',
    subtitle: 'Master account safety, ad setup, creative compliance & conversion diagnostics.',
    badge: 'Operator Skills',
    scope: 'course',
    group: 'promo',
    targetSlug: 'meta-ads-mastery-bootcamp',
  },
  {
    id: 'promo-s3-b3',
    src: '/creatives/promo/service3_banner3.png',
    title: 'Basics to Advanced Mastery (₹999)',
    subtitle: 'Policy-safe frameworks, Server CAPI attribution & sales scaling walkthroughs.',
    badge: '₹999 Lifetime',
    scope: 'course',
    group: 'promo',
    targetSlug: 'meta-ads-mastery-bootcamp',
  },
];

export const HOME_SHOWCASE_BANNERS: CreativeBannerItem[] = [
  SERVICE_PROMO_BANNERS[0], // Edge Shield — Traffic Shield & Ad Protection Suite
  SERVICE_PROMO_BANNERS[3], // Rejection Fix — Rejected Ads Recovery & Funnel Fix
  COURSE_PROMO_BANNERS[2],  // ₹999 Lifetime — Basics to Advanced Mastery
];
