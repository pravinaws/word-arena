-- Word Rush Arena – Automatic Picture Crossword MySQL 8 Schema
USE word_rush_arena;

CREATE TABLE IF NOT EXISTS picture_clues (
  word VARCHAR(40) PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  icon VARCHAR(32) NOT NULL,
  clue_text VARCHAR(255) NOT NULL,
  color_accent VARCHAR(16) NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS crossword_puzzles (
  id VARCHAR(36) PRIMARY KEY,
  level_number INT NOT NULL UNIQUE,
  rows_count INT NOT NULL,
  cols_count INT NOT NULL,
  word_count INT NOT NULL,
  intersection_count INT NOT NULL,
  difficulty_label VARCHAR(64) NOT NULL,
  time_limit_sec INT NOT NULL DEFAULT 120,
  board_json LONGTEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_cw_level (level_number)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS crossword_submissions (
  id VARCHAR(36) PRIMARY KEY,
  puzzle_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  match_room_code VARCHAR(16) NULL,
  is_solved BOOLEAN NOT NULL DEFAULT FALSE,
  completion_ms INT NOT NULL DEFAULT 0,
  hints_used INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cws_puzzle FOREIGN KEY (puzzle_id) REFERENCES crossword_puzzles(id) ON DELETE CASCADE,
  CONSTRAINT fk_cws_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
