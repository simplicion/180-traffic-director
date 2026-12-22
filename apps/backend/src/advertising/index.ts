import { Router } from 'express';
import formBuilderRoutes from './forms/form-builder.routes';
import developerFormsRoutes from './forms/developer-forms.routes';
import publicFormsRoutes from './forms/public-forms.routes';
import * as publicFormsController from './forms/public-forms.controller';
import websiteRoutes from './websites/website.routes';
import websitePublicRoutes from './websites/website-public.routes';
import * as websiteController from './websites/website.controller';
import mediaUploadRoutes, { uploadDir } from './storage/media-upload.routes';
import domainsRoutes from './domains/domains.routes';

export const advertisingProtectedRoutes = Router();
export const advertisingPublicRoutes = Router();

advertisingProtectedRoutes.use('/forms', formBuilderRoutes);
advertisingProtectedRoutes.use('/websites', websiteRoutes);

advertisingPublicRoutes.use('/forms', publicFormsRoutes);
advertisingPublicRoutes.post('/inquiry', publicFormsController.submitPublicInquiry);
advertisingPublicRoutes.post('/offerings/course-checkout', publicFormsController.createCourseCheckout);
advertisingPublicRoutes.post('/offerings/confirm-course-payment', publicFormsController.confirmCoursePayment);
advertisingPublicRoutes.post('/offerings/180pay-webhook', publicFormsController.handleCourse180PayWebhook);
advertisingPublicRoutes.get('/offerings/email-status', publicFormsController.getCourseEmailStatus);
advertisingPublicRoutes.post('/offerings/resend-welcome-email', publicFormsController.resendCourseWelcomeEmail);
advertisingPublicRoutes.post('/capture/:slug', publicFormsController.captureHeadlessSubmission);
advertisingPublicRoutes.use('/websites', websitePublicRoutes);
advertisingPublicRoutes.get('/domains/resolve', websiteController.publicResolveDomain);

export {
  formBuilderRoutes,
  developerFormsRoutes,
  publicFormsRoutes,
  websiteRoutes,
  websitePublicRoutes,
  mediaUploadRoutes,
  domainsRoutes,
  uploadDir,
};
