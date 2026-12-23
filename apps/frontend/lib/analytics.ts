'use client';

const ANON_ID_KEY = '180_td_aid';
const FIRST_TOUCH_KEY = '180_td_ft_touch';
const LAST_TOUCH_KEY = '180_td_lt_touch';
const REFERRAL_CODE_KEY = '180_td_ref';

export interface TouchData {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  gclid?: string;
  ttclid?: string;
  referrer?: string;
  landing_path?: string;
  ai_assistant?: string;
  ref?: string;
  captured_at: string;
}

const EXCLUDED_REFERRER_HOSTS = [
  '180trafficdirector.pro',
  'localhost',
  '127.0.0.1',
  'accounts.google.com',
  'checkout.stripe.com',
  'core.180core.cloud',
];

const AI_ASSISTANT_HOSTS: Array<[string, string]> = [
  ['chatgpt.com', 'chatgpt'],
  ['chat.openai.com', 'chatgpt'],
  ['perplexity.ai', 'perplexity'],
  ['claude.ai', 'claude'],
  ['gemini.google.com', 'gemini'],
  ['copilot.microsoft.com', 'copilot'],
];

function sanitizeUtm(val: string | null): string | undefined {
  if (!val) return undefined;
  const cleaned = val
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9._~{}-]/g, '');
  if (!cleaned || cleaned.includes('@')) return undefined; // Never store emails/PII in UTMs
  return cleaned.slice(0, 120);
}

function detectAiAssistant(referrer: string, utmSource?: string): string | undefined {
  const src = (utmSource || '').toLowerCase();
  for (const [host, name] of AI_ASSISTANT_HOSTS) {
    if (referrer.toLowerCase().includes(host) || src.includes(name)) {
      return name;
    }
  }
  return undefined;
}

function isExcludedReferrer(referrer: string): boolean {
  if (!referrer) return true;
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    return EXCLUDED_REFERRER_HOSTS.some(
      (excluded) => host === excluded || host.endsWith(`.${excluded}`)
    );
  } catch {
    return true;
  }
}

export function getOrCreateAnonymousId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const existing = window.localStorage.getItem(ANON_ID_KEY);
    if (existing && !existing.includes('@') && existing.length <= 64) {
      return existing;
    }
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `anon_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`
        : `anon_${Math.random().toString(36).slice(2, 14)}${Date.now().toString(36)}`;
    window.localStorage.setItem(ANON_ID_KEY, id);
    return id;
  } catch {
    return null;
  }
}

export function captureTouchAttribution(): TouchData | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawRef = document.referrer || '';
    const validRef = isExcludedReferrer(rawRef) ? undefined : rawRef.slice(0, 300);

    const utmSource = sanitizeUtm(params.get('utm_source'));
    const utmMedium = sanitizeUtm(params.get('utm_medium'));
    const utmCampaign = sanitizeUtm(params.get('utm_campaign'));
    const utmContent = sanitizeUtm(params.get('utm_content'));
    const utmTerm = sanitizeUtm(params.get('utm_term'));
    const refParam = sanitizeUtm(params.get('ref'));
    const fbclid = params.get('fbclid')?.slice(0, 180) || undefined;
    const gclid = params.get('gclid')?.slice(0, 180) || undefined;
    const ttclid = params.get('ttclid')?.slice(0, 180) || undefined;

    if (refParam) {
      window.localStorage.setItem(REFERRAL_CODE_KEY, refParam);
    }

    const aiAssistant = validRef
      ? detectAiAssistant(validRef, utmSource)
      : detectAiAssistant('', utmSource);

    const hasNewSignal = Boolean(
      utmSource || utmMedium || utmCampaign || fbclid || gclid || ttclid || validRef || refParam
    );

    const touch: TouchData = {
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      utm_term: utmTerm,
      fbclid,
      gclid,
      ttclid,
      referrer: validRef,
      landing_path: window.location.pathname,
      ai_assistant: aiAssistant,
      ref: refParam,
      captured_at: new Date().toISOString(),
    };

    getOrCreateAnonymousId();

    if (!window.localStorage.getItem(FIRST_TOUCH_KEY)) {
      window.localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(touch));
    }

    if (hasNewSignal) {
      window.localStorage.setItem(LAST_TOUCH_KEY, JSON.stringify(touch));
    }

    return touch;
  } catch {
    return null;
  }
}

export function getStoredAttribution(): {
  anonymousId: string | null;
  firstTouch: TouchData | null;
  lastTouch: TouchData | null;
  referralCode: string | null;
} {
  if (typeof window === 'undefined') {
    return { anonymousId: null, firstTouch: null, lastTouch: null, referralCode: null };
  }
  try {
    const firstRaw = window.localStorage.getItem(FIRST_TOUCH_KEY);
    const lastRaw = window.localStorage.getItem(LAST_TOUCH_KEY);
    return {
      anonymousId: getOrCreateAnonymousId(),
      firstTouch: firstRaw ? (JSON.parse(firstRaw) as TouchData) : null,
      lastTouch: lastRaw ? (JSON.parse(lastRaw) as TouchData) : null,
      referralCode: window.localStorage.getItem(REFERRAL_CODE_KEY),
    };
  } catch {
    return { anonymousId: null, firstTouch: null, lastTouch: null, referralCode: null };
  }
}

export type MarketingEventName =
  | 'page_viewed'
  | 'cta_clicked'
  | 'pricing_tier_selected'
  | 'pricing_billing_toggled'
  | 'roi_estimator_used'
  | 'tool_used'
  | 'lead_magnet_opened'
  | 'lead_magnet_submitted'
  | 'exit_offer_shown'
  | 'exit_offer_dismissed'
  | 'signup_started'
  | 'activation_step_completed'
  | 'paywall_viewed'
  | 'cancel_survey_submitted'
  | 'partner_cta_clicked';

export function trackEvent(
  eventName: MarketingEventName,
  props: Record<string, string | number | boolean | null | undefined> = {}
): void {
  if (typeof window === 'undefined') return;
  try {
    const { anonymousId, firstTouch, referralCode } = getStoredAttribution();
    const payload = {
      event: eventName,
      ...props,
      page_path: window.location.pathname,
      anonymous_id: anonymousId || undefined,
      first_touch_source: firstTouch?.utm_source || firstTouch?.ai_assistant || undefined,
      referral_code: referralCode || undefined,
      ts: Date.now(),
    };

    const w = window as unknown as {
      dataLayer?: Array<Record<string, unknown>>;
      gtag?: (...args: unknown[]) => void;
    };

    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push(payload);

    if (typeof w.gtag === 'function') {
      w.gtag('event', eventName, props);
    }
  } catch {
    // Non-blocking telemetry
  }
}

export function getSelfReportedOptions(): string[] {
  return [
    'Google Search',
    'Meta / Instagram Ad',
    'YouTube Video',
    'ChatGPT / Perplexity / AI Answer',
    'WhatsApp Group or Friend Referral',
    'LinkedIn / X Post',
    'Free UTM or Metadata Tool',
    'Other',
  ];
}
