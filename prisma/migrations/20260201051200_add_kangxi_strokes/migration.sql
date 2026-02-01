-- CreateTable
CREATE TABLE `kangxi_strokes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `character` VARCHAR(1) NOT NULL,
    `code_point` VARCHAR(10) NOT NULL,
    `strokes` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `kangxi_strokes_character_key`(`character`),
    INDEX `kangxi_strokes_character_idx`(`character`),
    INDEX `kangxi_strokes_strokes_idx`(`strokes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
