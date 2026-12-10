import { Router } from 'express';
import * as formBuilderController from './form-builder.controller';

const router = Router();

router.route('/')
  .get(formBuilderController.getForms)
  .post(formBuilderController.createForm);

router.route('/:id')
  .get(formBuilderController.getForm)
  .patch(formBuilderController.updateForm)
  .delete(formBuilderController.deleteForm);

router.route('/:id/api-key/regenerate')
  .post(formBuilderController.regenerateApiKey);

router.route('/:id/payment-webhook-secret')
  .post(formBuilderController.rotatePaymentWebhookSecret);

router.route('/:id/submissions')
  .get(formBuilderController.getFormSubmissions)
  .delete(formBuilderController.deleteAllSubmissions);

router.route('/:id/submissions/bulk-delete')
  .post(formBuilderController.bulkDeleteSubmissions);

router.route('/submissions/:submissionId')
  .delete(formBuilderController.deleteSubmission);

router.route('/submissions/:submissionId/status')
  .patch(formBuilderController.updateSubmissionStatus);

router.route('/:id/export/csv')
  .get(formBuilderController.exportSubmissionsCsv);

router.route('/:id/capi/test')
  .post(formBuilderController.testFormCapi);

export default router;
