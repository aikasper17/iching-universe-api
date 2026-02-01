-- AlterTable
ALTER TABLE `users` ADD COLUMN `daily_ad_view_count` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `daily_ad_view_reset_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `total_ad_views` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `ad_views` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `ad_provider` VARCHAR(50) NOT NULL DEFAULT 'ADMOB',
    `ad_unit_id` VARCHAR(200) NULL,
    `reward_type` ENUM('DIVINATION_UNLOCK', 'CREDITS') NOT NULL,
    `reward_granted` BOOLEAN NOT NULL DEFAULT false,
    `client_token` VARCHAR(500) NULL,
    `server_verified` BOOLEAN NOT NULL DEFAULT false,
    `verified_at` DATETIME(3) NULL,
    `platform` VARCHAR(50) NULL,
    `user_agent` VARCHAR(500) NULL,
    `ip_address` VARCHAR(50) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ad_views_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `ad_views_user_id_reward_granted_idx`(`user_id`, `reward_granted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ad_configs` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(100) NOT NULL,
    `daily_free_divinations` INTEGER NOT NULL DEFAULT 1,
    `daily_ad_limit` INTEGER NOT NULL DEFAULT 5,
    `ad_reward_divinations` INTEGER NOT NULL DEFAULT 1,
    `admob_app_id` VARCHAR(200) NULL,
    `admob_rewarded_ad_unit_id` VARCHAR(200) NULL,
    `ad_system_enabled` BOOLEAN NOT NULL DEFAULT true,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ad_configs_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ad_views` ADD CONSTRAINT `ad_views_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
