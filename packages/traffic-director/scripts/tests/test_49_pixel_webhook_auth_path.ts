import assert from 'assert';
import { protect } from '../../../../apps/backend/src/middleware/auth';

async function checkRequest(method: string, path: string, originalUrl: string) {
  let nextCalled = false;
  let statusCode: number | undefined;

  await protect(
    { method, path, originalUrl, headers: {}, query: {} },
    {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      }
    } as any,
    () => {
      nextCalled = true;
    }
  );

  return { nextCalled, statusCode };
}

async function main() {
  const actualWebhook = await checkRequest(
    'POST',
    '/pixel/180pay/webhook',
    '/api/v1/traffic-director/pixel/180pay/webhook'
  );
  assert.strictEqual(actualWebhook.nextCalled, true);

  const queryStringImpersonation = await checkRequest(
    'GET',
    '/links/link-1/pixel/health',
    '/api/v1/traffic-director/links/link-1/pixel/health?next=/pixel/180pay/webhook'
  );
  assert.strictEqual(queryStringImpersonation.nextCalled, false);
  assert.strictEqual(queryStringImpersonation.statusCode, 401);

  const wrongMethod = await checkRequest(
    'GET',
    '/pixel/180pay/webhook',
    '/api/v1/traffic-director/pixel/180pay/webhook'
  );
  assert.strictEqual(wrongMethod.nextCalled, false);
  assert.strictEqual(wrongMethod.statusCode, 401);

  console.log('Test 49 passed: only the exact POST webhook path bypasses bearer authentication.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
