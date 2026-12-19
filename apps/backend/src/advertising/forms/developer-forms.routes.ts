import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisRateLimitStore } from '@workspace/traffic-director';
import { requireScope } from '../../middleware/auth';
import * as developerFormsController from './developer-forms.controller';

const router = Router();

const developerCreateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateLimitStore('td:rl:developer_forms_create:'),
  message: { success: false, error: 'Too many form creation requests. Retry shortly.' },
});

const developerSchemaLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateLimitStore('td:rl:developer_forms_schema:'),
  message: { success: false, error: 'Too many form schema mutation requests. Retry shortly.' },
});

router
  .route('/')
  .get(requireScope('forms:read'), developerFormsController.listDeveloperForms)
  .post(
    requireScope('forms:write'),
    developerCreateLimiter,
    developerFormsController.createDeveloperForm
  );

router
  .route('/:idOrSlug/schema')
  .get(requireScope('forms:read'), developerFormsController.getDeveloperFormSchema)
  .put(
    requireScope('forms:schema'),
    developerSchemaLimiter,
    developerFormsController.upsertDeveloperFormSchema
  );

export default router;
