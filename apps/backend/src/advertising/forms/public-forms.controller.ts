import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { FormsService, FormCapiService, SubmissionMeta } from '@workspace/advertising';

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

function extractSubmissionMeta(req: Request): SubmissionMeta {
  const ipAddress =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['cf-connecting-ip'] as string) ||
    req.socket.remoteAddress ||
    '';
  const userAgent = (req.headers['user-agent'] as string) || '';
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
  const metaObj = (body.meta && typeof body.meta === 'object' ? body.meta : body._meta && typeof body._meta === 'object' ? body._meta : {}) as Record<string, any>;
  const referrer = (req.headers['referer'] as string) || (body.referrer as string) || (body._referrer as string) || '';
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
  const eventId =
    (typeof metaObj.eventId === 'string' && metaObj.eventId.trim()) ||
    (typeof body.eventId === 'string' && body.eventId.trim()) ||
    (typeof body.event_id === 'string' && body.event_id.trim()) ||
    (typeof body._event_id === 'string' && body._event_id.trim()) ||
    crypto.randomUUID();

  return {
    ipAddress,
    userAgent,
    referrer,
    origin,
    fbp,
    fbc,
    fbclid,
    eventId,
    eventSourceUrl,
    currency: metaObj.currency || body.currency,
    value: metaObj.value ?? body.value,
    orderId: metaObj.orderId || body.orderId || body.order_id,
  };
}

export const getFormBySlug = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = String(req.params.slug);
    if (!slug || slug === 'default') {
      return res.status(200).json({ success: true, data: { form: null } });
    }
    const isViewEvent = req.query.view !== 'false';
    const form = await FormsService.getFormBySlug(slug, isViewEvent);
    res.status(200).json({
      success: true,
      data: {
        form: {
          ...form,
          settings: form?.settings || {}
        }
      }
    });
  } catch (error: any) {
    if (error.message === 'Form not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'This form is currently inactive') {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
};

export const submitForm = async (req: Request, res: Response, _next: NextFunction) => {
  try {
    const meta = extractSubmissionMeta(req);
    const result = await FormsService.submitForm(String(req.params.slug), req.body.values, meta);

    res.status(201).json({
      success: true,
      data: {
        message: result.successMessage || 'Form submitted successfully',
        submissionId: result.submissionId,
        eventId: result.eventId,
        redirectUrl: result.redirectUrl,
        pixelEventName: result.pixelEventName,
        customData: result.customData,
      }
    });
  } catch (error: any) {
    if (error.message === 'Form not found') {
      return res.status(404).json({ error: error.message });
    }
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to process submission'
    });
  }
};

export const getFormSubmissionsApi = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const apiKey = (req.headers['x-api-key'] as string) || (req.query.apiKey as string);
    const { page, limit, since } = req.query;

    const data = await FormsService.getFormSubmissionsByApiKey(
      String(req.params.idOrSlug),
      apiKey,
      {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        since: since as string
      }
    );

    res.status(200).json({
      success: true,
      ...data
    });
  } catch (error: any) {
    if (error.message === 'Invalid or missing API key' || error.message.includes('Unauthorized')) {
      return res.status(401).json({ error: error.message });
    }
    next(error);
  }
};

export const captureHeadlessSubmission = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = String(req.params.slug || req.params.idOrSlug || '');
    const meta = extractSubmissionMeta(req);

    const payload = req.body.values && typeof req.body.values === 'object' ? { ...req.body.values, ...req.body } : req.body;

    const result = await FormsService.ingestHeadlessSubmission(slug, payload, meta);

    const acceptsJson =
      req.xhr ||
      (req.headers['accept'] && req.headers['accept'].includes('application/json')) ||
      (req.headers['content-type'] && req.headers['content-type'].includes('application/json'));

    if (acceptsJson || !result.redirectUrl) {
      return res.status(201).json({
        success: true,
        data: {
          message: result.successMessage,
          submissionId: result.submissionId,
          eventId: result.eventId,
          formCode: result.formCode,
          dealId: result.dealId,
          redirectUrl: result.redirectUrl,
          pixelEventName: result.pixelEventName,
          customData: result.customData,
        }
      });
    }

    return res.redirect(303, result.redirectUrl);
  } catch (error: any) {
    if (error.message.includes('not authorized') || error.message.includes('Domain origin')) {
      return res.status(403).json({ error: error.message });
    }
    if (error.message === 'Endpoint not found' || error.message === 'Form not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'This endpoint is currently inactive') {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
};
