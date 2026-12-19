import { Request, Response, NextFunction } from 'express';
import { FormsService, FormCapiService, FormValidationError } from '@workspace/advertising';
import { TrafficDirectorBillingService } from '@workspace/traffic-director';

const userOf = (req: Request): string => {
  const reqAny = req as any;
  return reqAny.userId || reqAny.user?.id || reqAny.user?.userId || '';
};

export const createForm = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = userOf(req);
    const form = await FormsService.withUserCreateLock(userId, async () => {
      await TrafficDirectorBillingService.assertCanCreateForm(userId);
      const billingStatus = await TrafficDirectorBillingService.getSubscriptionStatus(userId);
      const maxFormsQuota = billingStatus?.subscription?.maxForms;
      return await FormsService.createForm({
        ...req.body,
        userId,
        maxFormsQuota,
      });
    });

    res.status(201).json({
      status: 'success',
      data: { form }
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
    if (error?.message && String(error.message).includes('SUBSCRIPTION_REQUIRED')) {
      return res.status(403).json({
        success: false,
        code: 'SUBSCRIPTION_REQUIRED',
        error: error.message.replace(/^SUBSCRIPTION_REQUIRED:\s*/i, '')
      });
    }
    next(error);
  }
};

export const getForms = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = userOf(req);
    const forms = await FormsService.getForms(userId);

    res.status(200).json({
      status: 'success',
      results: forms.length,
      data: { forms }
    });
  } catch (error) {
    next(error);
  }
};

export const getForm = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    if (!id || id === 'default') {
      return res.status(200).json({ status: 'success', data: { form: null } });
    }
    const form = await FormsService.getFormById(id, userOf(req));

    res.status(200).json({
      status: 'success',
      data: { form }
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
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const updateForm = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const form = await FormsService.updateForm(String(req.params.id), req.body, userOf(req));

    res.status(200).json({
      status: 'success',
      data: { form }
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
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const regenerateApiKey = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const apiKey = await FormsService.regenerateApiKey(String(req.params.id), userOf(req));

    res.status(200).json({
      status: 'success',
      data: { apiKey }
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
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const rotatePaymentWebhookSecret = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const secret = await FormsService.rotatePaymentWebhookSecret(String(req.params.id), userOf(req));
    res.status(200).json({
      success: true,
      data: { secret }
    });
  } catch (error: any) {
    if (error.message === 'Authentication required') {
      return res.status(401).json({ success: false, error: error.message });
    }
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ success: false, error: error.message });
    }
    next(error);
  }
};

export const deleteForm = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await FormsService.deleteForm(String(req.params.id), userOf(req));

    res.status(204).json({
      status: 'success',
      data: null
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
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const getFormSubmissions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const submissions = await FormsService.getFormSubmissions(String(req.params.id), userOf(req));

    res.status(200).json({
      status: 'success',
      results: submissions.length,
      data: { submissions }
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
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const exportSubmissionsCsv = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { filename, csv } = await FormsService.exportSubmissionsCsv(String(req.params.id), userOf(req));

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  } catch (error: any) {
    if (error instanceof FormValidationError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message,
        missingFields: error.missingFields,
        invalidFields: error.invalidFields,
      });
    }
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const deleteSubmission = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await FormsService.deleteSubmission(String(req.params.submissionId), userOf(req));

    res.status(200).json({
      status: 'success',
      data: result
    });
  } catch (error: any) {
    if (error.message === 'Submission not found') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const bulkDeleteSubmissions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { submissionIds } = req.body;
    if (!Array.isArray(submissionIds) || submissionIds.length === 0) {
      return res.status(400).json({ error: 'Please provide an array of submissionIds to delete' });
    }

    const result = await FormsService.deleteSubmissions(submissionIds, userOf(req));

    res.status(200).json({
      status: 'success',
      data: result
    });
  } catch (error: any) {
    next(error);
  }
};

export const deleteAllSubmissions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await FormsService.deleteAllSubmissions(String(req.params.id), userOf(req));

    res.status(200).json({
      status: 'success',
      data: result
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
    if (error.message === 'No form found with that ID') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const updateSubmissionStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'Please provide a valid status string' });
    }

    const result = await FormsService.updateSubmissionStatus(String(req.params.submissionId), status, userOf(req));

    res.status(200).json({
      status: 'success',
      data: result
    });
  } catch (error: any) {
    if (error.message === 'Submission not found') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
};

export const testFormCapi = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = userOf(req);
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    const { pixelId, accessToken, testEventCode, eventName, currency, value, eventSourceUrl } = req.body || {};
    const ipAddress =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      (req.headers['cf-connecting-ip'] as string) ||
      req.socket.remoteAddress ||
      undefined;
    const userAgent = (req.headers['user-agent'] as string) || undefined;

    const result = await FormCapiService.sendTestEvent(String(req.params.id), userId, {
      pixelId,
      accessToken,
      testEventCode,
      eventName,
      currency,
      value: value !== undefined ? Number(value) : undefined,
      ipAddress,
      userAgent,
      eventSourceUrl,
    });

    res.status(result.success ? 200 : 400).json({
      status: result.success ? 'success' : 'error',
      success: result.success,
      data: result,
      error: result.error,
    });
  } catch (error: any) {
    if (error.message === 'Authentication required') {
      return res.status(401).json({ success: false, error: error.message });
    }
    if (error.message === 'Form not found or access denied') {
      return res.status(404).json({ success: false, error: error.message });
    }
    if (String(error.message || '').includes('required')) {
      return res.status(400).json({ success: false, error: error.message });
    }
    next(error);
  }
};
