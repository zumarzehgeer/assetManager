CREATE SEQUENCE "public"."server_version" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "assets" (
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigint DEFAULT nextval('server_version') NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"current_value_paise" bigint,
	"purchase_cost_paise" bigint,
	"acquired_on" date,
	"is_active" boolean NOT NULL,
	"note" text,
	CONSTRAINT "assets_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "assets_type" CHECK ("assets"."type" in ('fixed_deposit', 'property', 'freelance', 'business', 'shares', 'equipment', 'other')),
	CONSTRAINT "assets_amounts" CHECK ("assets"."current_value_paise" >= 0 and "assets"."purchase_cost_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE "cash_snapshots" (
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigint DEFAULT nextval('server_version') NOT NULL,
	"date" date NOT NULL,
	"amount_paise" bigint NOT NULL,
	"note" text,
	CONSTRAINT "cash_snapshots_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "cash_snapshots_amount" CHECK ("cash_snapshots"."amount_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigint DEFAULT nextval('server_version') NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"is_essential" boolean NOT NULL,
	"monthly_budget_paise" bigint,
	"icon" text NOT NULL,
	"colour" text NOT NULL,
	"sort_order" integer NOT NULL,
	"archived" boolean NOT NULL,
	CONSTRAINT "categories_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "categories_kind" CHECK ("categories"."kind" in ('expense', 'income')),
	CONSTRAINT "categories_budget" CHECK ("categories"."monthly_budget_paise" >= 0),
	CONSTRAINT "categories_asset_purchases" CHECK ("categories"."id" <> '00000000-0000-4000-8000-000000000013' or (not "categories"."is_essential" and "categories"."deleted_at" is null))
);
--> statement-breakpoint
CREATE TABLE "email_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"purpose" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "email_codes_purpose" CHECK ("email_codes"."purpose" in ('verify', 'reset'))
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigint DEFAULT nextval('server_version') NOT NULL,
	"kind" text NOT NULL,
	"amount_paise" bigint NOT NULL,
	"date" date NOT NULL,
	"status" text NOT NULL,
	"category_id" uuid,
	"asset_id" uuid,
	"liability_id" uuid,
	"recurring_rule_id" uuid,
	"note" text,
	CONSTRAINT "entries_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "entries_amount" CHECK ("entries"."amount_paise" > 0),
	CONSTRAINT "entries_links" CHECK (num_nonnulls(category_id, asset_id, liability_id) = 1 and (
  (kind = 'expense' and category_id is not null) or
  (kind = 'asset_cost' and asset_id is not null) or
  (kind = 'liability_payment' and liability_id is not null) or
  (kind = 'income' and liability_id is null)
)),
	CONSTRAINT "entries_status" CHECK ("entries"."status" in ('pending', 'confirmed', 'skipped'))
);
--> statement-breakpoint
CREATE TABLE "liabilities" (
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigint DEFAULT nextval('server_version') NOT NULL,
	"name" text NOT NULL,
	"monthly_payment_paise" bigint NOT NULL,
	"balance_paise" bigint NOT NULL,
	"balance_as_of" date NOT NULL,
	"ends_on" date,
	"is_active" boolean NOT NULL,
	CONSTRAINT "liabilities_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "liabilities_amounts" CHECK ("liabilities"."monthly_payment_paise" > 0 and "liabilities"."balance_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE "recurring_rules" (
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigint DEFAULT nextval('server_version') NOT NULL,
	"kind" text NOT NULL,
	"amount_paise" bigint NOT NULL,
	"category_id" uuid,
	"asset_id" uuid,
	"liability_id" uuid,
	"note" text,
	"frequency" text NOT NULL,
	"day_of_month" integer NOT NULL,
	"start_date" date NOT NULL,
	"is_reliable" boolean NOT NULL,
	"is_active" boolean NOT NULL,
	CONSTRAINT "recurring_rules_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "recurring_rules_amount" CHECK ("recurring_rules"."amount_paise" > 0),
	CONSTRAINT "recurring_rules_links" CHECK (num_nonnulls(category_id, asset_id, liability_id) = 1 and (
  (kind = 'expense' and category_id is not null) or
  (kind = 'asset_cost' and asset_id is not null) or
  (kind = 'liability_payment' and liability_id is not null) or
  (kind = 'income' and liability_id is null)
)),
	CONSTRAINT "recurring_rules_frequency" CHECK ("recurring_rules"."frequency" = 'monthly'),
	CONSTRAINT "recurring_rules_day" CHECK ("recurring_rules"."day_of_month" between 0 and 28)
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"device_name" text,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"replaced_by" uuid,
	"rotated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"email_verified_at" timestamp with time zone,
	"password_hash" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_lowercase" CHECK ("users"."email" = lower("users"."email"))
);
--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_snapshots" ADD CONSTRAINT "cash_snapshots_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_codes" ADD CONSTRAINT "email_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_category" FOREIGN KEY ("user_id","category_id") REFERENCES "public"."categories"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_asset" FOREIGN KEY ("user_id","asset_id") REFERENCES "public"."assets"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_liability" FOREIGN KEY ("user_id","liability_id") REFERENCES "public"."liabilities"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_recurring_rule" FOREIGN KEY ("user_id","recurring_rule_id") REFERENCES "public"."recurring_rules"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liabilities" ADD CONSTRAINT "liabilities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_category" FOREIGN KEY ("user_id","category_id") REFERENCES "public"."categories"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_asset" FOREIGN KEY ("user_id","asset_id") REFERENCES "public"."assets"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_liability" FOREIGN KEY ("user_id","liability_id") REFERENCES "public"."liabilities"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assets_version" ON "assets" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "cash_snapshots_version" ON "cash_snapshots" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "categories_version" ON "categories" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "email_codes_user" ON "email_codes" USING btree ("user_id","purpose");--> statement-breakpoint
CREATE INDEX "entries_version" ON "entries" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "entries_user_date" ON "entries" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "entries_user_asset_date" ON "entries" USING btree ("user_id","asset_id","date");--> statement-breakpoint
CREATE INDEX "liabilities_version" ON "liabilities" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "recurring_rules_version" ON "recurring_rules" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_hash" ON "refresh_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email" ON "users" USING btree ("email");