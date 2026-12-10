import assert from 'assert';
import vm from 'vm';
import express from 'express';
import { CapiDispatcherService, ClientShieldGenerator, PixelManagerService } from '@workspace/traffic-director';
import { PublicRoutingController } from '../src/controllers/public-routing.controller';

class FakeBlob {
  parts: unknown[];
  type: string;

  constructor(parts: unknown[], options?: { type?: string }) {
    this.parts = parts;
    this.type = options?.type || '';
  }
}

async function run() {
  const normalized = PixelManagerService.normalizeUserData({
    firstName: 'Élodie',
    state: 'California',
    postalCode: '90210-1234',
    country: 'United States',
    gender: 'female',
    dob: '1987-04-23',
    subscriptionId: 'sub_44'
  });
  assert.strictEqual(normalized.fn?.[0], PixelManagerService.hashSha256('élodie'));
  assert.strictEqual(normalized.st?.[0], PixelManagerService.hashSha256('ca'));
  assert.strictEqual(normalized.zp?.[0], PixelManagerService.hashSha256('90210'));
  assert.strictEqual(normalized.country?.[0], PixelManagerService.hashSha256('us'));
  assert.strictEqual(normalized.ge?.[0], PixelManagerService.hashSha256('f'));
  assert.strictEqual(normalized.db?.[0], PixelManagerService.hashSha256('19870423'));
  assert.strictEqual(normalized.subscription_id, 'sub_44');
  assert.strictEqual(
    PixelManagerService.normalizeUserData({ dob: '1987-02-31', gender: 'unspecified' }).db,
    undefined
  );

  const script = ClientShieldGenerator.generateUniversalPixelTag({
    slug: 'simulation',
    apiBaseUrl: 'https://api.example.test',
    activePlatform: 'meta',
    masterPixelId: '123456789012345',
    enableCapi: true,
    trackPageViews: false,
    events: [{ eventName: 'ViewContent', triggerType: 'auto_intent' }]
  });
  assert.doesNotThrow(() => new vm.Script(script), 'Generated tag must parse as valid JavaScript');
  assert(script.includes("new Blob([bodyStr], { type: 'text/plain;charset=UTF-8' })"));
  assert(script.includes('vcFiredPaths'), 'ViewContent needs route-scoped deduplication');
  assert(script.includes('application/ld+json'), 'Catalog extraction should inspect JSON-LD products');

  const documentHandlers: Record<string, Array<(event: any) => void>> = {};
  const windowHandlers: Record<string, Array<(...args: any[]) => void>> = {};
  const sessionValues = new Map<string, string>();
  const scheduledTimeouts: Array<() => void> = [];
  const beacons: Array<{ type: string; payload: any }> = [];
  let cookies = '';

  const sandbox: any = {
    Date,
    Math,
    JSON,
    RegExp,
    String,
    parseFloat,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: (callback: () => void) => {
      scheduledTimeouts.push(callback);
      return scheduledTimeouts.length;
    },
    Blob: FakeBlob,
    navigator: { userAgent: 'Mozilla/5.0 Desktop', webdriver: false, maxTouchPoints: 1,
      sendBeacon: (_url: string, body: any) => {
        const raw = body instanceof FakeBlob ? body.parts[0] : body;
        beacons.push({ type: body instanceof FakeBlob ? body.type : 'text/plain', payload: JSON.parse(String(raw)) });
        return true;
      }
    },
    sessionStorage: {
      getItem: (key: string) => sessionValues.get(key) || null,
      setItem: (key: string, value: string) => sessionValues.set(key, value)
    },
    location: { hostname: 'shop.example.test', href: 'https://shop.example.test/product', pathname: '/product', search: '' },
    history: { pushState: () => {} },
    addEventListener: (name: string, fn: (...args: any[]) => void) => {
      (windowHandlers[name] ||= []).push(fn);
    },
    fbq: Object.assign(() => {}, { callMethod: null, queue: [], loaded: true, version: '2.0', push: () => {} })
  };
  sandbox.window = sandbox;
  sandbox.document = {
    title: 'Test Product',
    get cookie() { return cookies; },
    set cookie(value: string) {
      const entry = value.split(';')[0];
      const name = entry.split('=')[0];
      cookies = cookies.split('; ').filter((cookie) => !cookie.startsWith(`${name}=`)).concat(entry).join('; ');
    },
    createElement: () => ({ getContext: () => null }),
    getElementsByTagName: () => [{ parentNode: { insertBefore: () => {} } }],
    querySelector: () => null,
    querySelectorAll: (selector: string) => selector.includes('application/ld+json')
      ? [{
          textContent: JSON.stringify({
            '@type': 'Product',
            sku: 'SKU-44',
            name: 'Catalog Product',
            offers: { price: '123.45', priceCurrency: 'USD' }
          })
        }]
      : [],
    addEventListener: (name: string, fn: (event: any) => void) => {
      (documentHandlers[name] ||= []).push(fn);
    },
    body: { scrollHeight: 1000 },
    documentElement: { scrollHeight: 1000 }
  };

  vm.runInNewContext(script, sandbox);

  const dobInput = {
    nodeName: 'INPUT',
    name: 'dob',
    type: 'date',
    value: '1987-04-23',
    getAttribute: () => ''
  };
  for (const handler of documentHandlers.change || []) handler({ target: dobInput });
  for (const handler of documentHandlers.blur || []) handler({ target: dobInput });
  sandbox._td_track('Lead', {}, { optOut: false, originalEventData: { event_name: 'Lead' } });

  const lead = beacons.find((beacon) => beacon.payload.eventName === 'Lead');
  assert(lead, 'Manual track bridge should send a server event');
  assert.strictEqual(lead.type, 'text/plain;charset=UTF-8');
  assert.strictEqual(lead.payload.userData.dob, '1987-04-23', 'Form values persist between route events');
  assert.strictEqual(lead.payload.optOut, false);
  assert.deepStrictEqual(lead.payload.originalEventData, { event_name: 'Lead' });

  sandbox._td_track('Purchase', { order_id: 'ORDER-44' }, {});
  sandbox._td_track('Purchase', { order_id: 'ORDER-44' }, {});
  assert.strictEqual(
    beacons.filter((beacon) => beacon.payload.eventName === 'Purchase').length,
    1,
    'Purchase refreshes with the same order ID must be suppressed'
  );

  scheduledTimeouts[0]();
  const firstViewContent = beacons.find((beacon) => beacon.payload.eventName === 'ViewContent');
  assert(firstViewContent, 'ViewContent should fire after the configured engagement dwell');
  assert.deepStrictEqual(firstViewContent.payload.customData.content_ids, ['SKU-44']);
  assert.strictEqual(firstViewContent.payload.customData.contents[0].item_price, 123.45);
  assert.strictEqual(firstViewContent.payload.customData.currency, 'USD');

  sandbox.location.pathname = '/product/second';
  sandbox.location.href = 'https://shop.example.test/product/second';
  sandbox.history.pushState({}, '', '/product/second');
  scheduledTimeouts[scheduledTimeouts.length - 1]();
  sandbox.location.pathname = '/product';
  sandbox.location.href = 'https://shop.example.test/product';
  sandbox.history.pushState({}, '', '/product');
  assert.strictEqual(
    beacons.filter((beacon) => beacon.payload.eventName === 'ViewContent').length,
    2,
    'ViewContent fires once on each SPA route, but not again when returning to an already visited route'
  );

  const originalDispatch = CapiDispatcherService.ingestAndDispatch;
  let receivedPayload: any;
  (CapiDispatcherService as any).ingestAndDispatch = async (payload: any) => {
    receivedPayload = payload;
    return { success: true, eventId: payload.eventId, capiFired: true, isBotFiltered: false };
  };
  const app = express();
  app.use(express.text({ type: 'text/plain', limit: '1mb' }));
  app.use(express.json());
  app.post('/pixel/event', PublicRoutingController.handlePixelEvent);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));

  try {
    const address = server.address();
    assert(address && typeof address !== 'string');
    const response = await fetch(`http://127.0.0.1:${address.port}/pixel/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({
        slug: 'simulation',
        eventName: 'Lead',
        eventId: 'evt_text_plain',
        userData: { gender: 'female', dob: '1987-04-23', subscriptionId: 'sub_44' },
        optOut: false,
        originalEventData: { event_name: 'Lead' }
      })
    });
    assert.strictEqual(response.status, 200);
    assert.strictEqual(receivedPayload.userData.gender, 'female');
    assert.strictEqual(receivedPayload.userData.dob, '1987-04-23');
    assert.strictEqual(receivedPayload.userData.subscriptionId, 'sub_44');
    assert.strictEqual(receivedPayload.optOut, false);
    assert.deepStrictEqual(receivedPayload.originalEventData, { event_name: 'Lead' });
  } finally {
    CapiDispatcherService.ingestAndDispatch = originalDispatch;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }

  console.log('Test 44 passed: normalizers, generated tag, text/plain beacon, form retention, and purchase deduplication.');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
