import { Request, Response, NextFunction } from 'express';
import { FormPaymentWebhookService, FormValidationError, FormsService } from '@workspace/advertising';
import { extractMetaTrackingFromRequest } from '../utils/request-meta';
import { PixelPaymentWebhookError, PixelPaymentWebhookService } from '@workspace/traffic-director';
import { notifyOpsWebhookAsync } from '../../services/offering-catalog.shared';
import { CourseCheckoutError, CourseCheckoutService } from '../../services/course-checkout.service';

export const getFormBySlug = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = String(req.params.slug);
    if (!slug || slug === 'default') {
      return res.status(200).json({ success: true, data: { form: null } });
    }
    const isViewEvent = req.query.view !== 'false';
    const form = await FormsService.getFormBySlug(slug, isViewEvent);
    const {
      apiKey: _omittedApiKey,
      paymentWebhookSecretEnc: _omittedSecret,
      userId: _omittedUserId,
      companyId: _omittedCompanyId,
      ...publicForm
    } = (form || {}) as any;
    res.status(200).json({
      success: true,
      data: {
        form: {
          ...publicForm,
          settings: publicForm?.settings || {}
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
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = await FormsService.submitForm(String(req.params.slug), body, meta);

    res.status(result.deduplicated ? 200 : 201).json({
      success: true,
      data: {
        message: result.successMessage || 'Form submitted successfully',
        submissionId: result.submissionId,
        eventId: result.eventId,
        deduplicated: Boolean(result.deduplicated),
        redirectUrl: result.redirectUrl,
        pixelEventName: result.pixelEventName,
        customData: result.customData,
      }
    });
  } catch (error: any) {
    if (error instanceof FormValidationError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message,
        missingFields: error.missingFields,
        invalidFields: error.invalidFields,
      });
    }
    if (error?.message?.includes('not authorized') || error?.message?.includes('Domain origin')) {
      return res.status(403).json({ success: false, error: error.message });
    }
    if (error.message === 'Form not found') {
      return res.status(404).json({ success: false, error: error.message });
    }
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to process submission'
    });
  }
};

export const getFormSubmissionsApi = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const headerKey = req.headers['x-api-key'];
    const apiKey = typeof headerKey === 'string' ? headerKey.trim() : '';
    if (!apiKey && req.query.apiKey) {
      return res.status(401).json({
        success: false,
        error: 'API key must be provided via the X-API-Key header rather than URL query parameters.',
      });
    }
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

export const getFormSchemaApi = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const headerKey = req.headers['x-api-key'];
    const apiKey = typeof headerKey === 'string' ? headerKey.trim() : '';
    if (!apiKey && req.query.apiKey) {
      return res.status(401).json({
        success: false,
        error: 'API key must be provided via the X-API-Key header rather than URL query parameters.',
      });
    }
    const schema = await FormsService.getFormSchemaPublic(String(req.params.idOrSlug), apiKey);
    return res.status(200).json({ success: true, data: schema });
  } catch (error: any) {
    if (error instanceof FormValidationError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message,
        missingFields: error.missingFields,
        invalidFields: error.invalidFields,
      });
    }
    next(error);
  }
};

export const upsertFormSchemaApi = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const headerKey = req.headers['x-api-key'];
    const apiKey = typeof headerKey === 'string' ? headerKey.trim() : '';
    if (!apiKey && req.query.apiKey) {
      return res.status(401).json({
        success: false,
        error: 'API key must be provided via the X-API-Key header; query-string credentials are rejected for schema mutations.',
      });
    }
    const result = await FormsService.upsertFormSchemaByApiKey(
      String(req.params.idOrSlug),
      apiKey,
      req.body
    );
    return res.status(200).json({ success: true, data: result });
  } catch (error: any) {
    if (error instanceof FormValidationError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message,
        missingFields: error.missingFields,
        invalidFields: error.invalidFields,
      });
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
      return res.status(result.deduplicated ? 200 : 201).json({
        success: true,
        data: {
          message: result.successMessage,
          submissionId: result.submissionId,
          eventId: result.eventId,
          deduplicated: Boolean(result.deduplicated),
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
    if (error instanceof FormValidationError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message,
        missingFields: error.missingFields,
        invalidFields: error.invalidFields,
      });
    }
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

export const submitPublicInquiry = async (req: Request, res: Response) => {
  try {
    const meta = extractMetaTrackingFromRequest(req);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const payload =
      body.values && typeof body.values === 'object' ? { ...body.values, ...body } : body;

    const result = await FormsService.submitPublicVanityInquiry(payload, meta);
    if (!result.quarantined) {
      notifyOpsWebhookAsync('offering_inquiry_created', {
        offeringType: result.offeringType,
        selectedOffering: result.selectedOffering,
        formSlug: result.formSlug,
        submissionId: result.submissionId,
        email: payload.email || '',
        phone: payload.phone || '',
      });
    }
    return res.status(201).json({
      success: true,
      data: {
        message:
          result.successMessage ||
          'Thank you! Your inquiry has been received and our team will reach out shortly.',
        submissionId: result.submissionId,
        eventId: result.eventId,
        formSlug: result.formSlug,
        offeringType: result.offeringType,
        selectedOffering: result.selectedOffering,
        pixelEventName: result.pixelEventName || 'Lead',
      },
    });
  } catch (error: any) {
    const message = error?.message || 'Unable to submit inquiry right now.';
    const isClientValidation =
      message.includes('Please ') ||
      message.includes('Invalid ') ||
      message.includes('Multiple submissions') ||
      message.includes('not authorized');
    const status = message.includes('not provisioned') ? 503 : isClientValidation ? 400 : 500;
    if (status === 500) {
      console.error('[PublicFormsController.submitPublicInquiry]', message);
    }
    return res.status(status).json({
      success: false,
      error: status === 500 ? 'Unable to submit inquiry right now.' : message,
    });
  }
};

export const createCourseCheckout = async (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = await CourseCheckoutService.createCourseCheckoutSession({
      submissionId: String(body.submissionId || ''),
      courseSlug: typeof body.courseSlug === 'string' ? body.courseSlug : undefined,
      returnUrl: typeof body.returnUrl === 'string' ? body.returnUrl : undefined,
      cancelUrl: typeof body.cancelUrl === 'string' ? body.cancelUrl : undefined,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error: any) {
    if (error instanceof CourseCheckoutError) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error('[PublicFormsController.createCourseCheckout]', error?.message);
    return res.status(500).json({ success: false, error: 'Unable to start course checkout right now.' });
  }
};

export const confirmCoursePayment = async (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = await CourseCheckoutService.confirmCoursePayment({
      submissionId: String(body.submissionId || ''),
      sessionId: String(body.sessionId || ''),
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error: any) {
    if (error instanceof CourseCheckoutError) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error('[PublicFormsController.confirmCoursePayment]', error?.message);
    return res.status(500).json({ success: false, error: 'Unable to confirm course payment right now.' });
  }
};

export const handleCourse180PayWebhook = async (req: Request, res: Response) => {
  const rawBody = Buffer.isBuffer((req as any).rawBody)
    ? (req as any).rawBody.toString('utf8')
    : JSON.stringify(req.body || {});
  const sigHeader = req.headers['x-180-signature'] || req.headers['stripe-signature'] || '';
  const tsHeader = req.headers['x-180-timestamp'] || '';

  try {
    const result = await CourseCheckoutService.handle180PayWebhook({
      rawBody,
      signature: typeof sigHeader === 'string' ? sigHeader : '',
      timestamp: typeof tsHeader === 'string' ? tsHeader : undefined,
      decodedBody: req.body,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error: any) {
    if (error instanceof CourseCheckoutError) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error('[PublicFormsController.handleCourse180PayWebhook]', error?.message);
    return res.status(500).json({ success: false, error: 'Webhook processing failed.' });
  }
};

export const getCourseEmailStatus = async (_req: Request, res: Response) => {
  const status = await CourseCheckoutService.verifySmtpTransport();
  return res.status(200).json({
    success: true,
    data: {
      smtpConfigured: Boolean(status.hasCredentials),
      smtpVerified: Boolean(status.ok),
    },
  });
};

export const resendCourseWelcomeEmail = async (req: Request, res: Response) => {
  try {
    const submissionId = String(req.body?.submissionId || '');
    const result = await CourseCheckoutService.resendCourseWelcomeEmail(submissionId);
    return res.status(200).json({ success: true, data: result });
  } catch (error: any) {
    if (error instanceof CourseCheckoutError) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    return res.status(500).json({ success: false, error: 'Unable to resend welcome email right now.' });
  }
};
