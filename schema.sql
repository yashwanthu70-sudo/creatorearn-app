CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(100) NULL,
    profile_username VARCHAR(50) NULL,
    pronouns VARCHAR(50) NULL,
    bio TEXT NULL,
    gender VARCHAR(30) NULL,
    profile_photo MEDIUMTEXT NULL,
    profile_links TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS videos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    caption VARCHAR(2200) NULL,
    file_size BIGINT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    hidden_from_grid TINYINT(1) NOT NULL DEFAULT 0,
    hide_likes TINYINT(1) NOT NULL DEFAULT 0,
    comments_off TINYINT(1) NOT NULL DEFAULT 0,
    filter_css VARCHAR(80) NOT NULL DEFAULT 'none',
    playback_speed FLOAT NOT NULL DEFAULT 1,
    INDEX (user_id)
);