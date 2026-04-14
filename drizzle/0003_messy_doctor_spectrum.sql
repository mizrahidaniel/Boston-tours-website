CREATE TABLE `blockedScheduleDates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dateKey` varchar(10) NOT NULL,
	`reason` text,
	`blockedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `blockedScheduleDates_id` PRIMARY KEY(`id`),
	CONSTRAINT `blocked_schedule_dates_date_unique` UNIQUE(`dateKey`)
);
--> statement-breakpoint
ALTER TABLE `blockedScheduleDates` ADD CONSTRAINT `blockedScheduleDates_blockedByUserId_users_id_fk` FOREIGN KEY (`blockedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;