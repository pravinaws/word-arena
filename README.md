# Word Rush Arena – Cross-Platform Multiplayer Word Gaming Platform

Word Rush Arena is a cross-platform, free-to-play social word-battle gaming platform built with a **server-authoritative** multiplayer architecture, neon gaming UI, and virtual-only rewards.

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend API & Realtime** | Node.js, NestJS (TypeScript), Socket.IO |
| **Database** | MySQL 8 (production / Docker) + SQLite fallback for instant local dev |
| **Cache / PubSub** | Redis 7 (optional adapter for horizontal Socket.IO scaling) |
| **Web Game & Admin Panel** | React 18, Vite, TypeScript, Socket.IO Client, Web Audio API |
| **Android App** | Kotlin + Jetpack Compose (Material 3 Neon Theme) |
| **iOS & Shared Logic** | Kotlin Multiplatform (`shared/`) + SwiftUI starter |
| **Infrastructure** | Docker & Docker Compose |

## Repository Structure

```text
├── backend/              # NestJS REST API (/api/v1) + Socket.IO server-authoritative game engine
│   └── sql/              # MySQL 8 schema.sql & seed.sql (17 tables)
├── web/                  # Playable Neon React Web App + integrated Admin Dashboard
├── android/              # Kotlin + Jetpack Compose Android application starter
├── shared/               # Kotlin Multiplatform shared models + SwiftUI iOS starter
├── docs/                 # ARCHITECTURE.md, API.md, COMPLIANCE-IN.md, ROADMAP.md
└── docker-compose.yml    # MySQL 8, Redis, Backend, Web
```

## Quick Start (Instant Local Mode – No Docker Required)

1. **Start the Backend (uses SQLite automatically when `DB_TYPE=sqlite`):**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run start:dev
   ```
   Backend runs at `http://localhost:3000` (`GET /health`, REST at `/api/v1`, Socket.IO on port `3000`).

2. **Start the Web App & Admin Dashboard:**
   ```bash
   cd web
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

3. **Demo Accounts (auto-seeded on first start):**
   - **Admin:** `admin@wordrusharena.com` / `Admin@1234`
   - **Player 1:** `nova@wordrusharena.com` / `Player@1234`
   - **Player 2:** `blaze@wordrusharena.com` / `Player@1234`

## Running with Docker Compose (MySQL 8 + Redis + Backend + Web)

```bash
docker compose up --build
```
- Backend health check: `http://localhost:3000/health`
- Web Game & Admin Dashboard: `http://localhost:5173`
- MySQL 8: `localhost:3306` (schema & seed auto-loaded from `backend/sql/`)

## Android & KMP/iOS

- Open `android/` in Android Studio, sync Gradle, and run on an emulator or device.
- See `shared/README.md` for building the Kotlin Multiplatform framework for iOS.

## Compliance Notice (India)

Word Rush Arena is designed strictly as a **free-to-play social gaming application** with virtual-only rewards (coins, XP, badges). There are no cash deposits, wagering, cash withdrawals, or monetary referral commissions. See [docs/COMPLIANCE-IN.md](docs/COMPLIANCE-IN.md) before any public launch.
