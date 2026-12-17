import assert from 'assert';
import { prisma } from '@workspace/db';
import {
  REDACTED_SECRET,
  TrafficAnalyticsService,
} from '../../src/index';

async function run() {
  console.log('=== Running Test 68: Visitor Lifetime Dossier, Journey Hydration & Cursor Pagination ===');

  const dbAny = prisma as any;
  const origFindFirst = dbAny.trafficLog.findFirst;
  const origFindMany = dbAny.trafficLog.findMany;
  const origCount = dbAny.trafficLog.count;
  const origUpdate = dbAny.trafficLog.update;
  const origUpdateMany = dbAny.trafficLog.updateMany;
  const origPixelFindMany = dbAny.trafficPixelLog.findMany;

  const ownerUserId = 'user_owner_68';
  const linkId = 'link_68';
  const mockLink = {
    id: linkId,
    name: 'Ebook Offer',
    slug: 'ebook-offer',
    userId: ownerUserId,
    fallbackUrl: 'https://safe.example.com',
  };

  // Multi-visit visitor footprint across redirect click, initial landing pixel, and return visit
  const storedLogs: any[] = [
    {
      id: 'log_5',
      linkId,
      timestamp: new Date('2026-12-18T10:05:00.000Z'),
      visitorHash: 'vh_other_user',
      externalId: 'td_eid_other',
      visitSessionId: 'vs_other',
      ipAddress: '198.51.100.20',
      userAgent: 'OtherBrowser/1.0',
      decision: 'safe',
      destinationUrl: 'https://safe.example.com',
      integrationMethod: 'subdomain',
      trafficChannel: 'Direct',
      country: 'US',
      fraudScore: 5,
      latencyMs: 1,
      link: mockLink,
    },
    {
      id: 'log_4',
      linkId,
      timestamp: new Date('2026-12-18T10:04:00.000Z'),
      visitorHash: 'vh_visitor_1_day2_ip',
      externalId: 'td_eid_visitor_1',
      visitSessionId: 'vs_2',
      ipAddress: '203.0.113.99',
      userAgent: 'Mozilla/5.0 Mobile',
      decision: 'target',
      actionType: 'js_pixel',
      matchedRuleName: 'Offer Page Activity',
      destinationUrl: 'https://offer.example.com/checkout',
      integrationMethod: 'js_pixel',
      trafficChannel: 'Meta Ads',
      clickIdType: 'fbclid',
      clickId: 'fb.1.170000.day2',
      country: 'IN',
      region: 'Maharashtra',
      city: 'Mumbai',
      isp: 'Jio Fiber',
      fraudScore: 0,
      latencyMs: 2,
      sessionJourneyJson: {
        visitSessionId: 'vs_2',
        maxScrollDepthPct: 95,
        scrollUpCount: 4,
        scrollDownCount: 10,
        totalScrollEvents: 14,
        activeDwellMs: 42000,
        totalPageMs: 55000,
        copyCount: 1,
        scrollStops: [
          { yPx: 1400, depthPct: 95, dwellMs: 8500, sectionLabel: 'Checkout Form', ts: '2026-12-18T10:04:40.000Z' }
        ],
        ctaClicks: [
          { text: 'Complete Purchase', tag: 'button', ts: '2026-12-18T10:04:45.000Z' }
        ],
        formInteractions: [
          {
            formId: 'checkout-form',
            eventType: 'submit',
            fields: {
              full_name: 'Neha Verma',
              email: 'neha@example.com',
              password: 'leakedRawPassword99',
              cvv: '442',
            },
            ts: '2026-12-18T10:04:50.000Z',
          }
        ],
        timeline: [
          { type: 'form_submit', label: 'Submitted Checkout Form', detail: '4 fields', ts: '2026-12-18T10:04:50.000Z' }
        ],
      },
      link: mockLink,
    },
    {
      id: 'log_3',
      linkId,
      timestamp: new Date('2026-12-18T10:01:05.000Z'),
      visitorHash: 'vh_visitor_1',
      externalId: 'td_eid_visitor_1',
      visitSessionId: 'vs_1',
      ipAddress: '203.0.113.50',
      userAgent: 'Mozilla/5.0 Mobile',
      decision: 'target',
      actionType: 'js_pixel',
      matchedRuleName: 'Landing Pixel',
      destinationUrl: 'https://offer.example.com/',
      integrationMethod: 'js_pixel',
      trafficChannel: 'Meta Ads',
      clickIdType: 'fbclid',
      clickId: 'fb.1.170000.day1',
      country: 'IN',
      region: 'Maharashtra',
      city: 'Pune',
      isp: 'Airtel',
      fraudScore: 0,
      latencyMs: 2,
      sessionJourneyJson: {
        visitSessionId: 'vs_1',
        maxScrollDepthPct: 60,
        scrollUpCount: 1,
        scrollDownCount: 6,
        totalScrollEvents: 7,
        activeDwellMs: 18000,
        totalPageMs: 22000,
        scrollStops: [
          { yPx: 620, depthPct: 60, dwellMs: 3100, sectionLabel: 'Pricing Tiers', ts: '2026-12-18T10:01:20.000Z' }
        ],
        timeline: [
          { type: 'page_view', label: 'Landed on Offer', ts: '2026-12-18T10:01:05.000Z' }
        ],
      },
      link: mockLink,
    },
    {
      id: 'log_2',
      linkId,
      timestamp: new Date('2026-12-18T10:01:00.000Z'),
      visitorHash: 'vh_visitor_1',
      externalId: null,
      visitSessionId: null,
      ipAddress: '203.0.113.50',
      userAgent: 'Mozilla/5.0 Mobile',
      decision: 'target',
      actionType: 'redirect_302',
      matchedRuleName: 'ads safety',
      destinationUrl: 'https://offer.example.com/',
      integrationMethod: 'subdomain',
      trafficChannel: 'Meta Ads',
      clickIdType: 'fbclid',
      clickId: 'fb.1.170000.day1',
      queryParamsJson: { fbclid: 'fb.1.170000.day1', utm_source: 'fb', ad_id: '998877' },
      country: 'IN',
      region: 'Maharashtra',
      city: 'Pune',
      isp: 'Airtel',
      fraudScore: 0,
      latencyMs: 1,
      sessionJourneyJson: null,
      link: mockLink,
    },
    {
      id: 'log_1',
      linkId,
      timestamp: new Date('2026-12-18T09:50:00.000Z'),
      visitorHash: 'vh_other_old',
      externalId: null,
      ipAddress: '198.51.100.1',
      userAgent: 'Mozilla/5.0',
      decision: 'safe',
      destinationUrl: 'https://safe.example.com',
      integrationMethod: 'direct_route',
      country: 'DE',
      fraudScore: 10,
      latencyMs: 1,
      link: mockLink,
    },
  ];

  const storedPixelLogs: any[] = [
    {
      id: 'px_1',
      linkId,
      timestamp: new Date('2026-12-18T10:04:55.000Z'),
      platform: 'meta',
      pixelId: '4732239947013199',
      eventId: 'evt_purchase_1',
      eventName: 'Purchase',
      deliverySource: 'hybrid',
      browserFired: true,
      capiFired: true,
      capiStatus: '200 OK',
      capiLatencyMs: 92,
      isBotFiltered: false,
      ipAddress: '203.0.113.99',
      userAgent: 'Mozilla/5.0 Mobile',
      fbp: 'fb.1.170000.111',
      fbc: 'fb.1.170000.fb.1.170000.day2',
    }
  ];

  const matchesOrClause = (row: any, orClauses: any[]): boolean => {
    if (!Array.isArray(orClauses) || orClauses.length === 0) return true;
    return orClauses.some((clause) => {
      if (clause.id !== undefined) return row.id === clause.id;
      if (clause.visitorHash?.in) return clause.visitorHash.in.includes(row.visitorHash);
      if (clause.externalId?.in) return clause.externalId.in.includes(row.externalId);
      if (clause.visitSessionId?.in) return clause.visitSessionId.in.includes(row.visitSessionId);
      if (clause.clickId?.in) return clause.clickId.in.includes(row.clickId);
      if (clause.ipAddress?.in) return clause.ipAddress.in.includes(row.ipAddress);
      if (clause.fbc?.contains) return String(row.fbc || '').includes(clause.fbc.contains);
      if (clause.ipAddress && clause.userAgent) {
        return row.ipAddress === clause.ipAddress && row.userAgent === clause.userAgent;
      }
      if (clause.timestamp?.lt) return row.timestamp < clause.timestamp.lt;
      if (clause.timestamp && clause.id?.lt) {
        return row.timestamp.getTime() === new Date(clause.timestamp).getTime() && row.id < clause.id.lt;
      }
      return false;
    });
  };

  let backfillCalled = false;

  try {
    dbAny.trafficLog.findFirst = async ({ where }: any) => {
      if (where?.link?.userId && where.link.userId !== ownerUserId) return null;
      if (where?.id) {
        return storedLogs.find((r) => r.id === where.id && (!where.linkId || r.linkId === where.linkId)) || null;
      }
      if (where?.visitSessionId) {
        return storedLogs.find((r) => r.visitSessionId === where.visitSessionId) || null;
      }
      return storedLogs[0] || null;
    };

    dbAny.trafficLog.findMany = async ({ where, take }: any) => {
      if (where?.link?.userId && where.link.userId !== ownerUserId) return [];
      let filtered = [...storedLogs];
      if (where?.AND && Array.isArray(where.AND)) {
        for (const sub of where.AND) {
          if (sub.OR) {
            filtered = filtered.filter((r) => matchesOrClause(r, sub.OR));
          }
        }
      } else if (where?.OR) {
        filtered = filtered.filter((r) => matchesOrClause(r, where.OR));
      }
      filtered.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime() || b.id.localeCompare(a.id));
      return take ? filtered.slice(0, take) : filtered;
    };

    dbAny.trafficLog.count = async ({ where }: any) => {
      if (where?.link?.userId && where.link.userId !== ownerUserId) return 0;
      let filtered = [...storedLogs];
      if (where?.OR) {
        filtered = filtered.filter((r) => matchesOrClause(r, where.OR));
      }
      return filtered.length;
    };

    dbAny.trafficPixelLog.findMany = async ({ where }: any) => {
      let filtered = [...storedPixelLogs];
      if (where?.OR) {
        filtered = filtered.filter((r) => matchesOrClause(r, where.OR));
      }
      return filtered;
    };

    dbAny.trafficLog.update = async ({ where, data }: any) => ({ id: where.id, ...data });
    dbAny.trafficLog.updateMany = async ({ where, data }: any) => {
      if (where?.visitorHash === 'vh_visitor_1' && data?.externalId === 'td_eid_visitor_1') {
        backfillCalled = true;
      }
      return { count: 1 };
    };

    // 1. Strict userId isolation check
    await assert.rejects(
      () => TrafficAnalyticsService.getVisitorLifetimeProfile(undefined, linkId, 'log_2'),
      /Unauthorized/
    );
    await assert.rejects(
      () => TrafficAnalyticsService.getVisitorLifetimeProfile('wrong_user', linkId, 'log_2'),
      /not found or unauthorized/i
    );

    // 2. Clicking redirect_302 row (log_2, which itself has null sessionJourneyJson!) hydrates full lifetime history (log_2 + log_3 + log_4 + px_1)
    const profile = await TrafficAnalyticsService.getVisitorLifetimeProfile(ownerUserId, linkId, 'log_2');
    assert.strictEqual(profile.selectedLog.id, 'log_2');
    assert.deepStrictEqual(profile.selectedLog.queryParamsJson.ad_id, '998877');
    assert.strictEqual(profile.lifetime.totalVisits, 3, 'Must unify click log_2, pixel landing log_3, and day-2 visit log_4 via visitorHash + externalId');
    assert.strictEqual(profile.lifetime.offerVisits, 3);
    assert.strictEqual(profile.lifetime.conversionsCount, 1);
    assert.strictEqual(profile.lifetime.capiDispatchedCount, 1);
    assert.strictEqual(profile.lifetime.maxScrollDepthPct, 95);
    assert.strictEqual(profile.lifetime.totalActiveDwellMs, 60000, 'Must sum distinct session dwell times (18s + 42s)');
    assert.strictEqual(profile.lifetime.totalScrollUp, 5);
    assert.strictEqual(profile.lifetime.totalScrollDown, 16);
    assert.strictEqual(profile.lifetime.scrollStops.length, 2);
    assert.strictEqual(profile.lifetime.formInteractions.length, 1);
    assert.strictEqual(profile.lifetime.formInteractions[0].fields.email, 'neha@example.com');
    assert.strictEqual(profile.lifetime.formInteractions[0].fields.password, REDACTED_SECRET, 'Sensitive form fields must stay redacted');
    assert.strictEqual(profile.lifetime.formInteractions[0].fields.cvv, REDACTED_SECRET);
    assert.strictEqual(profile.pixelEvents.length, 1);
    assert.strictEqual(profile.pixelEvents[0].eventName, 'Purchase');
    assert(profile.lifetime.timeline.length >= 6, 'Chronological timeline must include visits, scroll stops, forms, and pixel conversions');

    // 3. Cursor-based infinite scroll pagination walks all 5 rows without duplicates or skips
    const page1 = await TrafficAnalyticsService.getLogs(ownerUserId, {
      linkId,
      useCursor: true,
      limit: 2,
      includeTotalCount: true,
    });
    assert.strictEqual(page1.logs.length, 2);
    assert.strictEqual(page1.logs[0].id, 'log_5');
    assert.strictEqual(page1.logs[1].id, 'log_4');
    assert.strictEqual(page1.pageInfo?.hasNextPage, true);
    assert.strictEqual(page1.pageInfo?.totalCount, 5);

    const page2 = await TrafficAnalyticsService.getLogs(ownerUserId, {
      linkId,
      cursor: page1.pageInfo?.endCursor || undefined,
      limit: 2,
    });
    assert.strictEqual(page2.logs.length, 2);
    assert.strictEqual(page2.logs[0].id, 'log_3');
    assert.strictEqual(page2.logs[1].id, 'log_2');
    assert.strictEqual(page2.pageInfo?.hasNextPage, true);

    const page3 = await TrafficAnalyticsService.getLogs(ownerUserId, {
      linkId,
      cursor: page2.pageInfo?.endCursor || undefined,
      limit: 2,
    });
    assert.strictEqual(page3.logs.length, 1);
    assert.strictEqual(page3.logs[0].id, 'log_1');
    assert.strictEqual(page3.pageInfo?.hasNextPage, false);

    // 4. recordJourneyTelemetry backfills externalId onto recent same-visitor rows
    await TrafficAnalyticsService.recordJourneyTelemetry({
      linkId,
      visitSessionId: 'vs_1',
      visitorHash: 'vh_visitor_1',
      externalId: 'td_eid_visitor_1',
      journey: { maxScrollDepthPct: 65, scrollDownCount: 3 },
    });
    assert.strictEqual(backfillCalled, true, 'recordJourneyTelemetry must backfill externalId onto matching visitorHash rows');

    console.log('✅ Test 68 PASSED: Visitor Lifetime Dossier, Redaction & Cursor Lazy Pagination verified!');
  } finally {
    dbAny.trafficLog.findFirst = origFindFirst;
    dbAny.trafficLog.findMany = origFindMany;
    dbAny.trafficLog.count = origCount;
    dbAny.trafficLog.update = origUpdate;
    dbAny.trafficLog.updateMany = origUpdateMany;
    dbAny.trafficPixelLog.findMany = origPixelFindMany;
  }
}

run().catch((err) => {
  console.error('❌ Test 68 FAILED:', err);
  process.exit(1);
});
