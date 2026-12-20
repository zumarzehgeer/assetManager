-- A sync push may bring a child before its parent, so links are checked at commit (F23).
ALTER TABLE "entries" ALTER CONSTRAINT "entries_category" DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE "entries" ALTER CONSTRAINT "entries_asset" DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE "entries" ALTER CONSTRAINT "entries_liability" DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE "entries" ALTER CONSTRAINT "entries_recurring_rule" DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE "recurring_rules" ALTER CONSTRAINT "recurring_rules_category" DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE "recurring_rules" ALTER CONSTRAINT "recurring_rules_asset" DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE "recurring_rules" ALTER CONSTRAINT "recurring_rules_liability" DEFERRABLE INITIALLY DEFERRED;
