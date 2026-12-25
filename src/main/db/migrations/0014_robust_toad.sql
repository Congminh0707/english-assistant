CREATE TABLE `cloze_ai_words` (
	`profile_id` text NOT NULL,
	`content_id` text NOT NULL,
	`sense_vi` text,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_attempt_at` integer,
	PRIMARY KEY(`profile_id`, `content_id`),
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `cloze_sentences` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`content_id` text NOT NULL,
	`en` text NOT NULL,
	`vi` text NOT NULL,
	`model` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cloze_sentences_profile_content_en` ON `cloze_sentences` (`profile_id`,`content_id`,`en`);