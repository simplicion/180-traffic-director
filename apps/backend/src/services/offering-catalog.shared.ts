export interface CanonicalOfferingMeta {
  slug: string;
  offeringType: 'course' | 'service';
  title: string;
  category: string;
  badge: string;
  priceInr: number;
  priceUsd: number;
  billingCycle: string;
}

export const ADMIN_COURSE_CATALOG: CanonicalOfferingMeta[] = [
  {
    slug: 'meta-ads-mastery-bootcamp',
    offeringType: 'course',
    title: 'Complete Meta Ads & Performance Scaling Masterclass',
    category: 'Media Buying & Scaling',
    badge: 'Flagship Masterclass',
    priceInr: 4999,
    priceUsd: 59,
    billingCycle: 'one-time lifetime',
  },
  {
    slug: 'server-side-capi-attribution-course',
    offeringType: 'course',
    title: 'Server-Side CAPI, Pixel Architecture & UTM Attribution Lab',
    category: 'Tracking & MarTech',
    badge: 'High-Demand Technical',
    priceInr: 3499,
    priceUsd: 42,
    billingCycle: 'one-time lifetime',
  },
  {
    slug: 'creative-hooks-ad-psychology-course',
    offeringType: 'course',
    title: 'High-Converting Video Hooks, Hinglish Scripts & Creative Testing',
    category: 'Ad Creative & Copywriting',
    badge: 'CTR Accelerator',
    priceInr: 2999,
    priceUsd: 35,
    billingCycle: 'one-time lifetime',
  },
  {
    slug: 'compliant-advertising-policy-playbook',
    offeringType: 'course',
    title: 'Advertising Compliance, BM Setup & Specialized Verticals Playbook',
    category: 'Compliance & Risk Management',
    badge: 'Sensitive Verticals',
    priceInr: 5999,
    priceUsd: 69,
    billingCycle: 'one-time lifetime',
  },
];

export const ADMIN_SERVICE_CATALOG: CanonicalOfferingMeta[] = [
  {
    slug: 'end-to-end-meta-ads-management',
    offeringType: 'service',
    title: 'End-to-End Managed Meta Ads Growth',
    category: 'Performance Management',
    badge: 'Flagship Retainer',
    priceInr: 24999,
    priceUsd: 299,
    billingCycle: 'monthly retainer',
  },
  {
    slug: 'compliant-high-scrutiny-advertising',
    offeringType: 'service',
    title: 'High-Scrutiny Vertical Growth (Wellness, Fintech Ed & Gaming)',
    category: 'Regulated & Sensitive Categories',
    badge: 'Policy-First Specialist',
    priceInr: 34999,
    priceUsd: 399,
    billingCycle: 'monthly retainer',
  },
  {
    slug: 'tracking-capi-attribution-setup',
    offeringType: 'service',
    title: 'Pixel, Server CAPI, 180 Async Tag & CRM Attribution Setup',
    category: 'Tracking & Engineering',
    badge: 'One-Time Done-For-You',
    priceInr: 14999,
    priceUsd: 179,
    billingCycle: 'one-time setup',
  },
  {
    slug: 'performance-creative-ad-scripting',
    offeringType: 'service',
    title: 'Performance Ad Scripting, Hinglish Hooks & Static Creative Pack',
    category: 'Creative & Conversion Copy',
    badge: 'High-ROI Sprint',
    priceInr: 19999,
    priceUsd: 249,
    billingCycle: 'monthly sprint',
  },
  {
    slug: 'landing-page-cro-funnel-build',
    offeringType: 'service',
    title: 'Conversion-Engineered Landing Page & Lead Capture Funnel',
    category: 'Funnels & CRO',
    badge: 'Mobile-First Speed',
    priceInr: 17999,
    priceUsd: 219,
    billingCycle: 'one-time build',
  },
  {
    slug: 'account-audit-policy-recovery',
    offeringType: 'service',
    title: 'Ad Account Forensic Audit, BM Hygiene & Recovery Roadmap',
    category: 'Diagnostics & Compliance',
    badge: '48-Hour Turnaround',
    priceInr: 7999,
    priceUsd: 99,
    billingCycle: 'one-time audit',
  },
];

export function findCanonicalOffering(
  offeringType: 'course' | 'service',
  slug: string
): CanonicalOfferingMeta | undefined {
  const list = offeringType === 'course' ? ADMIN_COURSE_CATALOG : ADMIN_SERVICE_CATALOG;
  return list.find((item) => item.slug === slug);
}

/**
 * Lightweight optional ops alert webhook (Slack/Discord/Telegram relay) when OPS_ALERT_WEBHOOK_URL is set.
 * Never blocks main request execution.
 */
export function notifyOpsWebhookAsync(eventType: string, payload: Record<string, any>) {
  const webhookUrl = (process.env.OPS_ALERT_WEBHOOK_URL || '').trim();
  if (!webhookUrl || !/^https?:\/\//i.test(webhookUrl)) return;

  setImmediate(async () => {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: '180-traffic-director-ops',
          eventType,
          timestamp: new Date().toISOString(),
          ...payload,
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Non-critical ops notification failure ignored silently
    }
  });
}
