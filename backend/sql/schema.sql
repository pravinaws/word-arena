-- Word Rush Arena – MySQL 8 Complete Schema (17 Tables)
CREATE DATABASE IF NOT EXISTS word_rush_arena
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE word_rush_arena;

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  username VARCHAR(40) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('player', 'moderator', 'admin') NOT NULL DEFAULT 'player',
  status ENUM('active', 'suspended', 'deleted') NOT NULL DEFAULT 'active',
  referral_code VARCHAR(16) NOT NULL UNIQUE,
  referred_by_user_id VARCHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  CONSTRAINT fk_users_referred_by FOREIGN KEY (referred_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_users_status (status)
) ENGINE=InnoDB;

-- 2. player_profiles
CREATE TABLE IF NOT EXISTS player_profiles (
  user_id VARCHAR(36) PRIMARY KEY,
  display_name VARCHAR(60) NOT NULL,
  avatar_url VARCHAR(255) NULL,
  level INT NOT NULL DEFAULT 1,
  xp INT NOT NULL DEFAULT 0,
  total_matches INT NOT NULL DEFAULT 0,
  total_wins INT NOT NULL DEFAULT 0,
  best_streak INT NOT NULL DEFAULT 0,
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  music_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. friendships
CREATE TABLE IF NOT EXISTS friendships (
  id VARCHAR(36) PRIMARY KEY,
  requester_id VARCHAR(36) NOT NULL,
  addressee_id VARCHAR(36) NOT NULL,
  status ENUM('pending', 'accepted', 'blocked') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_friendship_pair (requester_id, addressee_id),
  CONSTRAINT fk_friend_requester FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_friend_addressee FOREIGN KEY (addressee_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. games
CREATE TABLE IF NOT EXISTS games (
  id VARCHAR(36) PRIMARY KEY,
  slug VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL,
  min_players INT NOT NULL DEFAULT 2,
  max_players INT NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 5. puzzles
CREATE TABLE IF NOT EXISTS puzzles (
  id VARCHAR(36) PRIMARY KEY,
  game_id VARCHAR(36) NOT NULL,
  word VARCHAR(40) NOT NULL,
  scrambled VARCHAR(40) NOT NULL,
  hint VARCHAR(200) NOT NULL,
  category VARCHAR(60) NOT NULL,
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
  points INT NOT NULL DEFAULT 100,
  is_daily BOOLEAN NOT NULL DEFAULT FALSE,
  daily_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_puzzles_game FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  INDEX idx_puzzles_daily (is_daily, daily_date),
  INDEX idx_puzzles_difficulty (difficulty)
) ENGINE=InnoDB;

-- 6. matches
CREATE TABLE IF NOT EXISTS matches (
  id VARCHAR(36) PRIMARY KEY,
  room_code VARCHAR(12) NOT NULL UNIQUE,
  game_id VARCHAR(36) NOT NULL,
  host_user_id VARCHAR(36) NOT NULL,
  status ENUM('waiting', 'countdown', 'in_progress', 'finished', 'cancelled') NOT NULL DEFAULT 'waiting',
  max_players INT NOT NULL DEFAULT 10,
  total_rounds INT NOT NULL DEFAULT 5,
  current_round INT NOT NULL DEFAULT 0,
  started_at TIMESTAMP NULL,
  finished_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_matches_game FOREIGN KEY (game_id) REFERENCES games(id),
  CONSTRAINT fk_matches_host FOREIGN KEY (host_user_id) REFERENCES users(id),
  INDEX idx_matches_status (status)
) ENGINE=InnoDB;

-- 7. match_players
CREATE TABLE IF NOT EXISTS match_players (
  id VARCHAR(36) PRIMARY KEY,
  match_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  score INT NOT NULL DEFAULT 0,
  correct_answers INT NOT NULL DEFAULT 0,
  current_streak INT NOT NULL DEFAULT 0,
  connection_status ENUM('connected', 'disconnected') NOT NULL DEFAULT 'connected',
  placement INT NULL,
  coins_awarded INT NOT NULL DEFAULT 0,
  xp_awarded INT NOT NULL DEFAULT 0,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_match_player (match_id, user_id),
  CONSTRAINT fk_mp_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_mp_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- 8. match_answers
CREATE TABLE IF NOT EXISTS match_answers (
  id VARCHAR(36) PRIMARY KEY,
  match_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  puzzle_id VARCHAR(36) NOT NULL,
  round_number INT NOT NULL,
  submitted_answer VARCHAR(80) NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  response_time_ms INT NOT NULL,
  points_awarded INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_match_user_round (match_id, user_id, round_number),
  CONSTRAINT fk_ma_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ma_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_ma_puzzle FOREIGN KEY (puzzle_id) REFERENCES puzzles(id)
) ENGINE=InnoDB;

-- 9. virtual_wallets (Top-Game 3-Bucket Virtual Pro Wallet)
CREATE TABLE IF NOT EXISTS virtual_wallets (
  user_id VARCHAR(36) PRIMARY KEY,
  coin_balance INT NOT NULL DEFAULT 0,
  gem_balance INT NOT NULL DEFAULT 50,
  play_chances INT NOT NULL DEFAULT 5,
  lifetime_coins_earned INT NOT NULL DEFAULT 0,
  lifetime_gems_earned INT NOT NULL DEFAULT 50,
  is_pro BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_wallet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_coin_balance_non_negative CHECK (coin_balance >= 0),
  CONSTRAINT chk_gem_balance_non_negative CHECK (gem_balance >= 0),
  CONSTRAINT chk_play_chances_non_negative CHECK (play_chances >= 0)
) ENGINE=InnoDB;

-- 10. reward_ledger
CREATE TABLE IF NOT EXISTS reward_ledger (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  idempotency_key VARCHAR(120) NOT NULL UNIQUE,
  reward_type ENUM('match_reward', 'match_entry', 'daily_puzzle', 'referral_bonus', 'achievement', 'cosmetic_unlock', 'sandbox_topup', 'currency_convert', 'chance_refill', 'admin_adjustment') NOT NULL,
  coins_delta INT NOT NULL DEFAULT 0,
  gems_delta INT NOT NULL DEFAULT 0,
  chances_delta INT NOT NULL DEFAULT 0,
  xp_delta INT NOT NULL DEFAULT 0,
  reference_id VARCHAR(64) NULL,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ledger_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_ledger_user_created (user_id, created_at)
) ENGINE=InnoDB;

-- 11. achievements
CREATE TABLE IF NOT EXISTS achievements (
  id VARCHAR(36) PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL,
  badge_icon VARCHAR(60) NOT NULL,
  coin_reward INT NOT NULL DEFAULT 50,
  xp_reward INT NOT NULL DEFAULT 100
) ENGINE=InnoDB;

-- 12. user_achievements
CREATE TABLE IF NOT EXISTS user_achievements (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  achievement_id VARCHAR(36) NOT NULL,
  unlocked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_achievement (user_id, achievement_id),
  CONSTRAINT fk_ua_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ua_achievement FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. referrals (single-level only; referred user attributed at most once)
CREATE TABLE IF NOT EXISTS referrals (
  id VARCHAR(36) PRIMARY KEY,
  referrer_user_id VARCHAR(36) NOT NULL,
  referred_user_id VARCHAR(36) NOT NULL UNIQUE,
  status ENUM('pending', 'qualified', 'claimed') NOT NULL DEFAULT 'qualified',
  reward_coins INT NOT NULL DEFAULT 150,
  reward_xp INT NOT NULL DEFAULT 100,
  claimed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ref_referrer FOREIGN KEY (referrer_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ref_referred FOREIGN KEY (referred_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 14. teams
CREATE TABLE IF NOT EXISTS teams (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE,
  tag VARCHAR(8) NOT NULL UNIQUE,
  owner_user_id VARCHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_teams_owner FOREIGN KEY (owner_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- 15. team_members
CREATE TABLE IF NOT EXISTS team_members (
  id VARCHAR(36) PRIMARY KEY,
  team_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  role ENUM('owner', 'member') NOT NULL DEFAULT 'member',
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_team_member (team_id, user_id),
  CONSTRAINT fk_tm_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_tm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 16. notifications
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL,
  body VARCHAR(255) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, is_read)
) ENGINE=InnoDB;

-- 17. user_reports
CREATE TABLE IF NOT EXISTS user_reports (
  id VARCHAR(36) PRIMARY KEY,
  reporter_user_id VARCHAR(36) NOT NULL,
  reported_user_id VARCHAR(36) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('open', 'reviewed', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_report_reporter FOREIGN KEY (reporter_user_id) REFERENCES users(id),
  CONSTRAINT fk_report_reported FOREIGN KEY (reported_user_id) REFERENCES users(id)
) ENGINE=InnoDB;
