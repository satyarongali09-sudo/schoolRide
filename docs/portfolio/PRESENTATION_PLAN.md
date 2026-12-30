# SchoolRide — Portfolio Presentation Plan & Career Materials

## 1. 5-Minute Live Demonstration Video Plan

| Duration | Section | Visuals & Talking Points |
|---|---|---|
| **0:00–0:25** | **Problem & Introduction** | Introduce SchoolRide (TRANSORA): solving blind parent waits, unverified child custody handovers, and disconnected fleet compliance across 7 institutional roles. |
| **0:25–0:55** | **Platform Architecture** | Show monorepo diagram (`apps/web`, `apps/mobile`, `@schoolride/types`, `@schoolride/validators`, Supabase PostgreSQL/RLS/Realtime). Highlight shared contracts and offline SQLite WAL buffering. |
| **0:55–1:40** | **School Admin & Dispatcher** | Open Web TOCC (`web-01`), load 6-in-1 Sheet Data Hub (`web-04`), show automatic `SRT-*` token generation, and demonstrate GIS Route & Stop Builder (`web-03`) with geofences and SVG schematic fallback. |
| **1:40–2:20** | **Driver Trip & Honest GPS** | Show Android Driver login, Pre-Trip Checklist, GPS Recovery Card (`STANDBY` -> `LOCKED ±5m`), dual-watcher deduplication, and `>15 km/h` driving lockout overlay. |
| **2:20–3:10** | **Parent Live Tracking** | Open Android Parent Live Map: show sub-2s Realtime bus updates without refresh, ETA, `SRT-*` child claim, and 15s stale-signal honesty guard. |
| **3:10–3:40** | **Attendant Custody Workflow** | Show Android Attendant Curbside Roster: clean guardian phone masking (`Primary Parent (Protected)`), `BOARDED` -> `DROPPED` with 4-digit Handover PIN lockout. |
| **3:40–4:20** | **Security & Multi-Tenancy** | Explain PostgreSQL RLS isolation (`0` anonymous rows, cross-school isolation), `SEC-002` fail-closed APIs (`29/29`), and PGlite `SEC-001` hardening (noting hosted approval gate). |
| **4:20–5:00** | **Engineering Challenges & Wrap-Up** | Summarize decoupling Broadcast vs Postgres writes (-37.3% latency), Windows `MAX_PATH` CMake fix, 186+ automated tests, and honest next steps (physical-device field test & FCM). |

---

## 2. GitHub Repository Description (Short)

> Full-stack multi-tenant School Transportation & Child Custody Platform built with Next.js 15, Expo / React Native 0.88 (Android), TypeScript monorepo, and Supabase (PostgreSQL RLS, Realtime Broadcast, SQLite WAL offline sync).

---

## 3. Resume Project Entry

**SchoolRide — Institutional School Transit & Live GPS Custody Platform** *(Next.js 15, React Native / Expo, TypeScript, Supabase, PostgreSQL RLS)*
- Architected a multi-tenant TypeScript monorepo (`@schoolride/web`, `@schoolride/mobile`, shared `types` & `validators`) serving 7 role-based workflows across web and Android (`in.schoolride.app`).
- Reduced live GPS Broadcast median latency by **37.3%** (`2,903 ms` → `1,821 ms`) and eliminated `16.5s` trailing DB spikes by decoupling Supabase Realtime Broadcast from coalesced Postgres upserts, adding SQLite WAL offline buffering and dual-watcher fix deduplication.
- Engineered defense-in-depth multi-tenancy with PostgreSQL Row Level Security (48 PGlite DB/RLS tests), fail-closed Next.js `/api/v1/*` routes (`29/29` HTTP security matrix), and MapLibre GL GIS route editing with offline SVG schematic fallback.
- Validated across **186+ automated tests**, Next.js production build (`32/32` routes), and universal Android QA APK on Android Emulator (`0` crashes/ANRs).

---

## 4. LinkedIn Project Description

Built **SchoolRide**, an end-to-end School Transportation & Child Safety Platform connecting an institutional **Next.js 15 Control Centre** with a **React Native / Expo Android App** (`Driver`, `Attendant`, `Parent`) backed by **Supabase PostgreSQL, RLS, and Realtime**.

Key engineering highlights:
- **Sub-2s Live GPS Telemetry:** Adaptive speed-based sampling, dual-watcher fix deduplication, immediate Phoenix WebSocket Broadcast, SQLite WAL offline queuing, and honest 15s stale-signal detection.
- **Child-Safety & Compliance Invariants:** Statutory vehicle grounding on expired Fitness/Insurance docs, 4-digit Handover PIN custody release, and trip reconciliation blocking completion while any student remains onboard.
- **Multi-Tenant Security:** Verified cross-school and parent-child RLS isolation in PGlite (`48/48` DB tests) and fail-closed API routes (`130+` app tests, `0` lint errors).

---

## 5. Technical Interview Talking Points

1. **Why decouple Realtime Broadcast from Postgres persistence?**
   Sending ~180B `LOCATION_UPDATE` frames immediately over a pre-warmed Phoenix WebSocket dropped median parent map latency to `1,821 ms`, while coalescing Postgres upserts on a `>=2.4s` cadence protected the database from burst write amplification.
2. **How do you prevent stale or fake GPS data?**
   `LocationService` never fabricates coordinates; `TelemetryService` drops `isStale` ticks, and `ParentService` runs a 15s staleness watchdog that hides outdated speed/ETA metrics.
3. **How did you solve RLS blocking operational display names (`BUG-021`/`BUG-029`) without weakening security?**
   Kept `profiles` and `vehicles` RLS strict and added a `SECURITY DEFINER` RPC (`get_assigned_trip_display_info`) that verifies trip assignment or guardian linkage before returning only plate number and crew display name.
4. **How do you test PostgreSQL RLS without a live production database?**
   Every PR/suite boots an in-process **PGlite** WebAssembly PostgreSQL instance, applies all 14 migrations, and executes `SET ROLE authenticated` + `request.jwt.claim.sub` queries across competing schools.
