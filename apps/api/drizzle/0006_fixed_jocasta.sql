-- Existing rows need SOME category before NOT NULL can hold, so add it with a temporary
-- default, then drop the default: new items must always say their category.
ALTER TABLE "items" ADD COLUMN "category" text DEFAULT 'Other' NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ALTER COLUMN "category" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_category_not_blank" CHECK (LENGTH(TRIM("items"."category")) > 0);
