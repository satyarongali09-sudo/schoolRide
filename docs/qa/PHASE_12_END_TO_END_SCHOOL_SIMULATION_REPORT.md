# PHASE 12 — SchoolRide End-to-End School Simulation Report

**Date:** 2026-12-26 (UTC run window: 2026-12-25T18:10Z – 19:08Z)
**Final Verdict:** **`FUNCTIONALLY VERIFIED IN EMULATOR`** (see [Section G](#g-final-verdict))

---

## A. Environment

### Repositories & Branches
| Repository | Path | Branch | Commit | Working Tree Status |
|---|---|---|---|---|
| **SchoolRide (App Under Test)** | `C:\Users\satya\Desktop\projects\SCHOOLRIDE` | `qa/schoolride-full-remediation` | `2bf9d76db9308f75c180ba60175e06047e6572d1` | `170` status lines (preserved; zero resets, commits, or pushes) |
| **Testing Framework (Reused)** | `C:\Users\satya\Desktop\projects\tapmenu-mobile-agent-testers` | `main` | `569a934780ad3b01abf3be35ac9b66eb8e857939` | `16` status lines (untouched; read-only reuse) |

### Reuse of `tapmenu-mobile-agent-testers`
- Reused `.venv\Scripts\python.exe` (`Python 3.12.16`, Playwright installed) for web API/dashboard verification.
- Reused `scripts/android/screen.py` (screencap + `uiautomator` dump + accessibility check) and `scripts/android/type.py` (reliable text entry without duplicate characters from `adb shell input text`).
- Did **not** modify any files in `tapmenu-mobile-agent-testers`.

### Android APK Under Test (Phase 11 QA Build)
| Property | Value |
|---|---|
| **Path** | `release/qa-candidate/SchoolRide-Android-QA.apk` |
| **File Size** | `59,929,991` bytes (`57.15 MB`) |
| **SHA-256** | `5322FD18BE5503A8789C31384A5FD854D785833F6873A24867B005881FD412B5` |
| **Package** | `in.schoolride.app` |
| **Version** | `versionCode=1`, `versionName=1.0.0` |
| **SDK Levels** | `compileSdkVersion=37`, `targetSdkVersion=36` |
| **ABIs** | `arm64-v8a` (`7,048,656` B), `x86_64` (`7,257,768` B) |
| **Embedded Bundle** | `assets/index.android.bundle` (`3,364,656` B) |
| **Signing Certificate** | Debug key (`CN=Android Debug`, SHA-256 digest `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`) |

### Emulator & Host Hardware
- **AVD:** `Medium_Phone_API_37.0` (`1080×2400`, Android 37.0 Google APIs Play Store `x86_64`, software GPU `-gpu swiftshader_indirect`)
- **Host Memory:** `15.64 GB` total RAM (`4.26–5.96 GB` free during clean runs) — executed with a single emulator instance + authenticated Node Supabase Realtime counterpart session so host memory remained stable.
- **Note on Concurrent External Session:** During an earlier capture attempt (`task-997`), an external `tapmenu` pytest run temporarily launched `com.tapmenu.app` on `emulator-5554`. Those contaminated frames were discarded; all Parent screenshots (`06`, `10`, `11`, `11b`, `12`, `13`) were re-captured cleanly with explicit `topResumedActivity=in.schoolride.app/.MainActivity` assertions and visually verified.

### Backend Environment & Safety Isolation
- **Docker / Local Supabase CLI:** Docker Desktop daemon was not running (`npipe:////./pipe/dockerDesktopLinuxEngine` unavailable) and Supabase CLI was not installed on this host.
- **Layer 1 — Isolated Two-School Database Simulation (`PGlite`):** Executed full schema + RLS + RPC simulation in [phase12-school-simulation.test.mjs](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/tests/e2e/phase12-school-simulation.test.mjs) (`8/8 PASS`, `3,971 ms`) including unapplied local hardening migrations `20261222000001_harden_phone_otp_and_shift_pin_security.sql` and `20261225000001_scoped_trip_display_rpcs.sql`.
- **Layer 2 — Live Emulator ↔ Hosted Supabase Realtime:** Authenticated strictly via standard **Email/Password GoTrue** using existing synthetic seeded accounts only. **Legacy Phone OTP RPCs were NOT used** because `SEC-001` (`20261222000001`) remains unapplied on hosted Supabase (`kgzmxozajbpqkjxpbmtt`).
- **No Production Writes / No New Hosted Accounts / No Weakened RLS:** After live emulator tests completed, the hosted seeded records were restored to baseline:
  - `trips` (`40000000-0000-4000-8000-000000000001`) → `status='SCHEDULED'`, `actual_start=null`, `actual_end=null` (**HTTP `204`**)
  - `trip_students` (trip `40000000-0000-4000-8000-000000000001`) → `status='PENDING'`, `marked_at=null` (**HTTP `204`**)

### Synthetic Test Accounts & Roles (No Credentials Stored)
| Layer | Role | Account Identifier / Label | School / Scope |
|---|---|---|---|
| Hosted Seeded (Email/Password) | Driver | `driver@schoolride.in` | DPS Madhapur Campus (Route 101 / `TS09UA0001`) |
| Hosted Seeded (Email/Password) | Attendant | `attendant@schoolride.in` | DPS Madhapur Campus (Route 101 / 3 seeded students) |
| Hosted Seeded (Email/Password) | Parent | `parent@schoolride.in` | DPS Madhapur Campus (2 linked children: Aarav, Ananya; Vihaan excluded) |
| PGlite Synthetic | Super Admin | `super-admin` | Platform-wide (`institution_registrations`) |
| PGlite Synthetic | Organization Admin | `org-admin-a` | Org A / School A only |
| PGlite Synthetic | School Admin A / B | `school-admin-a`, `school-admin-b` | Sunrise Academy (A) / Horizon Public (B) |
| PGlite Synthetic | Dispatcher A | `dispatcher-a` | Sunrise Academy (A) only |
| PGlite Synthetic | Driver A / B | `driver-a`, `driver-b` | Bus A (`TS09QA1001`) / Bus B (`TS09QB2002`) |
| PGlite Synthetic | Attendant A | `attendant-a` | Route A only |
| PGlite Synthetic | Parent A / B | `parent-a`, `parent-b` | Student A / Student B |

> **Teacher Role:** Confirmed absent from the `role_type` enum in `phase12-school-simulation.test.mjs` (`Workflow A`). No Teacher role was invented.

### Automated Regression Suite (Post `BUG-034` Fix)
- `npm run typecheck`: **`6/6` packages PASS** (`12.87s`, incl. fresh `@schoolride/mobile:typecheck`)
- `npm run test:suites`: **`128/128` PASS across `30` suites** (`2.73s`, incl. new `BUG-034` regression test)
- `npm run test:db` (Phase 11 baseline, unchanged schema): **`47/47` PASS** across `6` suites
- `phase12-school-simulation.test.mjs`: **`8/8` PASS** (`3.97s`)

---

## B. Role-Wise Results

| Role | Feature | Result | Layer / Evidence |
|---|---|---|---|
| **Super Admin** | Unauthorized access gate on `/admin/review-queue` | **PASS** | Playwright (`SUPER_ADMIN_GATE_VISIBLE=true`) — [01-super-admin-unauthorized.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/01-super-admin-unauthorized.png) |
| **Super Admin** | Registration queue RLS isolation (non-Super-Admin gets `0 rows`) | **PASS** | PGlite (`phase12-school-simulation.test.mjs`) |
| **Super Admin** | Live hosted approve/reject mutation | **BLOCKED** | Requires live Super Admin hosted session / approval (not mutated in production) |
| **Organization Admin** | Assigned organization & school visibility (School A / Bus A only) | **PASS** | PGlite (`phase12-school-simulation.test.mjs`) |
| **Organization Admin** | Cross-organization access denied | **PASS** | PGlite (`phase12-school-simulation.test.mjs`) |
| **School Admin** | Dashboard rendering & readiness view | **PASS** | Playwright — [02-school-admin-dashboard.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/02-school-admin-dashboard.png) |
| **School Admin** | Unauthenticated `/institution/dashboard` redirect | **PASS** | Playwright (`HTTP 307 → /institution/login`) — [playwright-results.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/playwright-results.json) |
| **School Admin** | Full entity setup (bus, route, student, parent, driver, attendant) | **PASS** | PGlite (`Workflow A`) |
| **Dispatcher** | Dashboard rendering & routes view | **PASS** *(P3 visual bug `BUG-033`)* | Playwright — [03-dispatcher-dashboard.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/03-dispatcher-dashboard.png) |
| **Dispatcher** | Live bus monitoring & SOS alert receipt (`School A` only) | **PASS** | PGlite (`Workflow C`, `Workflow E`, `Workflow F`) |
| **Driver** | Login (Email/Password), dashboard (`TS09UA0001`), IST departure (`12:40 pm`) | **PASS** | Emulator — [04-driver-dashboard.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/04-driver-dashboard.png) |
| **Driver** | Scoped attendant display name on hosted DB | **BLOCKED** *(awaiting migration `20261225000001`)* | Shows `"Bus Attendant"` on hosted DB; verified scoped RPC in PGlite |
| **Driver** | Location permission Scenarios A–E, trip start, active GPS | **PASS** | Emulator — [07-android-location-permission.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/07-android-location-permission.png), [08-driver-trip-started.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/08-driver-trip-started.png), [09-driver-gps-active.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/09-driver-gps-active.png) |
| **Driver** | SOS confirmation dialog (`CANCEL` / `SEND SOS`) | **PASS** | Emulator — [16-sos-confirmation.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/16-sos-confirmation.png) |
| **Attendant** | Login, assigned route (`TS09UA0001`), 3-student roster | **PASS** *(P3 cosmetic bug `BUG-034` fixed in source)* | Emulator — [05-attendant-dashboard.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/05-attendant-dashboard.png) |
| **Attendant** | Pickup confirmation (`BOARDED`) verified via Parent JWT | **PASS** | Emulator + Supabase — [14-pickup-confirmation.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/14-pickup-confirmation.png) |
| **Attendant** | Drop-off confirmation (`DROPPED`) verified via Parent JWT | **PASS** | Emulator + Supabase — [15-dropoff-confirmation.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/15-dropoff-confirmation.png) |
| **Parent** | Login, linked children only (Aarav, Ananya; Vihaan excluded), IST stop times | **PASS** | Emulator — [06-parent-dashboard.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/06-parent-dashboard.png) |
| **Parent** | Live OpenStreetMap tracking & automatic bus movement without refresh | **PASS** | Emulator + Hosted Realtime — [10-parent-live-map.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/10-parent-live-map.png) → [11-parent-map-after-movement.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/11-parent-map-after-movement.png) |
| **Parent** | Stale GPS handling (`GPS LOST`, `Last seen 5 min ago`, speed/ETA cleared) | **PASS** | Emulator — [11b-parent-stale-gps.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/11b-parent-stale-gps.png) |
| **Parent** | Offline cached mode (`Offline` pill + banner) & auto reconnect (`Synced`) | **PASS** | Emulator — [12-offline-state.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/12-offline-state.png) → [13-reconnected-state.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/13-reconnected-state.png) |
| **Parent** | Assigned bus registration name on hosted DB | **BLOCKED** *(awaiting migration `20261225000001`)* | Shows `"Assigned Bus"` on hosted DB; verified scoped RPC in PGlite |
| **Parent** | Remote FCM push notification delivery | **BLOCKED** | `google-services.json` / Firebase credentials not provisioned (`BUG-014`) |
| **Teacher** | Role check | **NOT IMPLEMENTED** | Confirmed absent from `role_type` enum in database schema |

---

## C. GPS and Live Sharing (Priority Zero)

### 1. Permission Scenarios (Android Emulator — Real App)
| Scenario | Action | Observed Result | Verdict |
|---|---|---|---|
| **A — Permission Denied** | Tapped **Don't allow** on OS prompt (`07-android-location-permission.png`) and started trip | Blocked with `"Precise GPS Required"` dialog; **no fake GPS fallback** | **PASS** |
| **B — Foreground-Only** | Declined Google Location Accuracy first (`No thanks`) → `"Location request failed due to unsatisfied device settings"` (`GPS: STANDBY`, honest error, see `GPS-01`). Then enabled Google Location Accuracy (`Turn on`) | `ActiveRouteTracking` flipped to **`GPS: LOCKED`** (`09-driver-gps-active.png`), persisted `17.4301730, 78.4118240` (`accuracy_meters: 5.00`, server delta `1 ms`) | **PASS** |
| **C — Background + Locked Screen** | Granted `ACCESS_BACKGROUND_LOCATION`, pressed Home, opened Settings, locked screen (`KEYCODE_SLEEP`), injected 2 fixes (`17.4306, 78.4114`, `17.4310, 78.4110`) | Hosted `trip_live_location` updated live while locked to `17.4305730, 78.4114260` (`device_timestamp: 18:49:08.034Z`, `server_received_at: 18:49:08.035Z`); app resumed cleanly (`DRIVER_PID=2853`) | **PASS** |
| **D — Permission Revoked Mid-Trip** | Revoked `ACCESS_FINE_LOCATION` + `ACCESS_COARSE_LOCATION` mid-trip | Android OS restarted app process (`PID 2853 → 5566`); returned cleanly to Driver Command Deck with `GPS: STANDBY`, trip still `IN_PROGRESS`, zero lingering FGS notification | **PASS** |
| **E — GPS Disabled Mid-Trip** | Set `location_mode 0` | Android displayed `"No location access — Device location for all apps is turned off"` (`Turn on location` / `Close`). Re-enabling via `settings put secure location_mode 3` left the system modal open until dismissed (`GPS-02`) | **PASS** |

### 2. End-to-End 20-Point Live GPS Latency Benchmark
Raw evidence: [gps-latency-20pt.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/gps-latency-20pt.json)

- **Route Generated:** `20` distinct urban fixes via `adb emu geo fix` (`17.4294, 78.4126` → `17.43396, 78.40842`, `4.5s` apart).
- **Security Check:** `ANON_READ_ROWS=0` (anonymous Realtime/REST client read zero rows).
- **Channel Subscription:** `pgChannelSubscribed=true`, `bcChannelSubscribed=true` (authenticated as `parent@schoolride.in`).
- **Database Persistence:** `trip_location_logs` recorded `30+` recent rows; final `trip_live_location` row matched `(17.433942, 78.408435)` (`accuracy_meters: 5`, `battery_pct: 100`, coordinate error `~0.000021°`).

| Delivery Channel | Events Received | Min | Median | P95 | Max | Notes |
|---|---|---|---|---|---|---|
| **Realtime `postgres_changes`** | `21` (20 + 1 trailing duplicate of `#20`) | `1,015 ms` | **`2,486 ms`** | **`3,748 ms`** | `16,465 ms` | Trailing re-upsert of point `#20` (`recvMs` +15.2s after initial `#20` at `1,228 ms`) |
| **Realtime `broadcast` (`LOCATION_UPDATE`)** | **`20 / 20`** (100%) | `1,314 ms` | **`2,903 ms`** | **`4,222 ms`** | `6,150 ms` | Exact 1-to-1 delivery with zero drops |

**Measurement Methodology & Limitations:**
- Latency was computed on a single host clock: `End-to-end latency = Parent Realtime reception timestamp (host Node clock) − adb emu geo fix injection timestamp (host Node clock)`.
- Driver `TelemetryService` intentionally batches every `2` fixes (`~6s` window) in `TelemetryService.buffer`, explaining the alternating ~1.5s / ~3.1s sawtooth pattern across samples `1–20`.
- Physical cellular/GPS radio jitter, OEM Doze throttling, and multi-device clock skew are **not** captured in an emulator run.

### 3. Live Parent Map Automatic Update (No Manual Refresh)
| Metric | Before Movement ([10-parent-live-map.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/10-parent-live-map.png)) | After 3 Driver Updates ([11-parent-map-after-movement.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/11-parent-map-after-movement.png)) | After Stale Fix `now - 5m` ([11b-parent-stale-gps.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/11b-parent-stale-gps.png)) |
|---|---|---|---|
| **Injected Coord / Speed** | `17.4310, 78.4110` (`20 km/h`) | `17.4360→17.4418→17.4460, 78.3925` (`34 km/h`) | `17.4460, 78.3925` (`device_timestamp: now - 5 min`) |
| **Status Pill** | `DELAYED` (amber) | **`LIVE GPS`** (green) | **`GPS LOST`** (red) |
| **Location Subtitle** | `Tracking assigned route` | `Ayyappa Society Main Road, HITEC City` | `Last seen 5 min ago · Ayyappa Society Main Road, HITEC Ci...` |
| **Marker Position** | Near Stop #1 (south-east) | Moved north-west near Stop #4 | Preserved at last known Stop #4 location |
| **ETA / Last Seen Card** | `ETA: 1 min` | `ETA: 5 min` | `Last Seen: 5 min ago` |
| **Distance Card** | `0.2 km` | `2.8 km` | `2.8 km` |
| **Speed Card** | `20 km/h` | `34 km/h` | **`--`** (stale speed hidden) |
| **Stops Card** | `2/4` | `2/4` | `2/4` |

### 4. Background, Network Failure & Lifecycle Matrix
| Scenario | Observed Behavior | Verdict |
|---|---|---|
| **App foreground** | Continuous GPS updates & Realtime fan-out | **PASS** |
| **App background** | Tracking continued after Home/Settings switch (`ACCESS_BACKGROUND_LOCATION` granted) | **PASS** |
| **Screen locked** | Hosted `trip_live_location` updated during `KEYCODE_SLEEP` (`17.4305730, 78.4114260`) | **PASS** |
| **Internet disconnected** | Parent header switched to red `Offline` + banner `"Operating Offline — cached mode active"` (`12-offline-state.png`) | **PASS** |
| **Internet restored** | Header auto-recovered to green `Synced`, banner dismissed, stale `GPS LOST` preserved honestly (`13-reconnected-state.png`) | **PASS** |
| **GPS disabled** | OS `"No location access"` modal triggered; no fake fallback | **PASS** |
| **Permission revoked** | OS restarted process (`PID 2853→5566`); returned cleanly to `GPS: STANDBY`, no lingering FGS notification | **PASS** |
| **App process force-stopped** | `am force-stop in.schoolride.app` terminated process; cold relaunch succeeded (`AFTER_FORCE_STOP_PID=4005`) with persisted session — distinct from ordinary backgrounding (FGS does not self-restart after OS force-stop) | **PASS** |
| **Device restarted** | Not simulated via full AVD reboot mid-trip | **NOT TESTED** |
| **Driver ends trip / DB restore** | Hosted trip restored to `SCHEDULED` (`HTTP 204`) | **PASS** |
| **Parent offline / Old GPS data** | Last-known marker retained, labelled `GPS LOST` / `Last seen 5 min ago`, zero fake live speed or ETA | **PASS** |

> **Minor Screenshot Note (`06-parent-dashboard.png`):** Shows `"Aarav arrived safely"` while `20 km/h` / `1 min` are displayed because `trip_students.status` for Aarav remained `DROPPED` from the earlier Attendant Workflow D test when `trips` was re-seeded to `IN_PROGRESS` for the live-map capture. Both `trips` and `trip_students` were restored to `SCHEDULED` / `PENDING` at the end of Step 1 (`HTTP 204` / `204`).

---

## D. Operational Workflows

| Workflow | Description | Result | Evidence |
|---|---|---|---|
| **Workflow A — School Setup** | School A/B created with buses, routes, students, parents, drivers, attendants, Org Admin, Dispatcher; confirmed no `TEACHER` role | **PASS** | `tests/e2e/phase12-school-simulation.test.mjs` |
| **Workflow B — Morning Pickup** | Driver started Trip A; Attendant tapped `Confirm Boarded` on Aarav; Parent JWT read `status: "BOARDED"`, `marked_at: 2026-12-25T18:56:18.454+00:00` (and did NOT see Vihaan) | **PASS** | [14-pickup-confirmation.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/14-pickup-confirmation.png) + PGlite |
| **Workflow C — Live Bus Tracking** | Real Driver emulator GPS → Supabase → Realtime (`20/20` broadcast, `21` PG) → Parent map moved automatically without refresh (`DELAYED` → `LIVE GPS`, `0.2 km` → `2.8 km`, `20` → `34 km/h`); speed `> 110 km/h` rejected by CHECK constraint | **PASS** | [gps-latency-20pt.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/gps-latency-20pt.json), [10-parent-live-map.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/10-parent-live-map.png), [11-parent-map-after-movement.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/11-parent-map-after-movement.png) |
| **Workflow D — Drop-Off** | Attendant tapped `Confirm Drop-Off` on Aarav; Parent JWT read `status: "DROPPED"`, `marked_at: 2026-12-25T18:56:41.882+00:00`; Handover PIN (`2468`) & stop notification verified in PGlite | **PASS** | [15-dropoff-confirmation.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/15-dropoff-confirmation.png) + PGlite |
| **Workflow E — SOS** | Driver SOS opened `Confirm Cabin SOS Alert` confirmation modal (`CANCEL` / `SEND SOS`); PGlite confirmed `CRITICAL` `SOS` visible to Dispatcher A & School Admin A, `0 rows` to School Admin B | **PASS** | [16-sos-confirmation.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/16-sos-confirmation.png) + PGlite |
| **Workflow F — Cross-School Isolation** | Parent A, Dispatcher A, School Admin A, and Driver A received `0 rows` / `authorized: false` against School B student, bus, trip, `trip_live_location`, `trip_location_logs`, and display RPC; Driver A write to Trip B denied; `anon` denied (`0 rows`, `permission denied`) | **PASS** | PGlite + live `ANON_READ_ROWS=0` + [17-unauthorized-access-denial.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/17-unauthorized-access-denial.png) |

---

## E. Security

| Check | Result | Evidence |
|---|---|---|
| **Unauthenticated Web API probes (6 routes)** — `GET/PATCH /api/v1/admin/registrations`, `POST /api/v1/institution/import`, `POST /api/v1/notifications/dispatch`, `POST /api/v1/notifications/register-token`, `GET /api/v1/notifications/preferences` | **PASS** (all **`HTTP 401`**) | [playwright-results.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/playwright-results.json) |
| **Invalid Bearer JWT probe** (`GET /api/v1/admin/registrations`) | **PASS** (**`HTTP 401`**) | [playwright-results.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/playwright-results.json) |
| **Demo-cookie-only API probes** (`SUPER_ADMIN`, `SCHOOL_ADMIN`, `DISPATCHER` cookies without JWT) | **PASS** (all **`HTTP 401`** — demo cookie cannot bypass API auth) | [playwright-results.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/playwright-results.json) |
| **Unauthenticated dashboard redirect** (`/institution/dashboard`) | **PASS** (**`HTTP 307 → /institution/login`**) | [playwright-results.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/playwright-results.json) |
| **Super Admin UI gate** (`/admin/review-queue`) | **PASS** (`SUPER_ADMIN_GATE_VISIBLE=true`) | [01-super-admin-unauthorized.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/01-super-admin-unauthorized.png) |
| **Hosted anonymous Realtime/REST read on `trip_live_location`** | **PASS** (`ANON_READ_ROWS=0`) | [gps-latency-20pt.json](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/gps-latency-20pt.json) |
| **Parent child isolation (hosted)** | **PASS** (Parent JWT sees only Aarav & Ananya, never Vihaan) | Live hosted REST + [06-parent-dashboard.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/06-parent-dashboard.png) |
| **Cross-school isolation & location privacy (`get_assigned_trip_display_info`)** | **PASS** (zero private phone leak; School A cannot read School B) | `tests/e2e/phase12-school-simulation.test.mjs` |
| **Hosted `SEC-001` Phone OTP RPC hardening** (`20261222000001`) | **BLOCKED — HUMAN APPROVAL REQUIRED** | Unapplied on hosted `kgzmxozajbpqkjxpbmtt`; legacy Phone OTP avoided in Phase 12 |
| **Hosted scoped display RPC** (`20261225000001`) | **BLOCKED — HUMAN APPROVAL REQUIRED** | Unapplied on hosted DB (causes generic `"Assigned Bus"` / `"Bus Attendant"` labels until applied) |
| **Secret scan on Phase 12 evidence JSONs** | **PASS** (0 service-role keys, private keys, JWTs, or passwords in JSON/screenshots) | Automated `Select-String` scan |

---

## F. Bugs Discovered & Carried-Forward Blockers

| Bug / ID | Severity | Root Cause | Fix Status | Verification |
|---|---|---|---|---|
| **BUG-033** | **P3 (Web UI)** | MapLibre canvas on `/institution/routes` renders blank yellow (`Open Demo Vector Basemap Active`) when demo vector tiles fail/aren't loaded | Open (documented) | [03-dispatcher-dashboard.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/phase-12-evidence/03-dispatcher-dashboard.png) |
| **BUG-034** | **P3 (Mobile Cosmetic)** | `trip.service.ts:265` passed literal `'Protected'` into `maskPhoneNumber()`, which sliced last 4 letters (`'••••• •cted'`) on Curbside Boarding Roster | **Fixed in source** (`apps/mobile/src/utilities/formatters.ts`: return `'Protected'` when `!/\d{4}/.test(cleaned)`). *Note: Phase 11 APK binary (`5322FD18...`) predates this fix.* | `npm run typecheck` (`6/6 PASS`) + new test in [qa-remediation-regressions.test.mjs](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/tests/mobile/qa-remediation-regressions.test.mjs) (`128/128 PASS`) |
| **A11Y-01** | **P3 (Mobile A11y)** | Touch targets `< 48 dp` flagged by `screen.py`: Header pills/icons (`60×25 dp`, `34×34 dp`, Logout button missing `accessibilityLabel`), Login role tabs (`120×38 dp`), Live Map action/Share buttons (`44×44 dp`), Leaflet stop markers (`30×30 dp`), 1 unnamed WebView bus marker | Open (documented) | `screen.py` audits in `docs/qa/phase-12-evidence/mat-check/` |
| **GPS-01** | **P2 (Mobile UX)** | Declining Google Location Accuracy (`No thanks`) causes `watchPositionAsync(BestForNavigation)` to surface `"Location request failed due to unsatisfied device settings"` with `GPS: STANDBY` (no fake GPS fallback, which is safe, but lacks a fallback prompt or `High`/`Balanced` guidance) | Open (documented) | Emulator Scenario B |
| **GPS-02** | **P3 (Android UX)** | Re-enabling device location programmatically (`location_mode 3`) leaves Android's `"No location access"` modal open until user taps `Close` / `Turn on location` | Open (OS dialog behavior noted) | Emulator Scenario E |
| **SEC-001 (Hosted)** | **P0 External Blocker** | Local migration `20261222000001` not yet applied to hosted Supabase | **BLOCKED — Human Approval Required** | See [SEC_001_STAGING_DEPLOYMENT_PLAN.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/SEC_001_STAGING_DEPLOYMENT_PLAN.md) |
| **BUG-014 (FCM)** | **P1 External Blocker** | Firebase `google-services.json` / FCM credentials not provisioned; remote push delivery unverified | **BLOCKED** | Carried forward from Phase 11 |
| **SIGN-01 (Release)** | **P1 External Blocker** | Phase 11 QA APK is debug-signed (`CN=Android Debug`); no production keystore provisioned | **BLOCKED** | Verified via APK cert digest |
| **HW-01 (Device)** | **P1 External Blocker** | Emulator cannot validate physical GPS hardware, cellular handoff, Doze mode, or OEM battery killers | **BLOCKED** | Requires real Android devices |

---

## G. Final Verdict

### **`FUNCTIONALLY VERIFIED IN EMULATOR`**

**What IS genuinely proven:**
1. **A parent can watch a moving school bus live without refreshing the app** on the real Android APK (`10-parent-live-map.png` → `11-parent-map-after-movement.png`).
2. **Real Driver Android GPS flows through hosted Supabase and Realtime to authorized subscribers** with `100%` broadcast delivery (`20/20`, median `2,903 ms`, p95 `4,222 ms`), `postgres_changes` median `2,486 ms` (p95 `3,748 ms`, 1 trailing duplicate on `#20`), and `ANON_READ_ROWS=0`.
3. **Stale GPS, permission denials, revocation, offline mode, and reconnection behave honestly** — zero fake coordinates, zero false `LIVE GPS` speed/ETA when stale (`11b`), clear `Offline` / `Synced` header state (`12` / `13`), and clean process restart on force-stop.
4. **Core operational custody workflows and authorization checks work** (Attendant boarding/drop-off verified via Parent JWT, Driver SOS confirmation, 6/6 API `401` checks including demo-cookie rejection, and 8/8 PGlite cross-school isolation tests).

**Why this is NOT yet `READY FOR PHYSICAL DEVICE VALIDATION` or `READY FOR CONTROLLED PILOT`:**
1. **`SEC-001` (`20261222000001`) and `20261225000001` migrations are still unapplied** on hosted Supabase `kgzmxozajbpqkjxpbmtt` (leaving hosted Phone OTP vulnerable and display labels generic).
2. **No physical Android device test** has been run yet (OEM Doze/battery, real GPS cold-lock, cellular drops).
3. **No remote FCM delivery** (`google-services.json` missing) and **no production signing keystore** (debug-signed APK only).
4. **Rebuild QA APK** after the `BUG-034` P3 fix (and optionally `BUG-033`, `A11Y-01`, `GPS-01`) before starting physical-device pilot validation.

---

### Evidence Inventory (`docs/qa/phase-12-evidence/`)
- `01-super-admin-unauthorized.png` — Super Admin gate (`/admin/review-queue`)
- `02-school-admin-dashboard.png` — School Admin dashboard
- `03-dispatcher-dashboard.png` — Dispatcher dashboard (`BUG-033`)
- `04-driver-dashboard.png` — Driver Command Deck (`TS09UA0001`)
- `05-attendant-dashboard.png` — Attendant Boarding Roster (`BUG-034`)
- `06-parent-dashboard.png` — Parent Portal Home (clean post-load capture)
- `07-android-location-permission.png` — Android runtime location permission prompt
- `08-driver-trip-started.png` — Driver trip started
- `09-driver-gps-active.png` — Driver `GPS: LOCKED`
- `10-parent-live-map.png` — Parent Live Map before movement (`DELAYED`, `0.2 km`, `20 km/h`, `1 min`)
- `11-parent-map-after-movement.png` — Parent Live Map after movement, **no manual refresh** (`LIVE GPS`, `2.8 km`, `34 km/h`, `5 min`)
- `11b-parent-stale-gps.png` — Parent Live Map stale fix (`GPS LOST`, `Last seen 5 min ago`, speed `--`)
- `12-offline-state.png` — Parent Offline state (`Offline` pill + cached banner)
- `13-reconnected-state.png` — Parent Reconnected state (`Synced` pill, honest `GPS LOST`)
- `14-pickup-confirmation.png` — Attendant boarding confirmation
- `15-dropoff-confirmation.png` — Attendant drop-off confirmation
- `16-sos-confirmation.png` — Driver SOS confirmation dialog
- `17-unauthorized-access-denial.png` — Unauthorized web access denial
- `gps-latency-20pt.json` — Raw 20-point Realtime `postgres_changes` + `broadcast` latency samples
- `playwright-results.json` — Web API `401` / `307` / demo-cookie rejection probe results
- `mat-check/` — `screen.py` half-size captures, XML dumps, and accessibility checks
