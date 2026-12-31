# Shared Kotlin Multiplatform Module (`shared/`)

This module contains cross-platform Kotlin DTOs and client-side word input helpers shared between:
- **Android** (`android/`) — Kotlin + Jetpack Compose
- **iOS** (`src/iosMain/swift/WordRushApp.swift`) — Native SwiftUI consuming the KMP framework

## Authoritative Server Rule
This module intentionally contains **no** scoring formulas, puzzle answers, or coin balance mutations. All gameplay validation, timers, and reward ledger writes are executed authoritatively on the NestJS backend.
