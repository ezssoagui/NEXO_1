ALTER TABLE "questions" ADD COLUMN "curation_level" text DEFAULT 'revisada' NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "import_issues" jsonb;