export const REDACTED_SECRET = '[REDACTED_SECRET]';

const SENSITIVE_KEY_PATTERN =
  /(password|passcode|passwd|pwd|pin|otp|one_time|cvv|cvc|csc|card_?number|cc_?num|ccnum|credit_?card|debit_?card|expir|ssn|social_?security|aadhaar|aadhar|pan_?no|tax_?id|routing|iban|swift|secret|api_?key|access_?token|auth_?token|private_?key)/i;

const PAYMENT_CARD_VALUE_PATTERN = /\b(?:\d[ -]*?){13,19}\b/;

export interface ScrollStopEntry {
  yPx: number;
  depthPct: number;
  dwellMs: number;
  sectionLabel: string;
  elementTag?: string;
  textSnippet?: string;
  ts: string;
}

export interface CtaClickEntry {
  text: string;
  tag: string;
  selector?: string;
  href?: string;
  ts: string;
}

export interface FormInteractionEntry {
  formId: string;
  formAction?: string;
  eventType: 'blur' | 'submit';
  fields: Record<string, string>;
  redactedKeys: string[];
  fieldCount: number;
  ts: string;
}

export interface JourneyTimelineEntry {
  type: 'page_view' | 'scroll_stop' | 'cta_click' | 'outbound_click' | 'copy' | 'form_blur' | 'form_submit' | 'conversion';
  label: string;
  detail?: string;
  ts: string;
}

export interface SessionJourneyData {
  visitSessionId: string;
  pageUrl?: string;
  pageTitle?: string;
  maxScrollDepthPct: number;
  scrollUpCount: number;
  scrollDownCount: number;
  totalScrollEvents: number;
  activeDwellMs: number;
  totalPageMs: number;
  idleCount: number;
  copyCount: number;
  scrollStops: ScrollStopEntry[];
  ctaClicks: CtaClickEntry[];
  outboundClicks: CtaClickEntry[];
  formInteractions: FormInteractionEntry[];
  timeline: JourneyTimelineEntry[];
  updatedAt: string;
}

function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function cleanText(value: unknown, maxLen = 140): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.replace(/[\r\n\t]+/g, ' ').trim();
  return trimmed.length > maxLen ? `${trimmed.slice(0, maxLen - 1)}…` : trimmed;
}

function isSensitiveFieldKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

function looksLikePaymentCardValue(val: string): boolean {
  const digits = val.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  return PAYMENT_CARD_VALUE_PATTERN.test(val);
}

function sanitizeFormFields(rawFields: unknown): { fields: Record<string, string>; redactedKeys: string[] } {
  const fields: Record<string, string> = {};
  const redactedKeys: string[] = [];
  if (!rawFields || typeof rawFields !== 'object' || Array.isArray(rawFields)) {
    return { fields, redactedKeys };
  }

  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(rawFields as Record<string, unknown>)) {
    if (count >= 25) break;
    const key = cleanText(rawKey, 64);
    if (!key) continue;

    const valStr = rawVal === undefined || rawVal === null ? '' : String(rawVal);
    if (isSensitiveFieldKey(key) || valStr === REDACTED_SECRET || looksLikePaymentCardValue(valStr)) {
      fields[key] = REDACTED_SECRET;
      redactedKeys.push(key);
    } else {
      fields[key] = cleanText(valStr, 200);
    }
    count += 1;
  }

  return { fields, redactedKeys };
}

export function sanitizeJourneyPayload(raw: unknown, fallbackVisitSessionId = 'default'): SessionJourneyData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  const visitSessionId = cleanText(src.visitSessionId, 80) || fallbackVisitSessionId;

  const rawStops = Array.isArray(src.scrollStops) ? src.scrollStops.slice(-20) : [];
  const scrollStops: ScrollStopEntry[] = rawStops
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      yPx: clampInt(s.yPx, 0, 200000),
      depthPct: clampInt(s.depthPct, 0, 100),
      dwellMs: clampInt(s.dwellMs, 0, 3600000),
      sectionLabel: cleanText(s.sectionLabel, 100) || 'Viewport Section',
      ...(cleanText(s.elementTag, 24) ? { elementTag: cleanText(s.elementTag, 24) } : {}),
      ...(cleanText(s.textSnippet, 140) ? { textSnippet: cleanText(s.textSnippet, 140) } : {}),
      ts: cleanText(s.ts, 40) || new Date().toISOString(),
    }));

  const cleanClicks = (arr: unknown): CtaClickEntry[] =>
    (Array.isArray(arr) ? arr.slice(-25) : [])
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c) => ({
        text: cleanText(c.text, 100) || 'Element',
        tag: cleanText(c.tag, 24) || 'button',
        ...(cleanText(c.selector, 120) ? { selector: cleanText(c.selector, 120) } : {}),
        ...(cleanText(c.href, 220) ? { href: cleanText(c.href, 220) } : {}),
        ts: cleanText(c.ts, 40) || new Date().toISOString(),
      }));

  const rawForms = Array.isArray(src.formInteractions) ? src.formInteractions.slice(-15) : [];
  const formInteractions: FormInteractionEntry[] = rawForms
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f) => {
      const sanitized = sanitizeFormFields(f.fields);
      const declaredRedacted = Array.isArray(f.redactedKeys)
        ? f.redactedKeys.map((k) => cleanText(k, 64)).filter(Boolean)
        : [];
      const redactedKeys = Array.from(new Set([...declaredRedacted, ...sanitized.redactedKeys])).slice(0, 20);
      return {
        formId: cleanText(f.formId, 80) || 'form',
        ...(cleanText(f.formAction, 180) ? { formAction: cleanText(f.formAction, 180) } : {}),
        eventType: f.eventType === 'submit' ? 'submit' : 'blur',
        fields: sanitized.fields,
        redactedKeys,
        fieldCount: Object.keys(sanitized.fields).length,
        ts: cleanText(f.ts, 40) || new Date().toISOString(),
      };
    });

  const allowedTimelineTypes = new Set<JourneyTimelineEntry['type']>([
    'page_view',
    'scroll_stop',
    'cta_click',
    'outbound_click',
    'copy',
    'form_blur',
    'form_submit',
    'conversion',
  ]);
  const rawTimeline = Array.isArray(src.timeline) ? src.timeline.slice(-50) : [];
  const timeline: JourneyTimelineEntry[] = rawTimeline
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t) => {
      const rawType = String(t.type || '') as JourneyTimelineEntry['type'];
      return {
        type: allowedTimelineTypes.has(rawType) ? rawType : 'page_view',
        label: cleanText(t.label, 120) || 'Visitor Activity',
        ...(cleanText(t.detail, 180) ? { detail: cleanText(t.detail, 180) } : {}),
        ts: cleanText(t.ts, 40) || new Date().toISOString(),
      };
    });

  const result: SessionJourneyData = {
    visitSessionId,
    ...(cleanText(src.pageUrl, 240) ? { pageUrl: cleanText(src.pageUrl, 240) } : {}),
    ...(cleanText(src.pageTitle, 140) ? { pageTitle: cleanText(src.pageTitle, 140) } : {}),
    maxScrollDepthPct: clampInt(src.maxScrollDepthPct, 0, 100),
    scrollUpCount: clampInt(src.scrollUpCount, 0, 10000),
    scrollDownCount: clampInt(src.scrollDownCount, 0, 10000),
    totalScrollEvents: clampInt(src.totalScrollEvents, 0, 20000),
    activeDwellMs: clampInt(src.activeDwellMs, 0, 86400000),
    totalPageMs: clampInt(src.totalPageMs, 0, 86400000),
    idleCount: clampInt(src.idleCount, 0, 5000),
    copyCount: clampInt(src.copyCount, 0, 5000),
    scrollStops,
    ctaClicks: cleanClicks(src.ctaClicks),
    outboundClicks: cleanClicks(src.outboundClicks),
    formInteractions,
    timeline,
    updatedAt: new Date().toISOString(),
  };

  // Hard cap <= 16KB to protect DB row size
  if (Buffer.byteLength(JSON.stringify(result), 'utf8') > 16384) {
    result.scrollStops = result.scrollStops.slice(-10);
    result.ctaClicks = result.ctaClicks.slice(-10);
    result.outboundClicks = result.outboundClicks.slice(-10);
    result.formInteractions = result.formInteractions.slice(-8);
    result.timeline = result.timeline.slice(-25);
  }

  return result;
}

export function mergeSessionJourneys(
  existingRaw: unknown,
  incomingRaw: unknown,
  visitSessionId = 'default'
): SessionJourneyData | null {
  const incoming = sanitizeJourneyPayload(incomingRaw, visitSessionId);
  if (!incoming) return sanitizeJourneyPayload(existingRaw, visitSessionId);
  const existing = sanitizeJourneyPayload(existingRaw, visitSessionId);
  if (!existing) return incoming;

  const dedupByTs = <T extends { ts: string }>(prev: T[], next: T[], maxItems: number): T[] => {
    const merged = [...prev, ...next];
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of merged) {
      const key = `${item.ts}|${JSON.stringify(item).slice(0, 100)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out.slice(-maxItems);
  };

  return sanitizeJourneyPayload(
    {
      visitSessionId: incoming.visitSessionId || existing.visitSessionId,
      pageUrl: incoming.pageUrl || existing.pageUrl,
      pageTitle: incoming.pageTitle || existing.pageTitle,
      maxScrollDepthPct: Math.max(existing.maxScrollDepthPct, incoming.maxScrollDepthPct),
      scrollUpCount: Math.max(existing.scrollUpCount, incoming.scrollUpCount),
      scrollDownCount: Math.max(existing.scrollDownCount, incoming.scrollDownCount),
      totalScrollEvents: Math.max(existing.totalScrollEvents, incoming.totalScrollEvents),
      activeDwellMs: Math.max(existing.activeDwellMs, incoming.activeDwellMs),
      totalPageMs: Math.max(existing.totalPageMs, incoming.totalPageMs),
      idleCount: Math.max(existing.idleCount, incoming.idleCount),
      copyCount: Math.max(existing.copyCount, incoming.copyCount),
      scrollStops: dedupByTs(existing.scrollStops, incoming.scrollStops, 20),
      ctaClicks: dedupByTs(existing.ctaClicks, incoming.ctaClicks, 25),
      outboundClicks: dedupByTs(existing.outboundClicks, incoming.outboundClicks, 25),
      formInteractions: dedupByTs(existing.formInteractions, incoming.formInteractions, 15),
      timeline: dedupByTs(existing.timeline, incoming.timeline, 50),
    },
    visitSessionId
  );
}
