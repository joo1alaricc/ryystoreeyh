ALTER TABLE `orders` ADD `btzpay_transaction_id` text;
--> statement-breakpoint
CREATE INDEX `orders_btzpay_transaction_idx` ON `orders` (`btzpay_transaction_id`);
