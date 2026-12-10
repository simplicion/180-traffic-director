import assert from 'assert';
import { MetaDatasetQualityService } from '../../src/services/meta-dataset-quality.service';
import { CapiTokenHealthService } from '../../src/services/capi-token-health.service';
import { PixelManagerService } from '../../src/services/pixel.service';

async function main() {
  const originalFetch = globalThis.fetch;
  const originalQualityVersion = process.env.META_DATASET_QUALITY_API_VERSION;
  const originalDebugVersion = process.env.META_TOKEN_DEBUG_API_VERSION;
  const originalAppVersion = process.env.META_API_VERSION;
  const originalAppId = process.env.META_APP_ID;
  const originalAppSecret = process.env.META_APP_SECRET;
  const originalEncryptionKey = process.env.TRAFFIC_DIRECTOR_SECRET_KEY;

  process.env.META_DATASET_QUALITY_API_VERSION = 'v27.0';
  process.env.META_TOKEN_DEBUG_API_VERSION = 'v27.0';
  process.env.META_APP_ID = 'test-app-id';
  process.env.META_APP_SECRET = 'test-app-secret';
  process.env.TRAFFIC_DIRECTOR_SECRET_KEY = 'test-secret-for-pixel-token-encryption';

  try {
    let datasetRequestUrl = '';
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      datasetRequestUrl = String(input);
      return new Response(JSON.stringify({
        web: [
          {
            event_name: 'Purchase',
            event_match_quality: { composite_score: 7.4 },
            event_coverage: { percentage: 81.2 },
            dedupe_key_feedback: [{
              dedupe_key: 'event_id',
              overall_browser_coverage_from_dedupe_key: { percentage: 74.5 }
            }],
            data_freshness: { upload_frequency: 'real_time' }
          }
        ]
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;

    const quality = await MetaDatasetQualityService.getDatasetQuality('123456789012345', 'dataset-token');
    const requestUrl = new URL(datasetRequestUrl);
    assert.strictEqual(quality.status, 'available');
    assert.strictEqual(quality.events[0].eventMatchQualityScore, 7.4);
    assert.strictEqual(quality.events[0].eventCoveragePct, 81.2);
    assert.strictEqual(quality.events[0].eventIdDedupCoveragePct, 74.5);
    assert.strictEqual(quality.events[0].dataFreshness, 'real_time');
    assert.strictEqual(requestUrl.pathname, '/v27.0/dataset_quality');
    assert.strictEqual(requestUrl.searchParams.get('dataset_id'), '123456789012345');
    assert(requestUrl.searchParams.get('fields')?.includes('dedupe_key_feedback'));

    globalThis.fetch = (async () => new Response(JSON.stringify({
      error: { code: 200, message: 'Permission denied' }
    }), { status: 403, headers: { 'content-type': 'application/json' } })) as typeof fetch;
    const denied = await MetaDatasetQualityService.getDatasetQuality('123456789012345', 'dataset-token');
    assert.strictEqual(denied.status, 'unavailable');
    assert.strictEqual(denied.errorCode, 200);
    assert(denied.error?.includes('permissions'));

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const debugUrl = new URL(String(input));
      assert.strictEqual(debugUrl.pathname, '/v27.0/debug_token');
      assert.strictEqual(debugUrl.searchParams.get('input_token'), 'pixel-capi-token');
      assert.strictEqual(debugUrl.searchParams.get('access_token'), 'test-app-id|test-app-secret');
      return new Response(JSON.stringify({
        data: { is_valid: true, expires_at: 0, data_access_expires_at: 0, app_id: 'test-app-id', scopes: [] }
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;

    const tokenHealth = await CapiTokenHealthService.checkPixelConfig({
      id: 'config-1',
      linkId: 'link-1',
      userId: 'user-1',
      masterPixelId: '123456789012345',
      capiTokenEnc: PixelManagerService.encryptToken('pixel-capi-token')
    });
    assert.strictEqual(tokenHealth.status, 'valid');
    assert.strictEqual(tokenHealth.isValid, true);

    delete process.env.META_APP_ID;
    delete process.env.META_APP_SECRET;
    let debugRequestMade = false;
    globalThis.fetch = (async () => {
      debugRequestMade = true;
      throw new Error('debug_token must not be called without app credentials');
    }) as typeof fetch;
    const unverifiedHealth = await CapiTokenHealthService.checkPixelConfig({
      id: 'config-2',
      linkId: 'link-2',
      userId: 'user-2',
      masterPixelId: '123456789012345',
      capiTokenEnc: PixelManagerService.encryptToken('pixel-capi-token')
    });
    assert.strictEqual(unverifiedHealth.unverified, true);
    assert.strictEqual(debugRequestMade, false);

    process.env.META_APP_ID = 'configured-app-id';
    process.env.META_APP_SECRET = 'test-app-secret';
    globalThis.fetch = (async () => new Response(JSON.stringify({
      data: { is_valid: true, expires_at: 0, data_access_expires_at: 0, app_id: 'different-app-id', scopes: [] }
    }), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch;
    const mismatchedAppHealth = await CapiTokenHealthService.checkPixelConfig({
      id: 'config-3',
      linkId: 'link-3',
      userId: 'user-3',
      masterPixelId: '123456789012345',
      capiTokenEnc: PixelManagerService.encryptToken('pixel-capi-token')
    });
    assert.strictEqual(mismatchedAppHealth.unverified, true);

    console.log('Test 45 passed: Meta Dataset Quality metrics and app-authenticated debug_token.');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalQualityVersion === undefined) delete process.env.META_DATASET_QUALITY_API_VERSION;
    else process.env.META_DATASET_QUALITY_API_VERSION = originalQualityVersion;
    if (originalDebugVersion === undefined) delete process.env.META_TOKEN_DEBUG_API_VERSION;
    else process.env.META_TOKEN_DEBUG_API_VERSION = originalDebugVersion;
    if (originalAppVersion === undefined) delete process.env.META_API_VERSION;
    else process.env.META_API_VERSION = originalAppVersion;
    if (originalAppId === undefined) delete process.env.META_APP_ID;
    else process.env.META_APP_ID = originalAppId;
    if (originalAppSecret === undefined) delete process.env.META_APP_SECRET;
    else process.env.META_APP_SECRET = originalAppSecret;
    if (originalEncryptionKey === undefined) delete process.env.TRAFFIC_DIRECTOR_SECRET_KEY;
    else process.env.TRAFFIC_DIRECTOR_SECRET_KEY = originalEncryptionKey;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
