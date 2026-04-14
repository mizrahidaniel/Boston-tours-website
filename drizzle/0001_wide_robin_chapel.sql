CREATE TABLE `bookingCancellations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookingId` int NOT NULL,
	`requestedByUserId` int,
	`requestReason` text,
	`eligibleForRefund` int NOT NULL DEFAULT 0,
	`refundStatus` enum('not_applicable','pending','succeeded','failed') NOT NULL DEFAULT 'not_applicable',
	`refundAmountCents` int NOT NULL DEFAULT 0,
	`stripeRefundId` varchar(255),
	`adminNotes` text,
	`requestedAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bookingCancellations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`publicReference` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`tourId` int NOT NULL,
	`sessionId` int NOT NULL,
	`attendeeCount` int NOT NULL,
	`totalPriceCents` int NOT NULL,
	`currency` varchar(8) NOT NULL DEFAULT 'USD',
	`status` enum('pending_payment','confirmed','cancellation_requested','canceled_refunded','canceled_no_refund') NOT NULL DEFAULT 'pending_payment',
	`customerName` text,
	`customerEmail` varchar(320),
	`attendeeNotes` text,
	`stripeCheckoutSessionId` varchar(255),
	`stripePaymentIntentId` varchar(255),
	`paidAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bookings_id` PRIMARY KEY(`id`),
	CONSTRAINT `bookings_publicReference_unique` UNIQUE(`publicReference`)
);
--> statement-breakpoint
CREATE TABLE `notificationLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookingId` int,
	`userId` int,
	`channel` enum('email_customer','owner_alert') NOT NULL,
	`eventType` varchar(64) NOT NULL,
	`recipient` varchar(320),
	`status` enum('pending','sent','failed','skipped') NOT NULL DEFAULT 'pending',
	`providerMessageId` varchar(255),
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`sentAt` timestamp,
	CONSTRAINT `notificationLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tourSessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tourId` int NOT NULL,
	`startsAtUtcMs` bigint NOT NULL,
	`endsAtUtcMs` bigint NOT NULL,
	`meetingPointOverride` text,
	`maxAttendees` int NOT NULL,
	`bookedAttendees` int NOT NULL DEFAULT 0,
	`priceOverrideCents` int,
	`status` enum('scheduled','sold_out','canceled','completed') NOT NULL DEFAULT 'scheduled',
	`cancelReason` text,
	`createdByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tourSessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tours` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(191) NOT NULL,
	`name` varchar(191) NOT NULL,
	`shortDescription` text NOT NULL,
	`fullDescription` text NOT NULL,
	`heroImageUrl` varchar(500) NOT NULL,
	`galleryJson` text NOT NULL,
	`highlightsJson` text NOT NULL,
	`itineraryJson` text NOT NULL,
	`durationMinutes` int NOT NULL,
	`basePriceCents` int NOT NULL,
	`currency` varchar(8) NOT NULL DEFAULT 'USD',
	`language` varchar(32) NOT NULL DEFAULT 'es',
	`meetingPoint` text NOT NULL,
	`endingPoint` text NOT NULL,
	`bookingCutoffHours` int NOT NULL DEFAULT 3,
	`freeCancellationHours` int NOT NULL DEFAULT 24,
	`sourceUrl` varchar(500) NOT NULL,
	`ratingText` varchar(32),
	`reviewCount` int NOT NULL DEFAULT 0,
	`sortOrder` int NOT NULL DEFAULT 0,
	`isPublished` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tours_id` PRIMARY KEY(`id`),
	CONSTRAINT `tours_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `stripeCustomerId` varchar(255);--> statement-breakpoint
ALTER TABLE `bookingCancellations` ADD CONSTRAINT `bookingCancellations_bookingId_bookings_id_fk` FOREIGN KEY (`bookingId`) REFERENCES `bookings`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookingCancellations` ADD CONSTRAINT `bookingCancellations_requestedByUserId_users_id_fk` FOREIGN KEY (`requestedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_tourId_tours_id_fk` FOREIGN KEY (`tourId`) REFERENCES `tours`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_sessionId_tourSessions_id_fk` FOREIGN KEY (`sessionId`) REFERENCES `tourSessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notificationLogs` ADD CONSTRAINT `notificationLogs_bookingId_bookings_id_fk` FOREIGN KEY (`bookingId`) REFERENCES `bookings`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notificationLogs` ADD CONSTRAINT `notificationLogs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tourSessions` ADD CONSTRAINT `tourSessions_tourId_tours_id_fk` FOREIGN KEY (`tourId`) REFERENCES `tours`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tourSessions` ADD CONSTRAINT `tourSessions_createdByUserId_users_id_fk` FOREIGN KEY (`createdByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;