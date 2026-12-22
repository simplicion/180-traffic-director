import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisRateLimitStore } from '@workspace/traffic-director';
import * as publicFormsController from './public-forms.controller';
import { registerFormLinkedPixelBridge } from './linked-pixel-bridge';

registerFormLinkedPixelBridge();

const router = Router();
const paymentConfirmationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many payment confirmations. Retry shortly.' }
});

const publicSchemaLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateLimitStore('td:rl:forms_schema_public:'),
  message: { success: false, error: 'Too many form schema requests. Retry shortly.' }
});

router.route('/inquiry')
  .post(publicFormsController.submitPublicInquiry);

router.route('/offerings/course-checkout')
  .post(publicFormsController.createCourseCheckout);

router.route('/offerings/confirm-course-payment')
  .post(publicFormsController.confirmCoursePayment);

router.route('/offerings/180pay-webhook')
  .post(paymentConfirmationLimiter, publicFormsController.handleCourse180PayWebhook);

router.route('/offerings/email-status')
  .get(publicFormsController.getCourseEmailStatus);

router.route('/offerings/resend-welcome-email')
  .post(publicFormsController.resendCourseWelcomeEmail);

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

router.route('/:idOrSlug/api/schema')
  .get(publicSchemaLimiter, publicFormsController.getFormSchemaApi)
  .put(publicSchemaLimiter, publicFormsController.upsertFormSchemaApi);

export default router;
