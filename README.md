# Bigil — Money & Daybook PWA

A calm, offline-first personal money tracker and daily to-do PWA built with React, TypeScript (strict), Tailwind CSS, Vite PWA, Framer Motion, React Three Fiber, Recharts, Rough.js, Dexie (IndexedDB), and Supabase (PostgreSQL + RLS + Google Auth).

Zero ads. Zero third-party tracking. Zero secrets in the repository.

## Features
- **Instant Local Mode (zero setup)**: Works 100% offline right away using IndexedDB (`Dexie`).
- **Optional Cross-Device Cloud Sync**: Add Supabase credentials to sync across phone and laptop with Google Sign-In and strict PostgreSQL Row-Level Security (`auth.uid() = user_id`).
- **Fast Money Tracking**: Under-5-second expense entry with custom number pad, category chips, smart payment method default (UPI / Cash / Card / Bank), need vs want toggle, income tracking, edit/delete with Undo.
- **Integer Paise & Local Calendar Dates**: No floating-point rounding drift and no UTC midnight streak shifts.
- **Budgets, Charts & On-Device Tips**: Monthly and per-category budgets with gentle 80% / 100% warnings; interactive daily bars, category donut, need vs want split, trend comparison; deterministic spending tips showing exact backing numbers.
- **Doodle To-Dos & Day Journal**: Hand-drawn wobbly Rough.js sticky-note cards with category SVG doodles, scribble-through completion animation, drag-to-reorder, swipe-to-complete, carry-over prompt (never moved silently), repeat rules, and a combined calendar Day Journal.
- **Streaks, Freezes & 3D**: Logging streak, task streak (taskless days neither break nor extend), streak freezes (1 earned every 7 days, max 2), derived badges, lazy-loaded 3D coin jar, streak flame, welcome scene, and rotating badge reveal with skippable confetti + 2D fallbacks.
- **Installable PWA**: Service worker app shell, offline launch, update prompt, install button (supported browsers), iOS Add to Home Screen guide, CSV & JSON export, double-confirmed delete all data.

## Quick Start (Local Development)

```bash
cd "c:\Users\Uday\Desktop\Money tracker\bigil"
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run typecheck
npm run build
```

## Enabling Cross-Device Google Sync (Supabase)

Bigil works without cloud setup, and syncs across devices once you connect a Supabase project:

1. Create a free project at https://supabase.com (or restore an existing paused project).
2. Open **SQL Editor** in Supabase, paste the contents of `supabase/migrations/001_initial_schema.sql`, and click **Run**. This creates all 9 tables, integer checks, indexes, strict Row-Level Security policies (`auth.uid() = user_id`), and the `delete_my_account_data()` RPC.
3. In **Authentication → Providers → Google**, toggle **Enable** and add your Google Cloud OAuth Client ID and Secret.
4. In **Authentication → URL Configuration**, add your local (`http://localhost:5173`) and deployed production URLs under **Redirect URLs**.
5. Copy `.env.example` to `.env` and fill in your project values:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   ```
6. Restart `npm run dev` (or redeploy). Click **Sign in with Google** in Onboarding or **Me** — any entries already logged offline are uploaded automatically.

### Deleting the underlying Auth identity
The **Delete account & all data** button clears all rows across all 9 tables via the `delete_my_account_data()` RPC and signs out. To also delete the `auth.users` row itself, deploy a Supabase Edge Function using the `SUPABASE_SERVICE_ROLE_KEY` server secret (never add the service role key to client code).

## Architecture Notes
See [DECISIONS.md](./DECISIONS.md) for:
- Why IndexedDB + Supabase PostgreSQL was chosen over pure Firestore
- Integer paise & timezone-safe date rules
- WCAG AA color token adjustments
- What true background Web Push notifications would additionally require

## Honest Status Checklist
- [x] Full React + TypeScript strict app with all 7 screens (Welcome/Onboarding, Today, Money, To-dos, Day journal, Achievements, Me)
- [x] Local-first IndexedDB storage + outbox sync queue + Supabase SQL migration with RLS policies
- [x] Unit tests for money math, budgets, leap years, midnight safety, recurrence, streaks/freezes, and spending tips
- [x] Production Vite PWA build + manifest + PNG & maskable icons + offline app shell
- [ ] Live Supabase Google OAuth verification (requires your active Supabase project URL, anon key, and Google OAuth credentials)
- [ ] Hosting deployment live URL (deploy `dist/` to Cloudflare Pages, Vercel, Netlify, or Firebase Hosting once ready)
- [ ] Two-account live RLS test (requires two Google test accounts after connecting Supabase)
- [ ] True background Web Push (documented in `DECISIONS.md`; in-app daily reminders are active)
