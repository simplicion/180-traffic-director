ALTER TABLE "FormSubmission"
  ADD COLUMN "paymentStatus" TEXT NOT NULL DEFAULT 'not_started',
  ADD COLUMN "paymentOrderId" TEXT,
  ADD COLUMN "paymentProvider" TEXT,
  ADD COLUMN "paymentEventId" TEXT,
  ADD COLUMN "paymentAmount" DECIMAL(12,2),
  ADD COLUMN "paymentCurrency" TEXT,
  ADD COLUMN "paidAt" TIMESTAMP(3);

CREATE INDEX "FormSubmission_formId_paymentOrderId_idx"
  ON "FormSubmission"("formId", "paymentOrderId");
CREATE INDEX "FormSubmission_paymentStatus_idx"
  ON "FormSubmission"("paymentStatus");
