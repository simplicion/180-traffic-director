import assert from 'assert';
import { createCapiRequestBody } from '../../src/services/capi.service';

const event = { event_name: 'Purchase', event_id: 'evt_test_isolation' };
const productionRequest = createCapiRequestBody(event);
const diagnosticRequest = createCapiRequestBody(event, 'TEST_CODE_ONLY_FOR_THIS_EVENT');

assert.strictEqual('test_event_code' in productionRequest, false);
assert.strictEqual(diagnosticRequest.test_event_code, 'TEST_CODE_ONLY_FOR_THIS_EVENT');
assert.deepStrictEqual(productionRequest.data, [event]);
assert.deepStrictEqual(diagnosticRequest.data, [event]);

console.log('Test 47 passed: test_event_code is attached only to explicit diagnostic requests.');
