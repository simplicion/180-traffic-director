import { Request, Response, NextFunction } from 'express';
import { FormsService, FormValidationError } from '@workspace/advertising';
import { TrafficDirectorBillingService } from '@workspace/traffic-director';

const userOf = (req: Request): string => {
  const reqAny = req as any;
  return reqAny.userId || reqAny.user?.id || reqAny.user?.userId || '';
};

export const listDeveloperForms = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = userOf(req);
    const forms = await FormsService.getForms(userId);
    const safeSummaries = forms.map((f: any) => ({
      id: f.id,
      title: f.title,
      description: f.description,
      slug: f.slug,
      formCode: f.formCode,
      formType: f.formType,
      isActive: f.isActive,
      viewsCount: f.viewsCount || 0,
      conversionRate: f.conversionRate || 0,
      submissionsCount: f._count?.submissions || 0,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
      endpoints: {
        submit: `/api/public/forms/${f.slug}/submit`,
        capture: `/api/public/capture/${f.slug}`,
        schema: `/api/public/forms/${f.slug}/api/schema`,
        submissions: `/api/public/forms/${f.slug}/api/submissions`,
      },
    }));

    return res.status(200).json({
      success: true,
      results: safeSummaries.length,
      data: { forms: safeSummaries },
    });
  } catch (error) {
    next(error);
  }
};

export const createDeveloperForm = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = userOf(req);
    const form = await FormsService.withUserCreateLock(userId, async () => {
      await TrafficDirectorBillingService.assertCanCreateForm(userId);
      const billingStatus = await TrafficDirectorBillingService.getSubscriptionStatus(userId);
      const maxFormsQuota = billingStatus?.subscription?.maxForms;
      return await FormsService.createDeveloperForm(userId, req.body, { maxFormsQuota });
    });
    return res.status(201).json({
      success: true,
      data: { form },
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
        error: error.message.replace(/^SUBSCRIPTION_REQUIRED:\s*/i, ''),
      });
    }
    next(error);
  }
};

export const getDeveloperFormSchema = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = userOf(req);
    const schema = await FormsService.getFormSchemaForOwner(String(req.params.idOrSlug), userId);
    return res.status(200).json({
      success: true,
      data: schema,
    });
  } catch (error: any) {
    if (error?.message === 'No form found with that ID') {
      return res.status(404).json({ success: false, error: 'Form not found.' });
    }
    next(error);
  }
};

export const upsertDeveloperFormSchema = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = userOf(req);
    const result = await FormsService.upsertFormSchemaForOwner(
      String(req.params.idOrSlug),
      userId,
      req.body
    );
    return res.status(200).json({
      success: true,
      data: result,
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
    if (error?.message === 'No form found with that ID') {
      return res.status(404).json({ success: false, error: 'Form not found.' });
    }
    next(error);
  }
};
