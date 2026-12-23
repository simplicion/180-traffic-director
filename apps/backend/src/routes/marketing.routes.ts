import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisRateLimitStore } from '@workspace/traffic-director';
import { protect } from '../middleware/auth';
import { sendStarterKitEmail } from '../services/lifecycle-email.service';
import { notifyOpsWebhookAsync } from '../services/offering-catalog.shared';

const router = Router();

const leadMagnetLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateLimitStore('td:rl:marketing_lm:'),
  message: { success: false, error: 'Too many requests. Please wait a minute and retry.' },
});

router.post('/lead-magnet', leadMagnetLimiter, async (req: Request, res: Response) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
      return res.status(400).json({ success: false, error: 'Valid email address is required.' });
    }

    const result = await sendStarterKitEmail({
      email,
      name: typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : undefined,
      whatsapp: typeof req.body?.whatsapp === 'string' ? req.body.whatsapp.trim().slice(0, 32) : undefined,
      source: typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 64) : 'free_tool',
      heardFrom: typeof req.body?.heardFrom === 'string' ? req.body.heardFrom.trim().slice(0, 120) : undefined,
      anonymousId: typeof req.body?.anonymousId === 'string' ? req.body.anonymousId.trim().slice(0, 64) : undefined,
      referralCode: typeof req.body?.referralCode === 'string' ? req.body.referralCode.trim().slice(0, 64) : undefined,
      pageUrl: typeof req.body?.pageUrl === 'string' ? req.body.pageUrl.trim().slice(0, 300) : undefined,
    });

    return res.json({
      success: true,
      emailSent: result.emailSent,
      message: result.emailSent
        ? 'Starter Kit sent to your inbox.'
        : 'Request received. Our team will follow up with your Starter Kit.',
    });
  } catch (err: any) {
    console.error('[marketing/lead-magnet] Error:', err?.message || err);
    return res.status(500).json({ success: false, error: 'Could not process request right now.' });
  }
});

router.post('/cancel-feedback', protect, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?.userId || (req as any).user?.sub;
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Authentication required.' });
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 180) : 'Unspecified';
    const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 1000) : '';
    const planName = typeof req.body?.planName === 'string' ? req.body.planName.trim().slice(0, 80) : '';
    const outcome = req.body?.outcome === 'save_accepted' ? 'save_accepted' : 'continue_cancel';

    notifyOpsWebhookAsync('subscription_cancel_feedback', {
      userId: String(userId),
      planName,
      reason,
      details,
      outcome,
      timestamp: new Date().toISOString(),
    });

    return res.json({
      success: true,
      message: outcome === 'save_accepted' ? 'Retention request recorded.' : 'Feedback recorded.',
    });
  } catch (err: any) {
    console.error('[marketing/cancel-feedback] Error:', err?.message || err);
    return res.status(500).json({ success: false, error: 'Could not record feedback right now.' });
  }
});

export default router;
