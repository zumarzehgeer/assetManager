CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT true NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`current_value_paise` integer,
	`purchase_cost_paise` integer,
	`acquired_on` text,
	`is_active` integer NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `cash_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT true NOT NULL,
	`date` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT true NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`is_essential` integer NOT NULL,
	`monthly_budget_paise` integer,
	`icon` text NOT NULL,
	`colour` text NOT NULL,
	`sort_order` integer NOT NULL,
	`archived` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT true NOT NULL,
	`kind` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`date` text NOT NULL,
	`status` text NOT NULL,
	`category_id` text,
	`asset_id` text,
	`liability_id` text,
	`recurring_rule_id` text,
	`note` text
);
--> statement-breakpoint
CREATE INDEX `entries_user_date` ON `entries` (`user_id`,`date`);--> statement-breakpoint
CREATE INDEX `entries_user_asset_date` ON `entries` (`user_id`,`asset_id`,`date`);--> statement-breakpoint
CREATE INDEX `entries_date` ON `entries` (`date`);--> statement-breakpoint
CREATE TABLE `liabilities` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT true NOT NULL,
	`name` text NOT NULL,
	`monthly_payment_paise` integer NOT NULL,
	`balance_paise` integer NOT NULL,
	`balance_as_of` text NOT NULL,
	`ends_on` text,
	`is_active` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recurring_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT true NOT NULL,
	`kind` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`category_id` text,
	`asset_id` text,
	`liability_id` text,
	`note` text,
	`frequency` text NOT NULL,
	`day_of_month` integer NOT NULL,
	`start_date` text NOT NULL,
	`is_reliable` integer NOT NULL,
	`is_active` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
