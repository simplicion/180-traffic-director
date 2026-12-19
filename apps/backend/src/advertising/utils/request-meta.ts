import crypto from 'crypto';
import { Request } from 'express';
import { FormCapiService, SubmissionMeta } from '@workspace/advertising';

function parseCookiesHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

/**
 * Extracts normalized visitor network, Meta Pixel cookie (_fbp / _fbc / fbclid),
 * and deduplication event context from public form and website lead HTTP requests.
 */
export function extractMetaTrackingFromRequest(req: Request): SubmissionMeta {
  const ipAddress =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['cf-connecting-ip'] as string) ||
    req.socket.remoteAddress ||
    '';
  const userAgent = (req.headers['user-agent'] as string) || '';
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
  const metaObj = (
    body.meta && typeof body.meta === 'object'
      ? body.meta
      : body._meta && typeof body._meta === 'object'
      ? body._meta
      : {}
  ) as Record<string, any>;

  const referrer =
    (req.headers['referer'] as string) ||
    (body.referrer as string) ||
    (body._referrer as string) ||
    '';
  const origin = typeof req.headers['origin'] === 'string' ? req.headers['origin'] : undefined;
  const cookies = parseCookiesHeader(req.headers.cookie);

  const eventSourceUrl =
    metaObj.eventSourceUrl ||
    body.eventSourceUrl ||
    body.event_source_url ||
    body._event_source_url ||
    referrer ||
    undefined;

  let fbclid =
    metaObj.fbclid ||
    body.fbclid ||
    body._fbclid ||
    (typeof req.query.fbclid === 'string' ? req.query.fbclid : undefined);

  if (!fbclid && typeof eventSourceUrl === 'string' && eventSourceUrl.includes('fbclid=')) {
    try {
      fbclid = new URL(eventSourceUrl).searchParams.get('fbclid') || undefined;
    } catch {
      // Ignore malformed URL
    }
  }

  const fbp = metaObj.fbp || body._fbp || body.fbp || cookies._fbp || undefined;
  const fbcRaw = metaObj.fbc || body._fbc || body.fbc || cookies._fbc || undefined;
  const fbc = fbcRaw || FormCapiService.synthesizeFbc(fbclid);
  const rawEventId =
    (typeof metaObj.eventId === 'string' && metaObj.eventId.trim()) ||
    (typeof body.eventId === 'string' && body.eventId.trim()) ||
    (typeof body.event_id === 'string' && body.event_id.trim()) ||
    (typeof body._event_id === 'string' && body._event_id.trim()) ||
    '';
  const hasExplicitEventId = Boolean(rawEventId);
  const eventId = rawEventId || crypto.randomUUID();
  const idempotencyKey =
    (typeof req.headers['x-idempotency-key'] === 'string' && req.headers['x-idempotency-key'].trim()) ||
    (typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()) ||
    (typeof body.idempotency_key === 'string' && body.idempotency_key.trim()) ||
    (hasExplicitEventId ? rawEventId : undefined);
  const rawBrowserFired = metaObj.browserFired ?? body.browserFired;
  const browserFired = typeof rawBrowserFired === 'boolean' ? rawBrowserFired : undefined;

  return {
    ipAddress,
    userAgent,
    referrer,
    origin,
    fbp,
    fbc,
    fbclid,
    eventId,
    idempotencyKey,
    hasExplicitEventId,
    browserFired,
    eventSourceUrl,
    currency: metaObj.currency || body.currency,
    value: metaObj.value ?? body.value,
    orderId: metaObj.orderId || body.orderId || body.order_id,
  };
}
