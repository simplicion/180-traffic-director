export interface MetaTrackingContext {
  eventId: string;
  fbp?: string;
  fbc?: string;
  fbclid?: string;
  eventSourceUrl?: string;
  referrer?: string;
}

export interface MetaPixelCustomData {
  currency?: string;
  value?: number;
  orderId?: string;
  contentName?: string;
}

const FBCLID_STORAGE_KEY = '_td_fbclid';

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined' || !document.cookie) return undefined;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  if (!match) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function generateMetaEventId(prefix = 'ev'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getMetaTrackingContext(): MetaTrackingContext {
  const eventId = generateMetaEventId();
  if (typeof window === 'undefined') {
    return { eventId };
  }

  let fbclid: string | undefined;
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('fbclid')?.trim();
    if (fromUrl) {
      fbclid = fromUrl;
      window.sessionStorage?.setItem(FBCLID_STORAGE_KEY, fromUrl);
    } else {
      fbclid = window.sessionStorage?.getItem(FBCLID_STORAGE_KEY) || undefined;
    }
  } catch {
    // Ignore storage/URL restrictions in sandboxed iframes
  }

  const fbp = readCookie('_fbp');
  let fbc = readCookie('_fbc');
  if (!fbc && fbclid) {
    fbc = `fb.1.${Date.now()}.${fbclid}`;
  }

  return {
    eventId,
    fbp,
    fbc,
    fbclid,
    eventSourceUrl: window.location.href,
    referrer: typeof document !== 'undefined' && document.referrer ? document.referrer : undefined,
  };
}

export function fireMetaPixelWithEventId(
  eventName: string,
  eventId: string,
  customData?: MetaPixelCustomData
): boolean {
  if (typeof window === 'undefined') return false;
  const fbqFn = (window as any).fbq;
  if (typeof fbqFn !== 'function') return false;

  const payload: Record<string, any> = {};
  if (customData?.currency) payload.currency = customData.currency;
  if (typeof customData?.value === 'number' && Number.isFinite(customData.value)) {
    payload.value = customData.value;
  }
  if (customData?.orderId) payload.order_id = customData.orderId;
  if (customData?.contentName) payload.content_name = customData.contentName;

  try {
    fbqFn('track', eventName || 'Lead', payload, { eventID: eventId });
    return true;
  } catch {
    return false;
  }
}
