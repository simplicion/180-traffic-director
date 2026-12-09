import { Request, Response, NextFunction } from 'express';
import { FormsService } from '@workspace/advertising';
import { extractMetaTrackingFromRequest } from '../utils/request-meta';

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
