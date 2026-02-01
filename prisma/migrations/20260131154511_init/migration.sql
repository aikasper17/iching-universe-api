-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `display_name` VARCHAR(100) NULL,
    `avatar_url` VARCHAR(500) NULL,
    `role` ENUM('USER', 'TEACHER', 'ADMIN') NOT NULL DEFAULT 'USER',
    `subscription_tier` ENUM('FREE', 'TIER1', 'TIER2') NOT NULL DEFAULT 'FREE',
    `subscription_expires_at` DATETIME(3) NULL,
    `divination_count` INTEGER NOT NULL DEFAULT 0,
    `divination_reset_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `credits_balance` INTEGER NOT NULL DEFAULT 0,
    `total_credits_purchased` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `hexagrams` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `number` INTEGER NOT NULL,
    `name_zh` VARCHAR(50) NOT NULL,
    `name_en` VARCHAR(100) NOT NULL,
    `symbol` VARCHAR(20) NOT NULL,
    `trigram_upper` VARCHAR(20) NOT NULL,
    `trigram_lower` VARCHAR(20) NOT NULL,
    `element` VARCHAR(50) NULL,
    `attributes` JSON NULL,

    UNIQUE INDEX `hexagrams_number_key`(`number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `hexagram_texts` (
    `id` VARCHAR(191) NOT NULL,
    `hexagram_id` INTEGER NOT NULL,
    `version` ENUM('TRADITIONAL', 'QUARK') NOT NULL,
    `judgment` TEXT NOT NULL,
    `image` TEXT NOT NULL,
    `commentary` TEXT NOT NULL,
    `lines` JSON NOT NULL,

    UNIQUE INDEX `hexagram_texts_hexagram_id_version_key`(`hexagram_id`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `hexagram_yaos` (
    `id` VARCHAR(191) NOT NULL,
    `hexagram_id` INTEGER NOT NULL,
    `line_number` INTEGER NOT NULL,
    `version` ENUM('TRADITIONAL', 'QUARK') NOT NULL,
    `text` TEXT NOT NULL,
    `commentary` TEXT NOT NULL,

    UNIQUE INDEX `hexagram_yaos_hexagram_id_line_number_version_key`(`hexagram_id`, `line_number`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_configs` (
    `key` VARCHAR(100) NOT NULL,
    `value` TEXT NOT NULL,
    `description` TEXT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
