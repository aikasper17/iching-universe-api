-- CreateTable
CREATE TABLE `divination_methods` (
    `id` VARCHAR(191) NOT NULL,
    `name_zh` VARCHAR(50) NOT NULL,
    `name_quark` VARCHAR(50) NULL,
    `description` TEXT NOT NULL,
    `algorithm` VARCHAR(50) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `divinations` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `method_id` VARCHAR(191) NOT NULL,
    `question` TEXT NULL,
    `hexagram_id` INTEGER NOT NULL,
    `changing_lines` JSON NOT NULL,
    `parameters` JSON NOT NULL,
    `unlocked_by` ENUM('FREE', 'AD', 'SUBSCRIPTION') NOT NULL,
    `is_public` BOOLEAN NOT NULL DEFAULT false,
    `views_count` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `divinations_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `divinations` ADD CONSTRAINT `divinations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `divinations` ADD CONSTRAINT `divinations_method_id_fkey` FOREIGN KEY (`method_id`) REFERENCES `divination_methods`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
