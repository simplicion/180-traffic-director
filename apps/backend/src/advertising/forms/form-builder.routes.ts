import { Router } from 'express';
import { requireScope } from '../../middleware/auth';
import * as formBuilderController from './form-builder.controller';

const router = Router();

router.route('/')
  .get(requireScope('forms:read'), formBuilderController.getForms)
  .post(requireScope('forms:write'), formBuilderController.createForm);

router.route('/:id')
  .get(requireScope('forms:read'), formBuilderController.getForm)
  .patch(requireScope('forms:write'), formBuilderController.updateForm)
  .delete(requireScope('forms:write'), formBuilderController.deleteForm);

router.route('/:id/api-key/regenerate')
  .post(requireScope('forms:write'), formBuilderController.regenerateApiKey);

router.route('/:id/payment-webhook-secret')
  .post(requireScope('forms:write'), formBuilderController.rotatePaymentWebhookSecret);

router.route('/:id/submissions')
  .get(requireScope('forms:read'), formBuilderController.getFormSubmissions)
  .delete(requireScope('forms:write'), formBuilderController.deleteAllSubmissions);

router.route('/:id/submissions/bulk-delete')
  .post(requireScope('forms:write'), formBuilderController.bulkDeleteSubmissions);

router.route('/submissions/:submissionId')
  .delete(requireScope('forms:write'), formBuilderController.deleteSubmission);

router.route('/submissions/:submissionId/status')
  .patch(requireScope('forms:write'), formBuilderController.updateSubmissionStatus);

router.route('/:id/export/csv')
  .get(requireScope('forms:read'), formBuilderController.exportSubmissionsCsv);

router.route('/:id/capi/test')
  .post(requireScope('forms:write'), formBuilderController.testFormCapi);

export default router;
