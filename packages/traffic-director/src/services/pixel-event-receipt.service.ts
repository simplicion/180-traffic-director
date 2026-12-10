import { prisma } from '@workspace/db';

export type PixelEventReceiptClaim = 'claimed' | 'duplicate' | 'in_progress';
export type PixelEventReceiptStatus = 'succeeded' | 'failed';

export interface PixelEventReceiptStore {
  create(linkId: string, eventId: string): Promise<void>;
  find(linkId: string, eventId: string): Promise<{ status: string } | null>;
  reclaim(linkId: string, eventId: string, staleBefore: Date, claimedAt: Date): Promise<boolean>;
  update(linkId: string, eventId: string, status: PixelEventReceiptStatus, capiStatus: string): Promise<void>;
}

const prismaReceiptStore: PixelEventReceiptStore = {
  create: async (linkId, eventId) => {
    await prisma.trafficPixelEventReceipt.create({
      data: { linkId, eventId, status: 'processing' }
    });
  },
  find: async (linkId, eventId) => prisma.trafficPixelEventReceipt.findUnique({
    where: { linkId_eventId: { linkId, eventId } },
    select: { status: true }
  }),
  reclaim: async (linkId, eventId, staleBefore, claimedAt) => {
    const result = await prisma.trafficPixelEventReceipt.updateMany({
      where: {
        linkId,
        eventId,
        OR: [
          { status: 'failed' },
          { status: 'processing', updatedAt: { lt: staleBefore } }
        ]
      },
      data: { status: 'processing', capiStatus: null, claimedAt }
    });
    return result.count === 1;
  },
  update: async (linkId, eventId, status, capiStatus) => {
    await prisma.trafficPixelEventReceipt.update({
      where: { linkId_eventId: { linkId, eventId } },
      data: { status, capiStatus }
    });
  }
};

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 'P2002';
}

export class PixelEventReceiptService {
  private static readonly STALE_CLAIM_MS = 60_000;

  static async claim(
    linkId: string,
    eventId: string,
    store: PixelEventReceiptStore = prismaReceiptStore
  ): Promise<PixelEventReceiptClaim> {
    try {
      await store.create(linkId, eventId);
      return 'claimed';
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
    }

    const existing = await store.find(linkId, eventId);
    if (!existing) {
      throw new Error('Pixel event receipt disappeared after a unique-key conflict');
    }
    if (existing.status === 'succeeded') return 'duplicate';

    const now = new Date();
    const staleBefore = new Date(now.getTime() - this.STALE_CLAIM_MS);
    const reclaimed = await store.reclaim(linkId, eventId, staleBefore, now);
    return reclaimed ? 'claimed' : 'in_progress';
  }

  static async finish(
    linkId: string,
    eventId: string,
    status: PixelEventReceiptStatus,
    capiStatus: string,
    store: PixelEventReceiptStore = prismaReceiptStore
  ): Promise<void> {
    await store.update(linkId, eventId, status, capiStatus);
  }
}
