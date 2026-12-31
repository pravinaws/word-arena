# India Compliance Checklist – Word Rush Arena

> **Disclaimer:** This document is a product-engineering checklist, not legal advice. Formal legal review by qualified Indian counsel is required before public launch.

## 1. Free-to-Play Social Gaming Model
- [x] Zero cash deposits or player financial investments.
- [x] Zero betting, wagering, or paid entry to cash-prize tournaments.
- [x] Zero cash withdrawals or redemption of virtual coins for money/vouchers.
- [x] Virtual coins unlock only in-game cosmetics, avatars, themes, and social experiences.
- [x] Single-level social referral invitations only (fixed virtual coin/XP bonus; no multi-level marketing, no deposit-based commissions).

## 2. Statutory & Regulatory Review Items
- [ ] **Promotion and Regulation of Online Gaming Act, 2025 (PROGA 2025)** and subsequent **2026 Rules & Notifications** — verify social/free-to-play classification, registration/reporting obligations if any, and permissible virtual item design.
- [ ] **Digital Personal Data Protection (DPDP) Act & Rules** — explicit user consent flow, privacy notice in clear language, verifiable parental consent for minors, data retention policy, and self-service account deletion (`DELETE /api/v1/users/me`).
- [ ] **Consumer Protection & Advertising Standards (ASCI)** — clear disclosure that virtual coins hold no monetary value; no misleading "win money" creatives.
- [ ] **App Store & Play Store Policies** — accurate age rating, virtual currency disclosure, in-app moderation & reporting (`POST /api/v1/users/report`), and account deletion path.

## 3. Responsible Gaming & Safety Controls
- [x] Account suspension & moderation endpoints for abusive behavior.
- [x] Soft-delete / account deletion blocks new match participation.
- [ ] Play-time reminders and optional daily play-time limits (Phase 2).
- [ ] Grievance officer contact details published in app & web footer before launch.
