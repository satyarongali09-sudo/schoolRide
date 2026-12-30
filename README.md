# SCHOOLRIDE — Unified School & College Transit Platform

**SCHOOLRIDE** is a unified **School Transportation Management & Intelligence Platform (STMIP)** connecting the **Web Control Centre** (`apps/web`) directly with the **Driver, Attendant & Parent React Native App** (`apps/mobile`) via a single shared design-system and operational contract (`@schoolride/types`).

## Highlights

- **Interconnected App & Web Design System (`packages/types/src/design-system.ts`)**: Shared Warm Pastel School-Safety palette (`#FAF7F2` Soft Warm Ivory, `#F4EFE6` Pastel Sand, `#F6BD41` Sunflower, `#2E9E76` Sage, `#4B91D6` Sky, `#8B72CE` Lavender), typography stacks, radii, and CSS variable generator (`buildSchoolRideCssVariables`) powering both `apps/mobile` and `apps/web` — plus live preset & color customization in **Campus Settings**.
- **Top Installation & Updates Bar**: Persistent release & installation hyperlinks (`/download` for Web PWA + Android APK + App Pairing Credentials, `/updates` for versioned changelogs).
- **6-in-1 Interactive Sheet Data Hub (`/institution/data-center`)**:
  - Supports **Students & Guardians** (auto-generates Parent App `SRT-*` registration tokens), **Fleet & Compliance**, **Drivers & Crew**, **Routes & Stops**, **Route Assignments**, and **Custody & Handover PINs**.
  - Includes a 1-click **Load Mobile App Demo Pack (All 6 Sheets)** preset synced with the Android app (`DPS-2024-0103` -> `SRT-103-VIHAAN`, Bus `TS-09-UA-0001`, Route `101`, Handover PIN `7829`).
  - Drag-and-drop or browse **`.csv`**, **`.tsv`**, and **`.xlsx` / `.xls`** (multi-worksheet selector).
  - **Direct inline cell editing**, **`+ Add Row`**, **Ctrl+V paste from Excel / Google Sheets**, live cell-level validation, and instant sync across all dashboard tables & Supabase.
- **Control Centre (TOCC)**: Onboarding readiness tracker, live trip dispatch, boarding headcount controls, and child-safety trip reconciliation.
- **GIS Route & Stop Builder**: Interactive MapLibre GL vector map with draggable stop markers, circular geofences, and 1-click morning/afternoon mirror reversal.
- **Statutory Compliance & Reports**: Automatic grounding on expired Fitness/Insurance docs, audit matrix, print/PDF, and CSV export.

---

## Workspace Layout

```text
├── apps/
│   ├── mobile/         # Driver, Attendant & Parent React Native / Expo application
│   └── web/            # School Administrator TOCC & Super-Admin Next.js 15 dashboard
├── packages/
│   ├── config/         # Shared TypeScript, ESLint & Prettier configurations
│   ├── types/          # Canonical TypeScript domain types & API contracts
│   └── validators/     # Shared Zod validation schemas across web & mobile
├── supabase/
│   └── migrations/     # Multi-tenant PostgreSQL + RLS schema & atomic import RPCs
└── tests/              # Unit & domain invariant test suites
```

---

## Local Development

### Prerequisites
- **Node.js** `>= 20.0.0`
- **npm** `>= 10`

### Setup & Verification

```bash
# 1. Install all monorepo dependencies
npm install

# 2. Copy environment template for the web dashboard
cp apps/web/.env.example apps/web/.env.local

# 3. Typecheck & run unit tests
npm --workspace=@schoolride/web run typecheck
node --test tests/admin/*.test.mjs

# 4. Run the web dashboard locally (http://localhost:3000)
npm --workspace=@schoolride/web run dev

# 5. Run production monorepo build
npx turbo run build --filter=@schoolride/web
```

---

## Push to GitHub

```bash
# Stage your verified changes (ensure .env.local is NOT tracked)
git status
git add .
git commit -m "feat(schoolride): unify web and mobile design system, 6-sheet data hub & vercel deploy"

# Add your GitHub repository remote and push
git remote add origin https://github.com/<your-username>/<your-repo>.git
git branch -M main
git push -u origin main
```

---

## Deploy to Vercel (Recommended)

1. Push the repository to GitHub (steps above).
2. Open [Vercel Dashboard](https://vercel.com/new) and import your GitHub repository.
3. In **Configure Project**:
   - **Root Directory**: `apps/web` *(Important for monorepo! `apps/web/vercel.json` automatically installs from the workspace root and runs `turbo run build --filter=@schoolride/web`).*
   - **Framework Preset**: `Next.js`
4. Add **Environment Variables** (from `apps/web/.env.example`):
   - **Config variables** (`NEXT_PUBLIC_*`):
     - `NEXT_PUBLIC_APP_URL` = `https://<your-project>.vercel.app`
     - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase project URL
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon key
     - `NEXT_PUBLIC_MAPTILER_KEY` = *(optional)* MapTiler streets key
     - `NEXT_PUBLIC_APK_DOWNLOAD_URL` = *(optional)* Direct APK release URL for the top bar & `/download`
     - `NEXT_PUBLIC_GITHUB_REPO_URL` = *(optional)* Your GitHub repo URL
   - **Secret variables** (mark as **Sensitive / Secret** in Vercel):
     - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase service role key
5. Click **Deploy**. Even before Supabase credentials are seeded, you can click **"Enter Sandbox / Demo Campus"** on `/institution/login` to evaluate the full school dashboard immediately.
