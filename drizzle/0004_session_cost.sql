ALTER TABLE `session_run` ADD `cost` real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `session_run` ADD `cost_unknown` integer DEFAULT false NOT NULL;