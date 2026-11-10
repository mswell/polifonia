CREATE TABLE `persona` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`stake` text NOT NULL,
	`values` text,
	`distrusts` text,
	`tone` text,
	`model_provider` text NOT NULL,
	`model_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `table` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`moderator_provider` text NOT NULL,
	`moderator_model` text NOT NULL,
	`synthesis_provider` text NOT NULL,
	`synthesis_model` text NOT NULL,
	`spending_limit` real DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `table_persona` (
	`table_id` text NOT NULL,
	`persona_id` text NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`table_id`, `persona_id`),
	FOREIGN KEY (`table_id`) REFERENCES `table`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`persona_id`) REFERENCES `persona`(`id`) ON UPDATE no action ON DELETE cascade
);
