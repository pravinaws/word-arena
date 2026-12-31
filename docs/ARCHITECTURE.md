# Word Rush Arena – System Architecture

## High-Level Architecture

```text
+-----------------------+   +-----------------------+   +-----------------------+
| Android App           |   | iOS App               |   | Web Game & Admin      |
| Kotlin + Compose      |   | KMP Shared + SwiftUI  |   | React + Vite + TS     |
+-----------+-----------+   +-----------+-----------+   +-----------+-----------+
            |                           |                           |
            +-------------+-------------+-------------+-------------+
                          | HTTPS REST (/api/v1)      | WebSocket (Socket.IO)
                          v                           v
            +-------------------------------------------------------+
            |        NestJS API & Realtime Game Server              |
            |  - Auth (JWT + bcrypt)    - Match Engine (Authoritative)
            |  - Wallet & Ledger        - Socket.IO Room Gateway    |
            |  - Single-Level Referrals - Leaderboard & Social      |
            |  - Moderation & Admin APIs                            |
            +-------------+---------------------------+-------------+
                          |                           |
                          v                           v
            +-----------------------+   +-----------------------+
            | MySQL 8 (Primary DB)  |   | Redis 7               |
            | 17 normalized tables  |   | Socket.IO adapter &   |
            | Transactional ledger  |   | room state cache      |
            +-----------------------+   +-----------------------+
```

## Core Design Principles

1. **Server-Authoritative Gameplay**:
   - The backend selects puzzles, controls countdowns and question timers, validates submitted answers, computes speed + streak bonuses, and persists scores and rewards.
   - Clients never submit scores, coin balances, or correctness flags.
2. **Idempotent Virtual Wallet & Reward Ledger**:
   - Every coin or XP credit/debit writes an immutable row to `reward_ledger` with a unique `idempotency_key`.
   - Wallet balance updates execute atomically inside database transactions.
3. **Reconnect Resilience**:
   - Disconnecting mid-match marks a player as `disconnected` without immediately forfeiting their seat.
   - Rejoining via `room:join` restores the current question, remaining timer, and live scores.
4. **Account Safety & Moderation**:
   - Suspended or soft-deleted accounts are blocked at both authentication and match-entry guards.
5. **Cross-Platform Strategy**:
   - **Android**: Native Kotlin + Jetpack Compose.
   - **iOS**: Native SwiftUI consuming shared Kotlin Multiplatform (`shared/`) DTOs and formatting helpers.
   - **Web & Admin**: React + TypeScript single codebase with role-gated Admin Dashboard.
