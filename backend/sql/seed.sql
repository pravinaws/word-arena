USE word_rush_arena;

INSERT IGNORE INTO games (id, slug, name, description, min_players, max_players, is_active) VALUES
('11111111-1111-1111-1111-111111111111', 'word-rush-classic', 'Word Rush Classic', 'Unscramble neon word tiles faster than 2-10 rivals in real time.', 2, 10, TRUE),
('22222222-2222-2222-2222-222222222222', 'cyber-blitz', 'Cyber Blitz', 'High-speed tech & sci-fi vocabulary sprint.', 2, 10, TRUE),
('33333333-3333-3333-3333-333333333333', 'daily-surge', 'Daily Surge', 'One daily brain teaser for bonus virtual coins and XP.', 1, 1, TRUE);

INSERT IGNORE INTO puzzles (id, game_id, word, scrambled, hint, category, difficulty, points, is_daily, daily_date) VALUES
('puz-001', '11111111-1111-1111-1111-111111111111', 'NEON', 'ENNO', 'Bright glowing gas used in arcade signs', 'Arcade', 'easy', 100, TRUE, CURDATE()),
('puz-002', '11111111-1111-1111-1111-111111111111', 'ARENA', 'NRAEA', 'Stadium where players compete live', 'Gaming', 'easy', 100, FALSE, NULL),
('puz-003', '11111111-1111-1111-1111-111111111111', 'VECTOR', 'ROTCVE', 'Direction and magnitude in 2D/3D space', 'Tech', 'medium', 150, FALSE, NULL),
('puz-004', '11111111-1111-1111-1111-111111111111', 'QUANTUM', 'MUAQTNU', 'Subatomic physics leap', 'Science', 'hard', 200, FALSE, NULL),
('puz-005', '22222222-2222-2222-2222-222222222222', 'CIPHER', 'RPHCIE', 'Secret code or encryption method', 'Cyber', 'medium', 150, FALSE, NULL),
('puz-006', '22222222-2222-2222-2222-222222222222', 'MATRIX', 'XITRAM', 'Grid of numbers or digital reality', 'Cyber', 'medium', 150, FALSE, NULL),
('puz-007', '11111111-1111-1111-1111-111111111111', 'STREAK', 'KTAERS', 'Consecutive correct answers in a row', 'Gaming', 'medium', 150, FALSE, NULL),
('puz-008', '11111111-1111-1111-1111-111111111111', 'GALAXY', 'YAXLAG', 'Vast system of billions of stars', 'Space', 'medium', 150, FALSE, NULL);

INSERT IGNORE INTO achievements (id, code, title, description, badge_icon, coin_reward, xp_reward) VALUES
('ach-001', 'FIRST_MATCH', 'Arena Rookie', 'Complete your first multiplayer Word Rush match.', 'zap', 100, 100),
('ach-002', 'FIRST_WIN', 'Neon Victor', 'Finish 1st place in a multiplayer arena.', 'trophy', 250, 200),
('ach-003', 'DAILY_SOLVER', 'Daily Spark', 'Solve a Daily Surge puzzle.', 'sparkles', 75, 75),
('ach-004', 'SOCIAL_INVITER', 'Squad Builder', 'Invite a friend and claim a referral reward.', 'users', 150, 150);
