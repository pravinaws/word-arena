# Word Rush Arena – 15-Week Implementation Roadmap

## Weeks 1–2: Foundation & UI
- Finalise neon design system (dark space canvas, cyan/magenta/violet accents).
- Login, registration, JWT auth, and player profile.
- MySQL 8 database schema, migrations, and seed data.

## Weeks 3–4: Word Puzzle Engine
- Word puzzle generator, difficulty tiers, categories, hints.
- Countdown timers, combo streaks, and animations.
- Background synth music and action-based sound effects.

## Weeks 5–7: Server-Authoritative Multiplayer
- Private rooms with room codes (2–10 players).
- Random matchmaking queue.
- Authoritative Socket.IO lifecycle (`room:create`, `room:join`, `game:countdown`, `game:question`, `game:answer`, `game:score`, `game:finished`, `player:disconnect`).
- Reconnect state recovery and anti-cheat timing validation.

## Weeks 8–9: Social & Virtual Rewards
- Virtual wallet & idempotent reward ledger.
- XP progression, levels, badges, and achievements.
- Single-level referral dashboard & claim flow.
- Friends list and social teams.

## Weeks 10–11: Web Admin & iOS (KMP)
- Admin dashboard (KPIs, player suspension, puzzle CRUD, report moderation).
- Kotlin Multiplatform shared module integrated with SwiftUI iOS client.

## Weeks 12–15: Hardening, Compliance & Launch
- Security testing (JWT rotation, rate limiting, audit logs, OTP verification).
- Multiplayer load testing with Redis-backed Socket.IO adapter.
- Legal review (PROGA 2025, DPDP Rules, Privacy & Grievance Officer).
- Google Play & Apple App Store submission.
