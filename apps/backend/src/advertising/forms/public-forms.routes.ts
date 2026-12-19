import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as publicFormsController from './public-forms.controller';

const router = Router();
const paymentConfirmationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many payment confirmations. Retry shortly.' }
});

router.route('/inquiry')
  .post(publicFormsController.submitPublicInquiry);

router.route('/:slug')
  .get(publicFormsController.getFormBySlug);

router.route('/:slug/submit')
  .post(publicFormsController.submitForm);

router.route('/:slug/payment-confirmation')
  .post(paymentConfirmationLimiter, publicFormsController.confirmFormPayment);

router.route('/capture/:slug')
  .post(publicFormsController.captureHeadlessSubmission);

router.route('/:slug/capture')
  .post(publicFormsController.captureHeadlessSubmission);

router.route('/:idOrSlug/submissions')
  .get(publicFormsController.getFormSubmissionsApi);

router.route('/:idOrSlug/api/submissions')
  .get(publicFormsController.getFormSubmissionsApi);

export default router;
