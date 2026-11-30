ALTER TABLE "transaction" ADD COLUMN "payer_sr_codes" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
CREATE INDEX "transaction_payers_idx" ON "transaction" USING gin ("payer_sr_codes");