import { Request, Response, NextFunction } from 'express';
import { FormPaymentWebhookService, FormsService } from '@workspace/advertising';
import { extractMetaTrackingFromRequest } from '../utils/request-meta';
import { PixelPaymentWebhookError, PixelPaymentWebhookService } from '@workspace/traffic-director';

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
    const meta = extractMetaTrackingFromRequest(req);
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
    const meta = extractMetaTrackingFromRequest(req);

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

export const confirmFormPayment = async (req: Request, res: Response) => {
  const rawBody = Buffer.isBuffer((req as any).rawBody)
    ? (req as any).rawBody.toString('utf8')
    : '';
  const timestampHeader = req.headers['x-td-payment-timestamp'];
  const signatureHeader = req.headers['x-td-payment-signature'];
  const timestamp = typeof timestampHeader === 'string' ? timestampHeader : '';
  const signature = typeof signatureHeader === 'string' ? signatureHeader : '';

  if (!rawBody || !timestamp || !signature) {
    return res.status(401).json({ success: false, error: 'Raw JSON body, timestamp, and signature are required.' });
  }

  try {
    const formWebhook = await FormsService.getPaymentWebhookSecretForPublicSlug(String(req.params.slug));
    if (!FormPaymentWebhookService.verifySignature(formWebhook.secret, rawBody, timestamp, signature)) {
      return res.status(401).json({ success: false, error: 'Invalid or expired payment signature.' });
    }

    const payload = req.body;
    const event = typeof payload?.event === 'string' ? payload.event : '';
    const data = payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? payload.data
      : null;
    const metadata = data?.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata)
      ? data.metadata
      : null;
    if (!data || !metadata?.trafficDirectorSubmissionId || !metadata?.trafficDirectorSlug) {
      return res.status(400).json({
        success: false,
        error: 'data.metadata must include trafficDirectorSubmissionId and trafficDirectorSlug.'
      });
    }
    if (!['payment.succeeded', 'payment.captured', 'payment.pending', 'payment.failed'].includes(event)) {
      return res.status(400).json({ success: false, error: 'Unsupported payment event.' });
    }

    const result = await PixelPaymentWebhookService.processVerifiedPayload(payload, formWebhook.formId);
    const dispatch = result.dispatch as { success?: boolean } | undefined;
    const success = dispatch?.success !== false;
    return res.status(success ? 200 : 502).json({
      success,
      result,
      ...(success ? {} : { error: 'Payment verified, but Meta Purchase delivery failed.' })
    });
  } catch (error: unknown) {
    if (error instanceof PixelPaymentWebhookError) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    if (error instanceof Error && error.message === 'Form not found') {
      return res.status(404).json({ success: false, error: error.message });
    }
    if (error instanceof Error && error.message === 'Payment webhook is not configured for this form') {
      return res.status(409).json({ success: false, error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Payment confirmation failed.';
    console.error('[PublicFormsController.confirmFormPayment]', message);
    return res.status(500).json({ success: false, error: 'Payment confirmation failed.' });
  }
};
