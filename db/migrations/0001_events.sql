CREATE TABLE "event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"held_on" date NOT NULL,
	"ends_on" date,
	"description" text,
	"academic_year" integer GENERATED ALWAYS AS ((CASE WHEN EXTRACT(MONTH FROM held_on) >= 8 THEN EXTRACT(YEAR FROM held_on)::int ELSE EXTRACT(YEAR FROM held_on)::int - 1 END)) STORED NOT NULL,
	"term" text GENERATED ALWAYS AS ((CASE WHEN EXTRACT(MONTH FROM held_on) >= 8 THEN 'first' WHEN EXTRACT(MONTH FROM held_on) <= 5 THEN 'second' ELSE 'summer' END)) STORED NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_dates_ordered" CHECK ("event"."ends_on" IS NULL OR "event"."ends_on" >= "event"."held_on")
);
--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "event_id" uuid;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_period_idx" ON "event" USING btree ("academic_year","term","held_on");--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transaction_event_idx" ON "transaction" USING btree ("event_id");