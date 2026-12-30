# SchoolRide — System Architecture

## 1. High-Level Architecture

SchoolRide is structured as a **Turborepo + npm workspaces monorepo** sharing types, Zod schemas, and design tokens across web and mobile clients, with **Supabase** serving as the unified PostgreSQL, Auth, Realtime, and Storage backend.

```mermaid
flowchart TB
  subgraph Clients["Client Applications"]
    Web["Web Control Centre (Next.js 15 App Router)\nSuper Admin • Org Admin • School Admin • Dispatcher"]
    Mobile["Android App (Expo SDK 58 / RN 0.88.2)\nDriver • Attendant • Parent (in.schoolride.app)"]
  end

  subgraph Shared["Shared Monorepo Packages"]
    Types["@schoolride/types\nDomain Models & Design System"]
    Validators["@schoolride/validators\nZod Schemas (Phone, Telemetry, CSV)"]
    Config["@schoolride/config\nTS / ESLint / Prettier"]
  end

  subgraph LocalPersistence["Mobile Offline & Hardware Layer"]
    SQLite["SQLite WAL Queue\nOffline Telemetry & Boarding Events"]
    FGS["Android Foreground Service\nexpo-location + GeofenceEngine"]
  end

  subgraph Backend["Supabase Platform"]
    Auth["Supabase Auth (GoTrue)\nEmail/Password & Phone OTP"]
    PG["PostgreSQL + RLS\n14 Migrations • Triggers • Scoped RPCs"]
    RT["Supabase Realtime\nPhoenix Broadcast (trip:id) + Postgres CDC"]
    API["Next.js Route Handlers (/api/v1/*)\nAuth, Role, Tenant & Payload Gates"]
  end

  Web --> Types
  Web --> Validators
  Mobile --> Types
  Mobile --> Validators
  Mobile --> LocalPersistence
  FGS --> SQLite
  Web --> API
  Web --> Auth
  Web --> PG
  Mobile --> Auth
  Mobile --> PG
  Mobile --> RT
  API --> PG
```

---

## 2. Monorepo Layout

| Workspace | Path | Purpose |
|---|---|---|
| `@schoolride/web` | `apps/web` | Next.js 15 App Router institutional dashboard, GIS Route Builder, 6-in-1 Sheet Data Hub, and `/api/v1/*` route handlers |
| `@schoolride/mobile` | `apps/mobile` | Expo SDK 58 / React Native 0.88.2 Android app (`in.schoolride.app`) for Driver, Attendant, and Parent personas |
| `@schoolride/types` | `packages/types` | Canonical TypeScript interfaces, role enums, and unified Warm Pastel design-system token generator |
| `@schoolride/validators` | `packages/validators` | Shared Zod schemas (`IndianPhoneNumberSchema`, `TelemetryBatchPayloadSchema`, etc.) |
| `@schoolride/config` | `packages/config` | Shared TypeScript and linting presets |
| `supabase/` | `supabase/migrations` | 14 PostgreSQL migrations, RLS policies, triggers, security RPCs, and synthetic demo seeds |
| `tests/` | `tests/*` | PGlite database/RLS suites, domain invariants, API security, mobile regressions, and E2E simulations |

---

## 3. Web Architecture (`apps/web`)

- **Framework:** Next.js 15 App Router with React 19 and Tailwind CSS.
- **Route Protection (`src/middleware.ts`):** Guards `/institution/*`, `/students`, `/fleet`, `/drivers`, `/routes`, and `/data-center` by verifying Supabase auth cookies (or explicit sandbox demo cookies in evaluation mode), redirecting unauthenticated requests to `/institution/login`.
- **API Surface (`/api/v1/*`):**
  - `POST /api/v1/institution/register` — Public institutional onboarding submission (initializes org as `PENDING_APPROVAL`).
  - `GET/PATCH /api/v1/admin/registrations` — `SUPER_ADMIN`-gated review queue for approving/rejecting institutions.
  - `POST /api/v1/institution/import` — Authenticated, role- and tenant-scoped bulk import endpoint.
  - `POST /api/v1/telemetry` — Bearer-token-authenticated GPS batch ingestion with speed (`<=110 km/h`) and coordinate bounds validation.
  - `POST /api/v1/notifications/register-token`, `PATCH /api/v1/notifications/preferences`, `POST /api/v1/notifications/dispatch` — Self-scoped push token registration, preference updates, and role-gated notification dispatch.
- **GIS Mapping:** MapLibre GL JS with resilient OSM raster basemap, `ResizeObserver` viewport handling, `offline`/`online` listeners, and an interactive SVG schematic corridor fallback.

---

## 4. Android Architecture (`apps/mobile`)

- **Navigation (`src/navigation/`):**
  - `RootNavigator` routes authenticated users based on active role (`DRIVER` -> `DriverNavigator`, `ATTENDANT` -> `AttendantNavigator`, `PRIMARY_PARENT`/`GUARDIAN` -> `ParentNavigator`, unapproved -> `PendingApprovalScreen`).
  - `deepLinks.ts` handles both `camelCase` and `snake_case` notification payloads (`trip_id`, `student_id`, `screen: 'Notifications'`) and cold-start recovery via `getLastNotificationResponseAsync()`.
- **Services (`src/services/`):**
  - `LocationService` + `AdaptiveSampler` + `GeofenceEngine` + `foregroundTask.ts`: Manages foreground/background GPS permissions, dual-watcher deduplication, speed-based sampling, thermal throttling, and stop arrival geofencing.
  - `TelemetryService`: Pre-warms Realtime channels, streams `LOCATION_UPDATE` Broadcast frames immediately, coalesces Postgres upserts on a `>=2.4s` cadence, and falls back to `DatabaseService` (SQLite WAL) when offline.
  - `ParentService`: Subscribes with unique per-subscriber Realtime channels (`BUG-027` fix), deduplicates incoming fixes, and runs a 15-second staleness watchdog.
  - `AuthService`: Supports Supabase Email/Password, Phone OTP, Driver 4-digit Shift PIN, and Offline Interactive Demo Mode.

---

## 5. Driver-to-Parent Live Data Flow

```mermaid
sequenceDiagram
  participant Driver as Driver Android App
  participant Loc as LocationService + GeofenceEngine
  participant Tel as TelemetryService
  participant SQLite as SQLite WAL Queue
  participant RT as Supabase Realtime (trip:id)
  participant DB as PostgreSQL (trip_live_location / logs)
  participant Parent as Parent Android App

  Driver->>Loc: Start Active Trip (Hardware FGS)
  Loc->>Loc: Deduplicate dual-watcher fix + check geofence
  Loc->>Tel: Emit GPSStatus (LOCKED)
  Tel->>RT: Broadcast LOCATION_UPDATE (~180B frame)
  RT-->>Parent: Instant WebSocket delivery (<2s median)
  alt Network Online
    Tel->>DB: Upsert trip_live_location + insert trip_location_logs
    DB-->>Parent: Postgres CDC backup sync
  else Network Offline
    Tel->>SQLite: Enqueue point durably (FIFO)
    Note over SQLite,DB: Flushed automatically on reconnect
  end
  Parent->>Parent: Update Leaflet bus marker & ETA (or mark STALE after 15s)
```
