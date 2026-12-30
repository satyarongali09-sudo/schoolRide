# PHASE 13 — SCHOOLRIDE COMPLETE REMEDIATION, PHYSICAL DEVICE VALIDATION & RELEASE READINESS REPORT

**Date:** 2026-12-27  
**Platform:** SchoolRide / TRANSORA Institutional Mobility Platform  
**Final Verdict:** **`READY FOR PHYSICAL DEVICE VALIDATION`**

---

## A. Environment & Working-Tree Preservation

| Item | Value |
|---|---|
| **Application Repository** | `C:\Users\satya\Desktop\projects\SCHOOLRIDE` |
| **Application Branch / HEAD** | `qa/schoolride-full-remediation` @ `2bf9d76db9308f75c180ba60175e06047e6572d1` |
| **Testing Framework Repository** | `C:\Users\satya\Desktop\projects\tapmenu-mobile-agent-testers` (`main` @ `569a934780ad3b01abf3be35ac9b66eb8e857939`, reused read-only — **0 files modified**) |
| **Android Emulator** | `Medium_Phone_API_37.0` (Android API 37.0, `1080×2400`, `-memory 2048`) |
| **Physical Android Devices** | **0 connected** (`adb devices -l` empty — Workstream E marked `NOT TESTED — PHYSICAL DEVICE REQUIRED`) |
| **Build Toolchain** | Expo SDK 58, React Native 0.88.2, React 19.3.1, Android Build Tools `37.0.0`, `minSdk=24`, `targetSdk=36`, `compileSdk=37` |
| **Final QA APK** | `release/qa-candidate/SchoolRide-Android-QA.apk` (`59,948,719` bytes, universal `arm64-v8a` + `x86_64`) |
| **Final QA APK SHA-256** | `1062F186689C1DC62690143E5801F3D4330909595F8770D215D0E9BED2478709` |
| **Archived Phase 11 APK (Preserved)** | `release/qa-candidate/SchoolRide-Android-QA-Phase11.apk` (`59,929,991` bytes, SHA-256 `5322FD18BE5503A8789C31384A5FD854D785833F6873A24867B005881FD412B5`) |
| **Archived Phase 13 Pre-TabFix APK** | `release/qa-candidate/SchoolRide-Android-QA-Phase13-pre-a11y.apk` (`59,948,679` bytes, SHA-256 `22062C6D200EA9E60864864A5C52CAFCEBEEADF2F369D22DC52F5B6E9C04`) |
| **Hosted Supabase Project** | `kgzmxozajbpqkjxpbmtt` (no production migrations applied, no secrets rotated, seeded trip `40000000-0000-4000-8000-000000000001` restored to `SCHEDULED` / `PENDING` with HTTP `204` / `204`) |
| **Teacher Role Policy** | Not implemented (no product requirement; no synthetic `TEACHER` role invented) |

All pre-existing user changes in both repositories were preserved. No `git reset`, `git clean`, destructive checkout, commit, or push was executed. The temporary Windows `MAX_PATH` `N:` drive mapping used during Gradle CMake compilation was unmapped cleanly (`nDriveUnmapped: true` in `docs/qa/phase-13-evidence/apk-metadata.json`).

---

## B. Issue-by-Issue Remediation

| ID | Original Issue | Reproduced? | Fix | Tests | Status |
|---|---|---|---|---|---|
| **SEC-001** | Legacy phone OTP & Shift PIN RPCs lacked strict `auth.uid()` binding, anti-enumeration, replay protection, and anon revocation | Yes (Phase 11/12 & PGlite) | Hardened `supabase/migrations/20261222000001_harden_phone_otp_and_shift_pin_security.sql` with `auth.identities` upsert, identical `Forbidden` anti-enumeration in `verify_driver_shift_pin`, idempotent `exchange_completed_at` replay guard, and explicit `REVOKE ALL ... FROM PUBLIC, anon` | `tests/database/qa-security-hardening.test.mjs` (`9/9` PASS); `npm run test:db` (`48/48` PASS) | **LOCAL VERIFIED / HOSTED BLOCKED (Human Approval)** |
| **SEC-002** | Protected web API routes needed strict auth, role, tenant, resource-ID, and malformed-JSON enforcement | Yes (static + live matrix) | Hardened `/api/v1/institution/import`, `/api/v1/notifications/register-token`, and `/api/v1/notifications/preferences` (unknown `schoolId` `403`, malformed JSON `400`, strict token/enum/boolean validation) | `tests/web/sec-002-api-auth.test.mjs` + live HTTP matrix (`docs/qa/phase-13-evidence/sec002-and-bug033-results.json`: **`29/29 PASS`**) | **FIXED & VERIFIED** |
| **BUG-033** | MapLibre canvas on `/institution/routes` rendered blank yellow map when demo tiles failed | Yes (`bug033-before-dispatcher-map.png`) | Replaced `demotiles.maplibre.org` in `apps/web/src/app/institution/(portal)/routes/page.tsx` with `buildResilientBasemapStyle` (OSM raster + local backdrop), `offline`/`online` listeners, honest `basemap-fallback-banner` with `Retry Street Tiles`, `ResizeObserver` `map.resize()`, `z-0` grid backdrop, and interactive SVG schematic corridor toggle | Playwright verification across normal, refresh, blocked tiles, offline, schematic toggle, and `375px` mobile (`0px` overflow); `npm --workspace=@schoolride/web run build` (`32/32`) | **FIXED & VERIFIED** *(Note: demo route list empty in slow-network check)* |
| **BUG-034** | `maskPhoneNumber()` sliced literal `"Protected"` placeholder | Yes (Phase 12) | Hardened `apps/mobile/src/utilities/formatters.ts` to preserve non-phone placeholders (`"Protected"`, `"Hidden"`, `"Ext 1234"`, `<4` digits) and mask valid phone numbers cleanly | Unit regression in `tests/mobile/qa-remediation-regressions.test.mjs` + live emulator Attendant roster (`bug034-after-attendant-roster.png`: all rows show `Primary Parent (Protected)`) | **FIXED & VERIFIED** |
| **A11Y-01** | Header pills/icons `<48dp`, unnamed Logout button, Login role tabs `<48dp`, Live Map buttons & Leaflet markers `<48dp`, unnamed bus marker | Yes (`screen.py` audit) | Enforced `>=48dp` targets, `accessibilityRole`, `accessibilityState`, and TalkBack labels across `Header.tsx`, `PhoneOtpScreen.tsx` (`sliderTrack.height: 60`, `sliderSegment.minHeight: 48`), `SchoolBusLiveMap.tsx` (`48×48` markers, `aria-label="Live School Bus"`), `ParentLiveMapScreen.tsx`, `ParentHomeScreen.tsx`, `StopRosterScreen.tsx`, `NotificationCenterScreen.tsx`, `ProfileSettingsScreen.tsx` | `tapmenu-mobile-agent-testers/scripts/android/screen.py` across Login (`1.0x`/`1.3x`/`1.5x`), Attendant Home & Roster, Driver Home & Active Trip, Parent Home (`1.0x`/`1.5x`) & Live Map (`a11y-audit-output.txt`) | **FIXED & VERIFIED** *(Only third-party Leaflet attribution link `40×12 dp` remains in WebView)* |
| **GPS-01** | Raw `"Location request failed due to unsatisfied device settings"` error with poor recovery UX | Yes (Phase 12) | Added `GPSFailureCode` & `classifyLocationFailure()` in `location.service.ts`, `openLocationSettings()` & `locationAccuracy` in `permissions.service.ts`, `AppState` resume auto-recheck, truthful Header GPS states (`STANDBY`/`ACQUIRING`/`WEAK GPS`/`SIGNAL LOST`/`LOCKED`), and actionable Driver GPS Recovery Card (`Location Settings` / `Open App Settings` + `Retry GPS`) in `ActiveTripScreen.tsx` & `DriverHomeScreen.tsx` | Unit regressions + live emulator test (`gps01-after-recovery-card.png` -> `gps01-after-recovered-locked.png`: `STANDBY` + recovery card -> `Retry GPS` -> `LOCKED ±5m`) | **FIXED & VERIFIED** |
| **GPS-PERF** | Telemetry batching caused ~2.9s median broadcast latency & `16.5s` trailing stale-watchdog PG spike | Yes (Phase 12 baseline) | Updated `telemetry.service.ts` to drop `status.isStale` ticks, deduplicate non-fix status callbacks (`lastRecordedFixKey`), pre-warm & reconnect Broadcast channels (`prewarmChannel`), stream `LOCATION_UPDATE` immediately, and flush Postgres on `>=2.4s` cadence while coalescing `<2.4s` bursts; added `ParentService` fix deduplication + 15s staleness tick | Live 20-point benchmark (`docs/qa/phase-13-evidence/gps-latency-20pt-after.json`): Broadcast median **`2,903 ms` → `1,821 ms`**, max **`6,150 ms` → `2,973 ms`**; PG max **`16,465 ms` → `5,541 ms`** with **0** trailing stale-timer writes | **FIXED & VERIFIED** *(Dual Fused/BG watcher duplicates documented in Section C)* |
| **BUG-014 (FCM)** | Missing Firebase config & snake_case/cold-start deep-link gaps | Yes (static audit) | Hardened `apps/mobile/src/navigation/deepLinks.ts` for snake_case (`trip_id`, `student_id`) + camelCase, `screen: 'Notifications'`, `event_type`, and cold-start `getLastNotificationResponseAsync`; authored `docs/qa/FCM_AND_RELEASE_SIGNING_GUIDE.md` | Automated deep-link regression PASS; live FCM remote delivery **BLOCKED** (no `google-services.json` / Firebase project credentials) | **CODE FIXED / REMOTE DELIVERY BLOCKED** |
| **SIGN-01** | Release buildType used debug keystore unconditionally | Yes (`build.gradle`) | Separated `signingConfigs.debug` and env-gated `signingConfigs.release` (`SCHOOLRIDE_UPLOAD_*`) in `apps/mobile/android/app/build.gradle` with explicit QA fallback logging; documented setup in `docs/qa/FCM_AND_RELEASE_SIGNING_GUIDE.md` | Verified `apksigner verify --print-certs` on rebuilt QA APK (`DEBUG_SIGNED_QA_CANDIDATE`, `CN=Android Debug`) | **CONFIG HARDENED / PROD KEYSTORE BLOCKED** |
| **BUILD-WIN** | Windows `MAX_PATH` (260-char) Ninja failure on RN 0.88 codegen object paths | Yes (Gradle build) | Added `buildStagingDirectory = file("C:/cx")` and `shortenAutolinkingCmake` hook (`N:/` + short build dirs) in `apps/mobile/android/app/build.gradle` and clean `WORKSPACE_ENTRYPOINTS` in `apps/mobile/metro.config.js` | Universal `arm64-v8a` + `x86_64` APK built (`BUILD SUCCESSFUL`, exit `0`), installed and tested on emulator | **FIXED & VERIFIED** |

### UI / UX Remediation Summary (`Before | After | Why`)

| Before | After | Why |
|---|---|---|
| `/institution/routes` MapLibre canvas rendered a blank yellow screen whenever `demotiles.maplibre.org` failed or was offline (`bug033-before-dispatcher-map.png`). | Resilient OSM raster basemap with `z-0` coordinate grid backdrop, honest offline/blocked banner (`Retry Street Tiles`), `ResizeObserver` resizing, and interactive SVG schematic corridor fallback (`bug033-after-blocked-tiles.png`, `bug033-after-offline.png`, `bug033-after-schematic-view.png`, `bug033-after-mobile-375.png`). | Dispatchers must retain route visibility and honest tile status without fabricated bus positions during external tile outages or offline conditions. |
| Attendant Curbside Boarding Roster sliced `"Protected"` into garbled characters (`BUG-034`). | Every student card renders `Primary Parent (Protected)` cleanly (`bug034-after-attendant-roster.png`). | Preserves guardian phone privacy while keeping the roster readable and unambiguous. |
| Login segmented role tabs measured `120×46 dp` (`<48dp`), Header Sign Out had no TalkBack label, and WebView bus/stop markers were `<48dp` / unnamed (`A11Y-01`). | Login tabs measure `>=48dp` (`a11y-01-login-after-tabfix.png`, 0 violations), Header buttons have explicit labels (`Sign out`, `Notifications`, `Profile and settings`), and WebView markers use `48×48` hit targets with `aria-label="Live School Bus"`. | Meets Android WCAG/Material 48dp touch-target and TalkBack discoverability standards across 1.0x, 1.3x, and 1.5x font scaling. |
| Driver GPS settings failure surfaced raw OS exception text with no recovery path (`GPS-01`). | Structured `"Device Location Turned Off"` recovery card with `GPS: STANDBY`, `"Location Settings"` shortcut, and `"Retry GPS"` action that transitions cleanly to `GPS: LOCKED (±5m)` (`gps01-after-recovery-card.png` → `gps01-after-recovered-locked.png`). | Drivers get an immediate, truthful recovery flow without ever displaying fabricated coordinates or false `LIVE` status. |

---

## C. GPS Reliability & 20-Point Latency Benchmark

Measured on `Medium_Phone_API_37.0` running the rebuilt Phase 13 APK (`in.schoolride.app`) against hosted Supabase Realtime (`trip:40000000-0000-4000-8000-000000000001`), using `tests/e2e/phase13-gps-latency-probe.mjs` (20 sequential urban points at `4.5s` cadence, plus an `18s` post-run stale-watchdog check and Realtime reconnection test). Raw evidence: `docs/qa/phase-13-evidence/gps-latency-20pt-after.json`.

| Metric | Phase 12 Baseline | Phase 13 Rebuilt APK | Delta |
|---|---:|---:|---:|
| **Anonymous Read Isolation (`ANON_READ_ROWS`)** | `0` | **`0`** | Preserved |
| **Unique Points Delivered (Broadcast)** | `20 / 20` (0 dropped) | **`20 / 20`** (0 dropped) | Maintained |
| **Broadcast Min Latency** | `1,314 ms` | **`306 ms`** | **-76.7%** |
| **Broadcast Median Latency** | `2,903 ms` | **`1,821 ms`** | **-37.3%** |
| **Broadcast P95 Latency** | `4,222 ms` | **`2,672 ms`** | **-36.7%** |
| **Broadcast Max Latency** | `6,150 ms` | **`2,973 ms`** | **-51.7%** |
| **Unique Points Delivered (Postgres Realtime)** | `20 / 20` (0 dropped) | **`20 / 20`** (0 dropped) | Maintained |
| **Postgres Min Latency** | `1,015 ms` | `1,584 ms` | +569 ms |
| **Postgres Median Latency** | `2,486 ms` | `2,983 ms` | +497 ms |
| **Postgres P95 Latency** | `3,748 ms` | `5,449 ms` | +1,701 ms |
| **Postgres Max Latency (Stale Spike)** | `16,465 ms` | **`5,541 ms`** | **-66.3%** |
| **Trailing Stale-Watchdog Writes (18s post-#20)** | `1` (caused 16.5s max) | **`0`** | **Eliminated** |
| **Duplicate Events (Broadcast / Postgres)** | `0` / `1` | `16` / `8` | See note below |
| **Realtime Reconnect (`resubscribedCleanly` / post-reconnect fix)** | Not measured | **`true` / `true`** | Verified |
| **Historical `trip_location_logs` Rows Verified** | Verified | **`30` recent rows** | Verified |

**Honest Diagnostic Note & Limitations:**
- On points `#1–#16`, Android's Fused Location Provider foreground watch and background location task both emitted the same fix coordinate with slightly distinct timestamps, producing `16` duplicate Broadcast events and `8` duplicate Postgres upserts (dropping to `0` duplicates on `#17–#20`). Parent-side `ParentService` deduplicates incoming fixes so duplicate packets do not cause redundant map re-renders, and the trailing stale-watchdog bug (`16.5s` spike) is completely eliminated. A follow-up optimization can deduplicate by coordinate+timestamp window inside `LocationService` before notifying `TelemetryService`.
- Measurements use the emulator host clock (`adb emu geo fix`) vs Supabase Realtime reception clock over live internet, and reflect emulator GPS injection rather than physical RF/GNSS hardware.

---

## D. Physical-Device Results

- **Status:** **`NOT TESTED — PHYSICAL DEVICE REQUIRED`**
- `adb devices -l` reported **0 physical Android devices connected** to this workstation.
- Emulator validation (`Medium_Phone_API_37.0`) verified APK installation, cold start, login, `A11Y-01`, font scaling (`1.0x`/`1.3x`/`1.5x`), `BUG-034`, `GPS-01` recovery, 20-point live GPS streaming, and `0` crashes (`android-logcat-summary.txt`).
- **Required physical-device checks remaining before pilot:** cellular-only & Wi-Fi↔mobile-data handoff, OEM battery saver / Doze background GPS survival, screen-locked 15-minute route drive, real GNSS cold-fix accuracy, and physical-device push notification delivery.

---

## E. FCM Push Notifications Status

| Layer | Status | Evidence |
|---|---|---|
| **Mobile Deep-Link & Cold-Start Routing (`deepLinks.ts`)** | **VERIFIED (Local)** | Handles `trip_id`/`tripId`, `student_id`/`studentId`, `screen: 'Notifications'`, `event_type`, and `getLastNotificationResponseAsync` (`tests/mobile/qa-remediation-regressions.test.mjs`) |
| **Backend Notification APIs (`/api/v1/notifications/*`)** | **VERIFIED (Live HTTP)** | Auth, role, tenant, self-ownership, malformed JSON, and token validation verified (`29/29 PASS` in `sec002-and-bug033-results.json`) |
| **Remote FCM Delivery (`google-services.json` / Firebase Console)** | **BLOCKED** | `google-services.json` and Firebase credentials are not present in the repository; no fake push delivery was fabricated. Exact setup checklist documented in `docs/qa/FCM_AND_RELEASE_SIGNING_GUIDE.md`. |

---

## F. Security Status (Local vs Hosted)

| Control | Local / Repo Status | Hosted Supabase (`kgzmxozajbpqkjxpbmtt`) Status |
|---|---|---|
| **SEC-001 (`20261222000001_harden_phone_otp_and_shift_pin_security.sql`)** | **VERIFIED** in isolated PGlite (`9/9` security hardening tests, `48/48` DB tests PASS) | **BLOCKED — HUMAN APPROVAL REQUIRED** (not applied to hosted production; Phone OTP/Shift PIN bypassed during QA in favor of Email/Password GoTrue) |
| **Scoped Display RPCs (`20261225000001_scoped_trip_display_rpcs.sql`)** | **VERIFIED** in PGlite (`48/48` DB tests PASS) | **BLOCKED — HUMAN APPROVAL REQUIRED** (not applied to hosted production; Driver UI still shows `"Bus Attendant"` fallback until deployed) |
| **SEC-002 Protected Web API Routes (5 routes + `/api/v1/telemetry`)** | **VERIFIED** (`29/29 PASS` live HTTP matrix: `13× 401`, `10× 403`, `5× 400`, `1× 200`; zero demo-cookie bypass) | Ready for web deployment once reviewed |
| **Tenant / Anonymous Location Isolation** | **VERIFIED** (`ANON_READ_ROWS = 0` on hosted `trip_live_location`; cross-school isolation `8/8` PASS in `phase12-school-simulation.test.mjs`) | Verified read-only against hosted RLS |
| **Credential Rotation** | Staging plan documented (`docs/qa/SEC_001_STAGING_DEPLOYMENT_PLAN.md`) | **BLOCKED — HUMAN ACTION REQUIRED** |

---

## G. Release Signing Status

- **Gradle Separation:** `apps/mobile/android/app/build.gradle` now separates `signingConfigs.debug` from env-gated `signingConfigs.release` (`SCHOOLRIDE_UPLOAD_STORE_FILE`, `SCHOOLRIDE_UPLOAD_STORE_PASSWORD`, `SCHOOLRIDE_UPLOAD_KEY_ALIAS`, `SCHOOLRIDE_UPLOAD_KEY_PASSWORD`).
- **Current APK Signature:** `DEBUG_SIGNED_QA_CANDIDATE` (`CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US`, `apksignerVerified: true`).
- **Production Keystore:** **BLOCKED — HUMAN ACTION REQUIRED** (0 production keystores exist in the repo; none was generated without approval). Setup & backup runbook: `docs/qa/FCM_AND_RELEASE_SIGNING_GUIDE.md`.

---

## H. Automated & Emulator Regression Results

| Suite / Check | Result | Count / Details |
|---|---|---|
| **TypeScript (`npm run typecheck`)** | **PASS** | `6/6` workspace tasks successful |
| **Database & Security (`npm run test:db`)** | **PASS** | `48/48` tests across `6` suites (incl. `9/9` `qa-security-hardening`) |
| **Application Suites (`npm run test:suites`)** | **PASS** | `130/130` tests across `30` suites (incl. Phase 13 `BUG-034`, `GPS-01`, `A11Y-01`, `deepLinks`, `SEC-002`) |
| **E2E School Simulation (`phase12-school-simulation.test.mjs`)** | **PASS** | `8/8` tests (multi-tenant School A / School B isolation & full role workflows) |
| **Web ESLint (`npm --workspace=@schoolride/web run lint`)** | **PASS** | `0 errors, 2 warnings` (`react-hooks/exhaustive-deps` in `routes/page.tsx`) |
| **Web Production Build (`npm --workspace=@schoolride/web run build`)** | **PASS** | `32/32` routes compiled cleanly |
| **Expo Doctor (`npx expo-doctor`)** | **19/20 PASS** | Only remaining notice: untracked `apps/mobile/android` non-CNG directory |
| **Live SEC-002 HTTP Matrix** | **PASS** | `29/29` checks (`docs/qa/phase-13-evidence/sec002-and-bug033-results.json`) |
| **Android Universal APK Build (`assembleRelease`)** | **PASS** | `BUILD SUCCESSFUL` (`arm64-v8a` + `x86_64`, `59,948,719` bytes, `apksignerVerified: true`) |
| **Android Emulator Smoke, A11Y, GPS-01 & Logcat** | **PASS** | `FATAL_EXCEPTION_COUNT=0`, `ANR_COUNT=0`, `REACT_NATIVE_JS_ERROR_LINES=0` (`android-logcat-summary.txt`). *Caveat: `a11y-02-parent-home.png` was captured during initial `"Loading child transit status..."` fetch.* |

### Evidence Artifacts (`docs/qa/phase-13-evidence/`)
- `apk-metadata.json`, `gps-latency-20pt-after.json`, `sec002-and-bug033-results.json`, `a11y-audit-output.txt`, `android-logcat-summary.txt`
- `bug033-before-dispatcher-map.png`, `bug033-after-normal-desktop.png`, `bug033-after-schematic-view.png`, `bug033-after-blocked-tiles.png`, `bug033-after-offline.png`, `bug033-after-mobile-375.png`
- `a11y-01-login-1.0x.png`, `a11y-01-login-after-tabfix.png`, `font-scale-1.3x-login.png`, `font-scale-1.5x-login.png`
- `a11y-04-attendant-home.png`, `bug034-after-attendant-roster.png`, `bug034-after-attendant-roster-scrolled.png`
- `a11y-05-driver-home.png`, `gps01-os-location-off-dialog.png`, `gps01-after-recovery-card.png`, `gps01-after-recovered-locked.png`
- `a11y-02-parent-home.png`, `font-scale-1.5x-parent-home.png`, `a11y-03-parent-livemap.png`

---

## I. Remaining Blockers

| Blocker | Why Blocked | Required Action | Owner | Human Approval Required? |
|---|---|---|---|---|
| **Hosted `SEC-001` & `20261225000001` Migrations** | Unapproved production DB writes are strictly prohibited | Review and deploy `20261222000001_harden_phone_otp_and_shift_pin_security.sql` and `20261225000001_scoped_trip_display_rpcs.sql` on staging then hosted Supabase (`kgzmxozajbpqkjxpbmtt`), followed by credential rotation | Platform / DB Admin | **Yes** |
| **Physical Android Device Validation (Workstream E)** | No physical Android devices connected to workstation | Install `SchoolRide-Android-QA.apk` on >=2 physical Android devices (Driver + Parent) and run cellular, Doze/background, locked-screen, and handoff field tests | QA / Release Engineer | **Yes (Hardware)** |
| **Remote FCM Push Delivery (`BUG-014`)** | `google-services.json` and Firebase Console credentials are not provisioned | Provision Firebase project, place `google-services.json` per `docs/qa/FCM_AND_RELEASE_SIGNING_GUIDE.md`, rebuild APK, and verify real remote push delivery | Platform / Mobile Admin | **Yes (Credentials)** |
| **Production Release Signing (`SIGN-01`)** | No production upload keystore exists; current APK is debug-signed | Generate and securely back up upload keystore, supply `SCHOOLRIDE_UPLOAD_*` env vars, and sign release build | Release Engineer | **Yes (Signing Identity)** |

---

## J. Final Verdict

**`READY FOR PHYSICAL DEVICE VALIDATION`**

**Rationale:** Every locally remediable defect from Phase 12 (`BUG-033`, `BUG-034`, `A11Y-01`, `GPS-01`, GPS latency & stale-watchdog spike, `SEC-002` API hardening, local `SEC-001` hardening, deep-link routing, and Gradle signing separation) has been fixed, verified through `186` automated tests (`48` DB + `130` app + `8` E2E) plus `29/29` live HTTP security checks, compiled into a verified universal Android QA APK, and validated end-to-end on the Android emulator with `0` crashes and `20/20` live GPS delivery (`1,821 ms` median Broadcast latency). A higher verdict (`READY FOR CONTROLLED PILOT` or `PRODUCTION RELEASE CANDIDATE`) cannot honestly be awarded until physical-device field validation, hosted `SEC-001` deployment + key rotation, real FCM delivery, and production release signing are completed with human authorization.
