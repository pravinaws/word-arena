# Word Rush Arena – API & Socket.IO Specification

Base URL (production): `https://api.wordrusharena.com/api/v1`  
Local dev URL: `http://localhost:3000/api/v1`

## Health Check
- `GET /health` — Service and database status.

## REST Endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register account (optional `referralCode`) |
| POST | `/auth/login` | Public | Login and receive JWT access token |
| GET | `/users/me` | Bearer | Current player profile, wallet summary, referral code |
| PATCH | `/users/me` | Bearer | Update display name, avatar, sound preferences |
| DELETE | `/users/me` | Bearer | Request account deletion (soft-delete + block matches) |
| POST | `/users/report` | Bearer | Report a player for moderation |
| GET | `/games` | Public | List active game categories |
| GET | `/puzzles/daily` | Bearer | Fetch today's daily word puzzle |
| POST | `/puzzles/:id/solve` | Bearer | Server-validate solo/daily puzzle answer & award virtual coins/XP |
| GET | `/matches` | Bearer | List open waiting multiplayer rooms |
| POST | `/matches` | Bearer | Create a 2–10 player match room |
| GET | `/matches/:id` | Bearer | Fetch match details & scoreboard |
| POST | `/matches/:id/join` | Bearer | Join an open match room |
| POST | `/matches/:id/answer` | Bearer | Submit answer via REST (fallback to Socket.IO) |
| GET | `/leaderboard/daily` | Public | Daily top players ranked by XP/score |
| GET | `/referrals/me` | Bearer | Referral code, invited friends, claimable rewards |
| POST | `/referrals/claim` | Bearer | Claim eligible single-level invitation reward (idempotent) |
| GET | `/wallet` | Bearer | Virtual coin balance, XP, level |
| GET | `/wallet/transactions` | Bearer | Immutable reward ledger history |
| GET | `/friends` | Bearer | List friends & pending requests |
| POST | `/friends/request` | Bearer | Send friend request by username |
| GET | `/teams` | Bearer | List teams |
| POST | `/teams` | Bearer | Create a social team |
| GET | `/notifications` | Bearer | Player notifications |
| GET | `/admin/overview` | Admin | Platform KPIs (users, active matches, reports) |
| GET | `/admin/users` | Admin | List users |
| PATCH | `/admin/users/:id/status` | Admin | Suspend or reactivate an account |
| GET | `/admin/puzzles` | Admin | List all puzzles |
| POST | `/admin/puzzles` | Admin | Add a new word puzzle |
| GET | `/admin/reports` | Admin | List moderation reports |
| PATCH | `/admin/reports/:id` | Admin | Resolve/dismiss a report |

## Socket.IO Events

Connect to `http://localhost:3000` with `{ auth: { token: "<JWT>" } }`.

| Event | Direction | Payload | Purpose |
|---|---|---|---|
| `room:create` | Client → Server | `{ maxPlayers?, totalRounds?, categorySlug? }` | Create room & join as host |
| `room:join` | Client → Server | `{ roomCode }` | Join existing room or reconnect |
| `game:start` | Client → Server | `{ roomCode }` | Host starts match (min 2 players, or solo practice if `allowSolo`) |
| `game:countdown` | Server → Client | `{ roomCode, secondsLeft }` | Pre-match countdown tick |
| `game:question` | Server → Client | `{ roomCode, round, totalRounds, puzzleId, scrambledLetters, hint, category, durationSec, serverTimestamp }` | Server-pushed puzzle |
| `game:answer` | Client → Server | `{ roomCode, puzzleId, answer }` | Player submits answer |
| `game:score` | Server → Client | `{ roomCode, round, leaderboard, lastEvent }` | Live authoritative scoreboard update |
| `game:finished` | Server → Client | `{ roomCode, matchId, rankings, rewards }` | Final results & credited virtual coins/XP |
| `player:disconnect` | Server → Client | `{ roomCode, userId, username, status }` | Connection status update |
