# SchoolRide — Demonstration & Setup Guide

This guide explains how a recruiter, interviewer, or engineer can run and explore SchoolRide locally using synthetic data without touching any production database or secrets.

---

## 1. Prerequisites

- **Node.js** `>= 20.0.0` and **npm** `>= 10`
- **Android Studio / Android SDK** (optional, for running the Android QA APK on an emulator or device)
- **Supabase** (optional for evaluation: both Web Sandbox Mode and Mobile Offline Interactive Demo work without live cloud credentials)

---

## 2. Quick Start — Automated Verification

```bash
# 1. Install monorepo dependencies
npm install

# 2. Typecheck all workspaces
npm run typecheck

# 3. Run all 48 PostgreSQL/RLS/security tests in isolated PGlite
npm run test:db

# 4. Run all 130+ application, API, and mobile regression tests
npm run test:suites

# 5. Run the Phase 14 synthetic 6-step E2E portfolio demonstration test
node --test tests/e2e/phase14-portfolio-demo.test.mjs
```

---

## 3. Running the Web Control Centre (`apps/web`)

```bash
# Copy environment template if not already present
cp apps/web/.env.example apps/web/.env.local

# Build and start the web dashboard (http://localhost:3000)
npm --workspace=@schoolride/web run build
npm --workspace=@schoolride/web run start
```

### Exploring the Web Demo (No Production Credentials Needed)
1. Open `http://localhost:3000/institution/login`.
2. Click **"Enter Sandbox / Demo Campus"**.
3. Open **Sheet Data Hub (6-in-1)** (`/institution/data-center`) and click **"Load Mobile App Demo Pack (All 6 Sheets)"**.
4. Explore:
   - **Control Centre (TOCC)** (`/institution/dashboard`) — Fleet compliance, student headcount, live trip dispatch.
   - **Route & Stop Builder** (`/institution/routes`) — Interactive MapLibre GL GIS editor with draggable stops, geofences, and SVG schematic fallback.
   - **Transit Assignments** (`/institution/routes/assign`) — Student-to-stop assignment matrix.
   - **Fleet & Compliance** (`/institution/fleet`) & **Transport Reports** (`/institution/reports`).

---

## 4. Running the Android Application (`in.schoolride.app`)

1. Locate the prebuilt universal QA APK:
   `release/qa-candidate/SchoolRide-Android-QA.apk`
2. Install on a running Android emulator or device:
   ```bash
   adb install -r release/qa-candidate/SchoolRide-Android-QA.apk
   ```
3. Launch **SchoolRide** and tap **"Try Offline Interactive Demo"** on the login screen to switch seamlessly between:
   - **Driver:** Pre-trip checklist, hardware/simulated GPS cabin, speed lockout (`>15 km/h`), stop arrival announcements.
   - **Attendant:** Curbside boarding roster, masked guardian phone numbers, Handover PIN custody release.
   - **Parent:** Linked child transit status, live bus map with ETA, digital pickup QR pass, and notifications.

---

## 5. Isolated Database Seed (`supabase/seed_portfolio_demo.sql`)

For a full PostgreSQL / Supabase staging instance, apply the 14 migrations in `supabase/migrations/` and run `supabase/seed_portfolio_demo.sql` to provision:
- **1 Institution** (`Horizon International Academy Trust`) & **1 Campus** (`HIA-JH-01`)
- **2 Buses** (`TS09PA1001`, `TS09PA1002`), **2 Drivers**, **1 Attendant**, **3 Parents**, **6 Students**, **6 Stops**, **2 Routes**, and **1 Active + 1 Scheduled Trip**.

*Note: Never publish `.env.local`, `.env`, or production Supabase keys.*
