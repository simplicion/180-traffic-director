import assert from 'assert';
import { prisma } from '@workspace/db';
import {
  REDACTED_SECRET,
  sanitizeJourneyPayload,
  mergeSessionJourneys,
  ClientShieldGenerator,
  TrafficAnalyticsService,
} from '../../src/index';

async function run() {
  console.log('=== Running Test 65: Visitor Behavioral Journey, Scroll Stops & Safe Form Redaction ===');

  const rawPayload = {
    visitSessionId: 'td_vs_abc123',
    pageUrl: 'https://offer.example.com/checkout',
    pageTitle: 'Checkout Offer',
    maxScrollDepthPct: 78,
    scrollUpCount: 3,
    scrollDownCount: 9,
    totalScrollEvents: 12,
    activeDwellMs: 24500,
    totalPageMs: 30000,
    idleCount: 1,
    copyCount: 2,
    scrollStops: [
      { yPx: 820, depthPct: 45, dwellMs: 4200, sectionLabel: 'Pricing Tiers', elementTag: 'section', textSnippet: 'Starter & Pro Plans', ts: '2026-12-18T00:00:05.000Z' },
    ],
    ctaClicks: [
      { text: 'Proceed to Payment', tag: 'button', ts: '2026-12-18T00:00:12.000Z' },
    ],
    formInteractions: [
      {
        formId: 'checkout-form',
        eventType: 'submit',
        fields: {
          full_name: 'Aarav Sharma',
          email: 'aarav@example.com',
          city: 'Mumbai',
          password: 'SuperSecretPassword123',
          card_number: '4111 1111 1111 4242',
          cvv: '892',
          otp_code: '654321',
          notes: 'Deliver after 6pm',
        },
        ts: '2026-12-18T00:00:20.000Z',
      },
    ],
    timeline: [
      { type: 'page_view', label: 'Page Loaded', ts: '2026-12-18T00:00:00.000Z' },
      { type: 'scroll_stop', label: 'Stopped at 45% (Pricing Tiers)', detail: '4.2s', ts: '2026-12-18T00:00:05.000Z' },
      { type: 'form_submit', label: 'Submitted Form: checkout-form', detail: '8 fields captured', ts: '2026-12-18T00:00:20.000Z' },
    ],
  };

  const sanitized = sanitizeJourneyPayload(rawPayload);
  assert(sanitized, 'Sanitized payload should not be null');
  assert.strictEqual(sanitized.maxScrollDepthPct, 78);
  assert.strictEqual(sanitized.scrollUpCount, 3);
  assert.strictEqual(sanitized.scrollDownCount, 9);
  assert.strictEqual(sanitized.scrollStops[0].sectionLabel, 'Pricing Tiers');

  const formFields = sanitized.formInteractions[0].fields;
  assert.strictEqual(formFields.full_name, 'Aarav Sharma');
  assert.strictEqual(formFields.email, 'aarav@example.com');
  assert.strictEqual(formFields.notes, 'Deliver after 6pm');
  assert.strictEqual(formFields.password, REDACTED_SECRET, 'Password must be redacted');
  assert.strictEqual(formFields.card_number, REDACTED_SECRET, 'Card number must be redacted');
  assert.strictEqual(formFields.cvv, REDACTED_SECRET, 'CVV must be redacted');
  assert.strictEqual(formFields.otp_code, REDACTED_SECRET, 'OTP must be redacted');
  assert(sanitized.formInteractions[0].redactedKeys.includes('password'));
  assert(sanitized.formInteractions[0].redactedKeys.includes('cvv'));

  // Test merge deduplication & monotonic max values
  const secondBeacon = {
    visitSessionId: 'td_vs_abc123',
    maxScrollDepthPct: 92,
    scrollUpCount: 5,
    scrollDownCount: 11,
    activeDwellMs: 39000,
    scrollStops: [
      { yPx: 820, depthPct: 45, dwellMs: 4200, sectionLabel: 'Pricing Tiers', elementTag: 'section', textSnippet: 'Starter & Pro Plans', ts: '2026-12-18T00:00:05.000Z' },
      { yPx: 1900, depthPct: 92, dwellMs: 7500, sectionLabel: 'Guarantee FAQ', elementTag: 'h2', ts: '2026-12-18T00:00:35.000Z' },
    ],
    timeline: [
      { type: 'page_view', label: 'Page Loaded', ts: '2026-12-18T00:00:00.000Z' },
      { type: 'scroll_stop', label: 'Stopped at 92% (Guarantee FAQ)', detail: '7.5s', ts: '2026-12-18T00:00:35.000Z' },
    ],
  };

  const merged = mergeSessionJourneys(sanitized, secondBeacon, 'td_vs_abc123');
  assert(merged);
  assert.strictEqual(merged.maxScrollDepthPct, 92);
  assert.strictEqual(merged.scrollUpCount, 5);
  assert.strictEqual(merged.scrollDownCount, 11);
  assert.strictEqual(merged.scrollStops.length, 2, 'Duplicate stop should be deduplicated');
  assert.strictEqual(merged.timeline.length, 4);

  // Verify Universal Pixel async script emits persistent _td_eid + journey tracker + preserves bot suppression
  const tagScript = ClientShieldGenerator.generateUniversalPixelTag({
    slug: 'demo-slug',
    apiBaseUrl: 'https://api.example.com',
    activePlatform: 'meta',
    masterPixelId: '123456789012345',
    fireOnBots: false,
    trackPageViews: true,
    trackOutbound: true,
    events: [{ eventName: 'Purchase', triggerType: 'auto_intent', isEnabled: true }],
  });
  assert(tagScript.includes('var suppressAds = (isBot && !_fireOnBots)'), 'Must preserve existing bot suppression contract');
  assert(tagScript.includes("'_td_eid'"), 'Must persist 1st-party external ID in localStorage');
  assert(tagScript.includes('__td_journey_heartbeat'), 'Must emit journey telemetry heartbeat');
  assert(tagScript.includes('scrollUpCount'), 'Must track scroll up count');
  assert(tagScript.includes('scrollStops'), 'Must track scroll stop anchors');
  assert(tagScript.includes('[REDACTED_SECRET]'), 'Client script must redact secrets before transmission');

  // Verify TrafficAnalyticsService.recordJourneyTelemetry updates mocked TrafficLog cleanly & getLogs surfaces journey
  const dbAny = prisma as any;
  const origFindFirst = dbAny.trafficLog.findFirst;
  const origUpdate = dbAny.trafficLog.update;
  const origFindMany = dbAny.trafficLog.findMany;
  const origCount = dbAny.trafficLog.count;
  let updatedPayload: any = null;
  dbAny.trafficLog.findFirst = async () => ({
    id: 'log-1',
    sessionJourneyJson: sanitized,
    externalId: null,
  });
  dbAny.trafficLog.update = async ({ data }: any) => {
    updatedPayload = data;
    return { id: 'log-1' };
  };
  dbAny.trafficLog.findMany = async () => ([
    {
      id: 'log-1',
      visitSessionId: 'td_vs_abc123',
      externalId: 'td_eid_999',
      sessionJourneyJson: updatedPayload?.sessionJourneyJson || merged,
    },
  ]);
  dbAny.trafficLog.count = async () => 1;

  try {
    const res = await TrafficAnalyticsService.recordJourneyTelemetry({
      linkId: 'link-1',
      visitSessionId: 'td_vs_abc123',
      externalId: 'td_eid_999',
      journey: secondBeacon,
    });
    assert.deepStrictEqual(res, { id: 'log-1' });
    assert.strictEqual(updatedPayload.externalId, 'td_eid_999');
    assert.strictEqual(updatedPayload.sessionJourneyJson.maxScrollDepthPct, 92);
    assert.strictEqual(updatedPayload.sessionJourneyJson.formInteractions[0].fields.password, REDACTED_SECRET);

    const logsRes = await TrafficAnalyticsService.getLogs('user-1', { linkId: 'link-1', page: 1, limit: 10 });
    assert.strictEqual(logsRes.logs.length, 1);
    assert.strictEqual(logsRes.logs[0].externalId, 'td_eid_999');
    assert.strictEqual(logsRes.logs[0].sessionJourneyJson.maxScrollDepthPct, 92);
  } finally {
    dbAny.trafficLog.findFirst = origFindFirst;
    dbAny.trafficLog.update = origUpdate;
    dbAny.trafficLog.findMany = origFindMany;
    dbAny.trafficLog.count = origCount;
  }

  console.log('✅ Test 65 passed! Journey replay, scroll stops, merge logic, and secret redaction verified.');
}

run().catch((err) => {
  console.error('❌ Test 65 failed:', err);
  process.exit(1);
});
