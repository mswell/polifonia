CREATE TABLE `enabled_model` (
	`provider_id` text NOT NULL,
	`model_id` text NOT NULL,
	`name` text,
	`local` integer,
	`input_price` real,
	`output_price` real,
	`context_window` integer,
	`max_tokens` integer,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`provider_id`, `model_id`)
);
--> statement-breakpoint
CREATE TABLE `provider` (
	`id` text PRIMARY KEY NOT NULL,
	`credential` text,
	`base_url` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `setting` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
