ALTER TABLE "TrafficPixelConfig"
    ADD COLUMN IF NOT EXISTS "capiDestinations" JSONB,
    ADD COLUMN IF NOT EXISTS "masterCapiEventNames" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
