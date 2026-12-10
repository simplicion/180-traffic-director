import assert from 'assert';
import { buildCapiReceiptEventId, selectCapiDestinations } from '../../src/services/capi.service';

const targets = [
  {
    pixelId: '22222222222222',
    tokenEnc: 'encrypted-secondary-token',
    eventNames: ['Purchase'],
    enabled: true
  },
  {
    pixelId: '33333333333333',
    tokenEnc: 'encrypted-disabled-token',
    eventNames: ['*'],
    enabled: false
  },
  {
    pixelId: '44444444444444',
    tokenEnc: '',
    eventNames: ['*'],
    enabled: true
  }
];

const leadDestinations = selectCapiDestinations(
  '11111111111111',
  'encrypted-primary-token',
  ['Lead'],
  targets,
  'Lead'
);
assert.deepStrictEqual(leadDestinations.map((destination) => destination.pixelId), ['11111111111111']);

const purchaseDestinations = selectCapiDestinations(
  '11111111111111',
  'encrypted-primary-token',
  ['Lead'],
  targets,
  'Purchase'
);
assert.deepStrictEqual(purchaseDestinations.map((destination) => destination.pixelId), ['22222222222222']);

assert.strictEqual(
  selectCapiDestinations('11111111111111', 'encrypted-primary-token', ['Lead'], targets, 'ViewContent').length,
  0
);
assert.strictEqual(
  buildCapiReceiptEventId('11111111111111', 'evt_shared'),
  buildCapiReceiptEventId('11111111111111', 'evt_shared')
);
assert.notStrictEqual(
  buildCapiReceiptEventId('11111111111111', 'evt_shared'),
  buildCapiReceiptEventId('22222222222222', 'evt_shared')
);

console.log('Test 50 passed: CAPI destination routing filters by event and keeps receipt claims dataset-scoped.');
