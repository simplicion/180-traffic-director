import assert from 'assert';
import {
  PixelEventReceiptClaim,
  PixelEventReceiptService,
  PixelEventReceiptStatus,
  PixelEventReceiptStore
} from '../../src/services/pixel-event-receipt.service';

type ReceiptState = {
  status: string;
  updatedAt: Date;
  capiStatus: string | null;
};

class InMemoryReceiptStore implements PixelEventReceiptStore {
  private readonly rows = new Map<string, ReceiptState>();

  async create(linkId: string, eventId: string): Promise<void> {
    const key = `${linkId}:${eventId}`;
    if (this.rows.has(key)) throw { code: 'P2002' };
    this.rows.set(key, { status: 'processing', updatedAt: new Date(), capiStatus: null });
  }

  async find(linkId: string, eventId: string) {
    const row = this.rows.get(`${linkId}:${eventId}`);
    return row ? { status: row.status } : null;
  }

  async reclaim(linkId: string, eventId: string, staleBefore: Date, claimedAt: Date): Promise<boolean> {
    const row = this.rows.get(`${linkId}:${eventId}`);
    if (!row || (row.status !== 'failed' && !(row.status === 'processing' && row.updatedAt < staleBefore))) {
      return false;
    }
    row.status = 'processing';
    row.updatedAt = claimedAt;
    row.capiStatus = null;
    return true;
  }

  async update(
    linkId: string,
    eventId: string,
    status: PixelEventReceiptStatus,
    capiStatus: string
  ): Promise<void> {
    const row = this.rows.get(`${linkId}:${eventId}`);
    if (!row) throw new Error('receipt not found');
    row.status = status;
    row.capiStatus = capiStatus;
    row.updatedAt = new Date();
  }

  setStaleProcessing(linkId: string, eventId: string): void {
    const row = this.rows.get(`${linkId}:${eventId}`);
    if (!row) throw new Error('receipt not found');
    row.status = 'processing';
    row.updatedAt = new Date(0);
  }
}

async function main() {
  const store = new InMemoryReceiptStore();
  const claims = await Promise.all(
    Array.from({ length: 12 }, () => PixelEventReceiptService.claim('link-1', 'event-1', store))
  );
  const claimCounts = claims.reduce<Record<PixelEventReceiptClaim, number>>((counts, claim) => {
    counts[claim]++;
    return counts;
  }, { claimed: 0, duplicate: 0, in_progress: 0 });

  assert.strictEqual(claimCounts.claimed, 1, 'Only one concurrent request may claim a new receipt');
  assert.strictEqual(claimCounts.in_progress, 11, 'Concurrent requests must not dispatch while a claim is active');

  await PixelEventReceiptService.finish('link-1', 'event-1', 'succeeded', 'success', store);
  assert.strictEqual(
    await PixelEventReceiptService.claim('link-1', 'event-1', store),
    'duplicate',
    'Successful receipts must prevent later retries from dispatching again'
  );

  await PixelEventReceiptService.finish('link-1', 'event-1', 'failed', 'failed', store);
  assert.strictEqual(
    await PixelEventReceiptService.claim('link-1', 'event-1', store),
    'claimed',
    'Failed receipts must allow a single retry to claim dispatch'
  );

  const staleStore = new InMemoryReceiptStore();
  await PixelEventReceiptService.claim('link-2', 'event-2', staleStore);
  staleStore.setStaleProcessing('link-2', 'event-2');
  assert.strictEqual(
    await PixelEventReceiptService.claim('link-2', 'event-2', staleStore),
    'claimed',
    'Stale in-progress receipts must be reclaimable after a worker crash'
  );

  console.log('Test 46 passed: atomic receipt claims suppress concurrent duplicates and permit safe retries.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
