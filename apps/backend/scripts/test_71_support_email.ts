import express from 'express';
import http from 'http';
import supportRoutes from '../src/routes/support.routes';
import {
  SUPPORT_RECIPIENT_EMAIL,
  SupportTicketsService,
} from '../src/services/support-tickets.service';

let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    throw new Error(`${label}${detail ? ` — ${detail}` : ''}`);
  }
  passed++;
  console.log(`✅ PASS [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function run() {
  console.log('\n🧪 Running Test 71: Direct Support Email (simplicion.com@gmail.com)\n');

  check(
    SUPPORT_RECIPIENT_EMAIL === 'simplicion.com@gmail.com',
    'Default support email recipient matches simplicion.com@gmail.com'
  );

  let rejected = false;
  try {
    SupportTicketsService.validateCreateInput({ subject: 'Hi', message: 'ok' });
  } catch {
    rejected = true;
  }
  check(rejected, 'validateCreateInput rejects short subject/message');

  const mailtoUrl = SupportTicketsService.buildSupportMailtoUrl({
    ticketNumber: 'TD-4042-AA',
    category: 'CAPI_TRACKING',
    priority: 'URGENT',
    subject: 'Verify Purchase deduplication',
    message: 'Need help checking browser vs server event_id match.',
    userEmail: 'buyer@example.com',
    pagePath: '/traffic-director/links',
  });
  check(
    mailtoUrl.startsWith('mailto:simplicion.com@gmail.com?'),
    'buildSupportMailtoUrl targets simplicion.com@gmail.com'
  );
  check(
    decodeURIComponent(mailtoUrl).includes('Verify Purchase deduplication') &&
      decodeURIComponent(mailtoUrl).includes('Need help checking browser vs server event_id match.'),
    'mailtoUrl includes subject and message payload'
  );

  const app = express();
  app.use(express.json());
  app.use('/api/v1/support', (req: any, _res, next) => {
    req.userId = 'user_support_71';
    req.user = { id: 'user_support_71', email: 'buyer@example.com', name: 'Test Buyer' };
    next();
  }, supportRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const res = await fetch(`${baseUrl}/api/v1/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'BILLING',
        priority: 'HIGH',
        subject: 'Invoice receipt request',
        message: 'Please send GST invoice for our Starter Edge plan.',
        pagePath: '/traffic-director/subscription',
      }),
    });
    const json: any = await res.json();
    check(res.status === 201 && json.success === true, 'POST /api/v1/support/tickets returns 201');
    check(
      json.data?.supportEmail === 'simplicion.com@gmail.com',
      'Response includes supportEmail simplicion.com@gmail.com'
    );
    check(
      typeof json.data?.mailtoUrl === 'string' &&
        json.data.mailtoUrl.startsWith('mailto:simplicion.com@gmail.com?'),
      'Response returns valid mailtoUrl targeting simplicion.com@gmail.com'
    );

    const badRes = await fetch(`${baseUrl}/api/v1/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: 'ab', message: 'bad' }),
    });
    check(badRes.status === 400, 'POST /api/v1/support/tickets returns 400 on short subject');

    console.log(`\n🎉 ALL TEST 71 CHECKS PASSED (${passed}/${passed})!\n`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

run().catch((err) => {
  console.error('❌ Test 71 failed:', err);
  process.exit(1);
});
