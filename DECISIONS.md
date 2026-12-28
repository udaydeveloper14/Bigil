# Bigil — Architecture & Design Decisions

## 1. App Identity
- **Name**: Bigil
- **Purpose**: Personal money tracker and daily to-do PWA built for our own daily use and sharing with trusted friends. Zero ads, zero third-party analytics, zero secrets in the repository.

## 2. Database Choice: Local-First IndexedDB (`Dexie`) + Supabase (PostgreSQL + RLS + Google Auth)
The PRD initially suggested Firebase Firestore, and explicitly asked us to choose the most suitable database for our own personal use with maximum efficiency.

### Why Supabase (PostgreSQL) + Local-First IndexedDB beats pure Firestore for Bigil:
| Criterion | Firestore | IndexedDB (Dexie) + Supabase PostgreSQL |
|---|---|---|
| **Financial ledger integrity** | No relational constraints or integer CHECKs | Native `BIGINT` paise with `CHECK (amount_paise > 0)`, foreign keys, unique constraints (`user_id, month, category_id`) |
| **Multi-field filtering & analytics** | Composite index explosion for date + category + payment method + need/want + amount | Native indexed SQL queries and effortless rollups |
| **Offline speed (<5s expense entry)** | Built-in cache, still async Firestore SDK (~150KB+ gz) | Instant synchronous-feeling local IndexedDB reads/writes via Dexie (~25KB gz) + persistent outbox sync queue |
| **Security isolation** | Security Rules language | Battle-tested PostgreSQL Row-Level Security (`auth.uid() = user_id`) on every table |
| **Cost & portability** | Spark read/write quotas (tight for full-history recomputes & journal scans) | Free tier with unlimited local reads, standard SQL/CSV/JSON portability, zero vendor lock-in |
| **Out-of-the-box personal use** | Requires project setup before app runs | Works **100% locally immediately** (IndexedDB) and seamlessly syncs across phone & laptop once Supabase env vars are added |

**Trade-off noted**: Supabase free-tier projects pause after 7 days of inactivity, which is mitigated cleanly in Bigil because IndexedDB holds the complete dataset and queues offline mutations until the cloud DB is awake and reachable.

## 3. Money & Date Representation
- **Money**: Stored strictly as **integer paise** (`100 paise = ₹1.00`) to completely eliminate IEEE-754 floating-point drift (e.g. `0.1 + 0.2 !== 0.3`). All totals, splits, budgets, and percentages operate on integers.
- **Dates**: Every expense, income, to-do, and completion stores its **local calendar date** (`YYYY-MM-DD`) computed in the user's device timezone at creation time. Streaks, daily totals, and journal entries never shift across UTC boundaries or daylight-saving changes.
- **Timezone-safe math**: Local date arithmetic uses `date-fns` operating on parsed local `YYYY-MM-DD` components (`new Date(y, m - 1, d)`), never `new Date('YYYY-MM-DD')` UTC parsing.

## 4. Design System & Accessibility (WCAG AA)
Base aesthetic: warm, calm, editorial glassmorphism with self-hosted **Source Serif 4** (headings, large amounts) and **Inter** (body, UI, tabular numerals `tabular-nums` for money), plus **Lucide React** outline icons and **Rough.js** + custom inline SVG doodles.
- **No** purple-to-blue gradients, **no** identical card grids, **no** emoji used as UI icons.
- **Contrast verification & adjustments**:
  - Light theme: `#F5F4EE` base, `#1F1E1D` text (contrast ~15.4:1), `#615F57` muted text (darkened slightly from `#6B6961` to guarantee ≥5.5:1 on translucent white glass over warm shapes), `#B25030` accent for text/links / `#C96442` for fills with white text check (using `#A94828` for small accent text to exceed 4.5:1 AA on `#F5F4EE`), `#3E6848` positive text (≥5.4:1), `#835700` warning text (≥5.4:1).
  - Dark theme: `#262624` base, `#F5F4EE` text (~13.9:1), `#B5B2A8` muted text (~7.1:1), `#E28A6C` / `#D97757` accent (≥5.1:1), `#86B692` positive (~6.9:1), `#E0B050` warning (~7.8:1).
- Glass surfaces use `backdrop-filter: blur(20px)`, 1px translucent borders, soft warm shadows, subtle grain SVG overlay, and gracefully fall back to solid translucent surfaces when `backdrop-filter` is unsupported.

## 5. Motion & 3D Strategy
- **3D scenes** (lazy-loaded with `React.lazy` + `Suspense`, never blocking Today):
  1. Welcome / Onboarding floating editorial glass shapes & coin ring scene.
  2. Savings **Glass Coin Jar** that fills proportionally as saved amount grows (or monthly budget headroom remains).
  3. **Streak Flame** that grows in scale/warmth with streak length.
  4. **Rotating Achievement Badge** medal reveal with skippable confetti.
- Built purely from procedural Three.js geometry (zero heavy `.glb` downloads).
- Automatically pauses when off-screen (`IntersectionObserver` / `frameloop="demand"` fallback), honors `prefers-reduced-motion`, and cleanly falls back to crisp editorial 2D SVG art when WebGL is unavailable or disabled.

## 6. Daily Reminders & True Push Notifications
Bigil currently provides **in-app daily reminders** (gentle banner/toast when opening the app after your chosen reminder time if today's expenses/tasks aren't logged yet) and browser `Notification` API permission check when the app is open.

What **true background push notifications** (firing when the app is closed on Android/iOS) would additionally require:
1. A **VAPID key pair** (public key in client env, private key in server secrets).
2. A `push_subscriptions` table in Supabase storing each device's Web Push `endpoint`, `p256dh`, and `auth` keys per `user_id` with RLS.
3. A **Service Worker `push` + `notificationclick` handler** (via custom Workbox `injectManifest` strategy).
4. A **scheduled backend job** (Supabase `pg_cron` + Edge Function or Cloudflare Cron Worker) running every 15 minutes to match users' local reminder time and send encrypted Web Push payloads.
5. On iOS, the user must first install the PWA to the Home Screen (iOS 16.4+ supports Web Push only for installed standalone PWAs).

## 7. Account Deletion
- In **Local Mode**, "Delete all data" wipes every IndexedDB table, localStorage key, and resets the app cleanly after a two-step typed confirmation (`DELETE`).
- In **Cloud Mode**, Bigil deletes every row for `auth.uid()` across all 9 tables via the `delete_my_account_data()` PostgreSQL RPC and signs out. Deleting the underlying `auth.users` identity itself requires a server-side Supabase Edge Function using the `SUPABASE_SERVICE_ROLE_KEY` (documented in `README.md`, never placed in the client bundle).
