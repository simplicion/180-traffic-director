CREATE TABLE "TrafficPixelEventReceipt" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'processing',
    "capiStatus" TEXT,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TrafficPixelEventReceipt_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TrafficPixelEventReceipt_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "TrafficLink"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TrafficPixelEventReceipt_linkId_eventId_key"
    ON "TrafficPixelEventReceipt"("linkId", "eventId");
CREATE INDEX "TrafficPixelEventReceipt_status_updatedAt_idx"
    ON "TrafficPixelEventReceipt"("status", "updatedAt");
