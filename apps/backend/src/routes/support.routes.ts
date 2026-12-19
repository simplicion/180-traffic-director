import { Router, Response } from 'express';
import { SupportTicketsService } from '../services/support-tickets.service';

const router = Router();

router.post('/tickets', async (req: any, res: Response) => {
  try {
    const userId = req.userId || req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Authentication required.' });
    }
    const ticket = await SupportTicketsService.createTicket(
      String(userId),
      {
        email: req.user?.email,
        name: req.user?.name,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      },
      req.body || {}
    );
    return res.status(201).json({ success: true, data: ticket });
  } catch (err: any) {
    const msg = err?.message || 'Unable to create support ticket.';
    const isValidation = msg.startsWith('Please ');
    return res.status(isValidation ? 400 : 500).json({ success: false, error: msg });
  }
});

router.get('/tickets', async (req: any, res: Response) => {
  try {
    const userId = req.userId || req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Authentication required.' });
    }
    const tickets = await SupportTicketsService.listUserTickets(String(userId));
    return res.json({ success: true, data: tickets });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: 'Failed to load support tickets.' });
  }
});

export default router;
