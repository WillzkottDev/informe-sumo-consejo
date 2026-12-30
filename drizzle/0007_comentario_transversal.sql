CREATE TABLE IF NOT EXISTS `organization_general_comments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`month_start` text NOT NULL,
	`organization` text NOT NULL,
	`observation` text NOT NULL,
	`approval_status` text DEFAULT 'pending' NOT NULL,
	`approved_at` text,
	`approved_by_member_id` integer,
	`reporter_member_id` integer NOT NULL,
	`reporter_name` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` text NOT NULL,
	FOREIGN KEY (`approved_by_member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reporter_member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `idx_general_org_month` ON `organization_general_comments` (`organization`,`month_start`);