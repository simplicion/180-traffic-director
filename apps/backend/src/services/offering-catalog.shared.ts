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
    title: 'Complete Ad Approvals, Creatives, Website Edge Cloaking & Lead/Sales Generation Masterclass',
    category: 'All-in-One Ads, Creatives & Edge Routing',
    badge: 'All-in-One ₹999 Masterclass',
    priceInr: 999,
    priceUsd: 12,
    billingCycle: 'one-time lifetime access (English)',
  },
];

export const ADMIN_SERVICE_CATALOG: CanonicalOfferingMeta[] = [
  {
    slug: 'sales-leads',
    offeringType: 'service',
    title: 'Sales Leads',
    category: 'Lead Generation & Server CAPI Included',
    badge: 'Qualified Pipeline Flagship',
    priceInr: 24999,
    priceUsd: 299,
    billingCycle: 'monthly retainer (all services + server tracking included)',
  },
  {
    slug: 'sales-generation-services',
    offeringType: 'service',
    title: 'Sales Generation Services',
    category: 'Full-Funnel Revenue & Server CAPI Included',
    badge: 'All-Inclusive Growth Flagship',
    priceInr: 29999,
    priceUsd: 359,
    billingCycle: 'monthly retainer (all services + server tracking included)',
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
