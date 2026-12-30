# SchoolRide — Phase 11 Production Readiness Report

**Date:** 2026-12-25  
**Repository:** `C:\Users\satya\Desktop\projects\SCHOOLRIDE`  
**Branch:** `qa/schoolride-full-remediation` (from `2bf9d76db9308f75c180ba60175e06047e6572d1`; all pre-existing user changes preserved, no commits/pushes/resets performed)  
**GitHub Remote:** None configured (`git remote -v` empty)  
**Baseline Snapshot:** [PHASE_11_BASELINE.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/PHASE_11_BASELINE.md)

---

## A. Executive Summary

- **Overall Result:** Phase 11 successfully closed all achievable local security, functional, dependency, lint, UI polish, and Android QA packaging items with **zero automated test failures** and **zero crashes or `SafeAreaView` deprecation warnings** on the live Android emulator.
- **Production Readiness Verdict:** **`NOT READY`** (see Section G).
- **Major Changes Delivered:**
  - Hardened `SEC-001` Shift PIN caller binding (`auth.uid()`) locally and prepared [SEC_001_STAGING_DEPLOYMENT_PLAN.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/SEC_001_STAGING_DEPLOYMENT_PLAN.md) (hosted DB untouched).
  - Fully hardened all 5 protected Web API routes (`SEC-002`) with auth-before-JSON, strict UUID/enum/batch-size validation, cross-institution `403` isolation, duplicate-action `409`, and dedicated tests (`tests/web/sec-002-api-auth.test.mjs`).
  - Added scoped read-only RPC `public.get_assigned_trip_display_info(UUID)` (`supabase/migrations/20261225000001_scoped_trip_display_rpcs.sql`) to resolve `BUG-021` & `BUG-029` **without weakening RLS**.
  - Resolved `BUG-015`, `BUG-016`, `BUG-017`, `BUG-018` (partial/improved), `BUG-019`, `BUG-022`, `BUG-023`, `BUG-025`, `BUG-026`, `BUG-030`, `BUG-031`, `BUG-032`, Driver SOS confirmation & coordinate fallback removal, and Super Admin `/admin/review-queue` polish.
  - Rebuilt standalone universal QA APK (`arm64-v8a` + `x86_64`): [SchoolRide-Android-QA.apk](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/release/qa-candidate/SchoolRide-Android-QA.apk) (`59,929,991` bytes / `57.15 MB`, SHA-256 `5322FD18BE5503A8789C31384A5FD854D785833F6873A24867B005881FD412B5`, debug-signed `CN=Android Debug`).

---

## B. Security Remediation

### SEC-001 — Phone OTP Account Takeover & Shift PIN Hardening
- **Local Status:** **FIXED & VERIFIED** (`tests/database/qa-security-hardening.test.mjs` **8/8 PASS**).
- **Hosted Supabase Status:** **`BLOCKED — HUMAN APPROVAL REQUIRED`** (`supabase/migrations/20261222000001_harden_phone_otp_and_shift_pin_security.sql` was **NOT** applied to hosted project `kgzmxozajbpqkjxpbmtt`).
- **Key Hardening Verified Locally:**
  - `request_phone_otp` & `verify_phone_otp` revoked from `PUBLIC`, `anon`, and `authenticated` (`service_role` only).
  - Plaintext `otp_code`, `push_tokens`, `account_exists`, and `role_hint` removed from `request_phone_otp` return payload.
  - `verify_phone_otp` blocks credential modification for `SUPER_ADMIN`, `ORG_ADMIN`, `SCHOOL_ADMIN`, and `DISPATCHER`.
  - `verify_driver_shift_pin` removes plaintext PIN comparison fallback, revokes `anon` execute, and now enforces `auth.uid() IS NOT NULL AND v_profile.id <> auth.uid()` so no authenticated user can brute-force or lock out another driver's Shift PIN. *(Our existing PGlite test suite immediately caught the stale attendant claim in `mobile-operational-rls.test.mjs` Test 4, proving the guard works in practice!)*
- **Deployment Guide:** [SEC_001_STAGING_DEPLOYMENT_PLAN.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/SEC_001_STAGING_DEPLOYMENT_PLAN.md).

### SEC-002 — Protected Web API Routes
All 5 routes verified in [sec-002-api-auth.test.mjs](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/tests/web/sec-002-api-auth.test.mjs) (**5/5 PASS**):

| Route | Auth (`401`) | Authz (`403`) | Validation (`400`/`409`) | Tenant Scope |
| :--- | :---: | :---: | :---: | :--- |
| `/api/v1/admin/registrations` | Yes | `SUPER_ADMIN` only | UUID, status enum, malformed JSON (`400`), duplicate status (`409`) | Platform-wide (`SUPER_ADMIN`) |
| `/api/v1/institution/import` | **Yes (before JSON parse)** | `SUPER_ADMIN`/`ORG_ADMIN`/`SCHOOL_ADMIN`/`DISPATCHER` | Malformed JSON, `schoolId` UUID, max 5,000 rows (`400`) | **Cross-institution blocked (`403`)** |
| `/api/v1/notifications/dispatch` | Yes | Authorized staff/crew roles | Malformed JSON, `eventType` allow-list, 1–200 UUIDs (`400`) | **Cross-institution recipients blocked (`403`)** |
| `/api/v1/notifications/register-token` | Yes | Self-ownership (`profileId === user.id`) | Required `deviceToken`, malformed JSON (`400`) | Self only |
| `/api/v1/notifications/preferences` | Yes | Self-ownership (`profileId === user.id`) | Malformed JSON (`400`) | Self only |

### RLS & Scoped Display RPCs
- **Existing `profiles` and `vehicles` RLS policies were NOT weakened.**
- Created local migration [20261225000001_scoped_trip_display_rpcs.sql](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations/20261225000001_scoped_trip_display_rpcs.sql) (`public.get_assigned_trip_display_info(UUID)`), returning display-safe metadata (`vehicle_plate`, `vehicle_type`, `vehicle_capacity`, `driver_name`, `attendant_name`, `route_name`, `school_name`, `school_contact_phone`) strictly to assigned Driver, assigned Attendant, linked Guardian, or school admin. Personal phone numbers, emails, PIN hashes, and push tokens are never returned.
- Hosted deployment status: **`BLOCKED — HUMAN APPROVAL REQUIRED`**.

### Remaining Security Risks
1. Hosted `kgzmxozajbpqkjxpbmtt` still exposes the legacy `20261213000002` OTP RPCs until migration `20261222000001` is approved and applied.
2. Compromised key flag (`SUPABASE_SECRET_COMPROMISED=true` in `apps/web/.env.local`) requires verified key rotation in Supabase Dashboard.
3. Candidate APK is signed with `CN=Android Debug` (not suitable for public/Play Store distribution).
4. **Teacher Role Decision:** No `TEACHER` role exists in requirements, schema, or codebase; intentionally left **`NOT IMPLEMENTED`** per Phase 11 Section 7.

---

## C. Bug Resolution Matrix

| Bug ID | Description | Status | Verification |
| :--- | :--- | :---: | :--- |
| **BUG-014** | Remote FCM push notifications lack `google-services.json` / Firebase credentials | **BLOCKED (UI hardened)** | `ProfileSettingsScreen` now shows `Local Alerts Only (FCM Pending)`; `getPushRegistrationState()` exposes exact unavailability reason. No fake tokens created. |
| **BUG-015** | 5 Expo SDK 58 patch version mismatches (`expo`, `expo-dev-client`, `expo-notifications`, `expo-sqlite`, `expo-task-manager`) | **FIXED** | Updated `apps/mobile/package.json` & root `package.json` + `npm install`. `expo-doctor`: **0 patch mismatches** (`18/20` passed). |
| **BUG-016** | Missing mobile password-reset flow | **FIXED** | Added `requestPasswordReset()` in `auth.service.ts`, `useAuthStore.ts`, `useAuth.ts`, and `Forgot Password? Send Reset Link` in `PhoneOtpScreen.tsx` ([p11-01b-email-reset.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-01b-email-reset.png)). |
| **BUG-017** | `apps/web` `npm run lint` triggered interactive prompt | **FIXED** | Installed `eslint@^9`, `eslint-config-next@15.5.28`, `@eslint/eslintrc`; created native flat config `apps/web/eslint.config.mjs`; switched script to `eslint src`. **0 errors, 2 warnings.** |
| **BUG-018** | Login background scrim harsh horizontal seam | **IMPROVED (Minor)** | Replaced 2 hard overlays with 6 feathered bands in `PhoneOtpScreen.tsx` ([p11-01-login.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-01-login.png)). Faint banding remains on bright clouds (true seamless fade requires adding `expo-linear-gradient`). |
| **BUG-019** | Login phone/email inputs prefilled with hardcoded demo credentials | **FIXED** | Initialized empty (`''`) with placeholder text only; verified live in [p11-01-login.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-01-login.png) and [p11-01b-email-reset.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-01b-email-reset.png). |
| **BUG-021** | Driver sees generic `"Bus Attendant"` due to `profiles` RLS | **FIXED (Local Migration)** | `get_assigned_trip_display_info` + `trip.service.ts` verified in PGlite (`Lakshmi Devi` returned to Driver, blocked for `anon`/outsider). Live UI awaits hosted migration 012 deployment. |
| **BUG-022** | Header slightly snug against Android status bar | **FIXED** | Added `+6px` breathing room in `Header.tsx` & `ParentLiveMapScreen.tsx`; verified live in [p11-02-parent-home.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-02-parent-home.png). |
| **BUG-023** | UTC vs IST (`07:10:00Z` -> `12:40 pm`) timestamp discrepancy | **FIXED** | Pinned `formatTimeDisplay` to `timeZone: 'Asia/Kolkata'`; updated `supabase/seed_mobile_demo.sql` to `+05:30`. |
| **BUG-025** | Deprecated `SafeAreaView` from `react-native` | **FIXED** | Migrated all 13 remaining screens to `react-native-safe-area-context` (`0` hits left in codebase); verified live **`SAFEAREAVIEW_WARN_COUNT=0`** in [p11-logcat.txt](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-logcat.txt). |
| **BUG-026** | Supabase Realtime `send()` REST fallback warning | **FIXED** | Guarded `channel.send()` on `channel.state === 'joined'` in `telemetry.service.ts` + regression test. |
| **BUG-027** | P0 crash on `ParentHomeScreen` (`postgres_changes` after `subscribe()`) | **FIXED (Prior Pass + Re-verified)** | Unique channel per subscriber; **`FATAL_COUNT=0`** on Phase 11 APK. |
| **BUG-028** | Parent bottom tab bar icon clipping | **FIXED (Prior Pass + Re-verified)** | Explicit `tabBarIconStyle` + pill width; crisp icons verified in [p11-02-parent-home.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-02-parent-home.png). |
| **BUG-029** | Parent sees generic `"Assigned Bus"` due to `vehicles` RLS | **FIXED (Local Migration)** | `get_assigned_trip_display_info` + `parent.service.ts` verified in PGlite (`TS09UA0001` returned to Parent, no phone/email leak). Live UI awaits hosted migration 012 deployment. |
| **BUG-030** | Offline header pill still showed green `Synced` | **FIXED** | `Header.tsx` observes `useNetworkStatus()` + queue count: shows red **`Offline`** when disconnected ([p11-03-offline-pill.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-03-offline-pill.png)) and returns to green **`Synced`** on reconnect ([p11-04-online-recovered.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-04-online-recovered.png)). |
| **BUG-031** | Local notification fell back to `expo_notifications_fallback_notification_channel` | **FIXED** | Set Android `trigger: { channelId }` + 5s dedupe cache in `notification.service.ts`; verified live in `dumpsys notification --noredact`: **`Notification(channel=schoolride_student_transit, importance=4)`**. |
| **BUG-032** | Stale GPS showed outdated speed/ETA without freshness context | **FIXED (Code/Test)** | Added `formatRelativeLastSeen()`; `ParentHomeScreen` & `ParentLiveMapScreen` display `Last seen <relative>` and hide stale speed/ETA when `STALE`/`LOST`. |
| **Driver SOS Guard** | Accidental tap + hardcoded Hyderabad coordinates fallback | **FIXED** | Wrapped `Dispatch Cabin SOS Alert` in confirmation `Alert.alert` and removed `17.4325 / 78.4071` fallback in `DriverHomeScreen.tsx`. |

---

## D. UI Improvements

### Android Mobile App
- **Login (`PhoneOtpScreen.tsx`):** Empty initial inputs, smoother multi-band scrim, explicit `Forgot Password? Send Reset Link` action with inline confirmation/error feedback.
- **Header & Offline Status (`Header.tsx`):** `+6px` status-bar breathing room; truthful `Offline` / `Syncing · N` / `Synced` pill matching `OfflineBanner`.
- **Parent Experience (`ParentHomeScreen.tsx`, `ParentLiveMapScreen.tsx`):** Crisp tab bar icons, clear `Last seen` stale GPS messaging without misleading speed/ETA, safe-area inset polish.
- **Profile & Settings (`ProfileSettingsScreen.tsx`):** Transparent `Remote Push (FCM): Local Alerts Only (FCM Pending)` status row.
- **Driver Safety (`DriverHomeScreen.tsx`):** Confirmation dialog on SOS button; removed hardcoded coordinate fallback.
- **Safe Area Migration (13 screens):** Eliminated all deprecated `SafeAreaView` imports from `react-native`.
- **Responsiveness (`720x1280 @ 320dpi, font_scale=1.3`):** Verified clean reflow and header truncation with zero overlap ([p11-05-small-font.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-05-small-font.png)).

### Web Dashboard
- **Super Admin `/admin/review-queue`:** Dedicated `401` (`Super Admin Sign-In Required`) / `403` (`Access Restricted`) views, animated skeleton loading cards, confirmation dialog for Approve/Reject with optional rejection reason textarea, and global in-flight disable guard preventing duplicate submissions.
- **Institution Portal `/institution/dashboard`:** Added user-visible `ToastBanner` error feedback on metrics refresh failure and `aria-label` on floating SOP Manual button.

### Android Evidence Screenshots (`docs/qa/evidence/`)
- [p11-01-login.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-01-login.png)
- [p11-01b-email-reset.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-01b-email-reset.png)
- [p11-02-parent-home.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-02-parent-home.png)
- [p11-03-offline-pill.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-03-offline-pill.png)
- [p11-04-online-recovered.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-04-online-recovered.png)
- [p11-05-small-font.png](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-05-small-font.png)
- [p11-logcat.txt](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/evidence/p11-logcat.txt)

---

## E. Testing Results

| Test | Result | Evidence |
| :--- | :---: | :--- |
| Typecheck (`npm run typecheck`) | **PASS** | `6/6` Turbo tasks succeeded (`27.56s`) |
| Database tests (`npm run test:db`) | **PASS** | `47/47` passed across `6` suites (incl. `8/8` security hardening & scoped RPC tests) |
| Application tests (`npm run test:suites`) | **PASS** | `127/127` passed across `30` suites (incl. `5/5` `SEC-002` + `10/10` QA regressions) |
| ESLint (`npm --workspace=@schoolride/web run lint`) | **PASS** | **0 errors, 2 warnings** (`react-hooks/exhaustive-deps` in `routes/page.tsx`) |
| Web production build (`@schoolride/web`) | **PASS** | Next.js `15.5.28` compiled `32/32` routes cleanly (`18.4s`) |
| Expo Doctor (`apps/mobile`) | **18/20 PASS** | **0 patch mismatches.** Remaining 2: transient TLS fetch to Expo schema API + local untracked `apps/mobile/android` non-CNG notice |
| Android build (`assembleRelease`) | **PASS** | Universal `arm64-v8a` + `x86_64` APK: `59,929,991` bytes (`57.15 MB`), SHA-256 `5322FD18BE5503A8789C31384A5FD854D785833F6873A24867B005881FD412B5`, embedded `assets/index.android.bundle` (`3,364,656` bytes), signed `CN=Android Debug` |
| Emulator smoke tests (`emulator-5554`) | **PASS** | Fresh login, password reset UI, Parent sign-in, header spacing, offline pill (`Offline` -> `Synced`), `Test Alert` channel (`schoolride_student_transit`), `720x1280 @ 1.3x` reflow, `FATAL_COUNT=0`, `SAFEAREAVIEW_WARN_COUNT=0` |
| Physical Android device validation | **NOT TESTED** | Emulator only; real-device battery optimization, cellular handoff, and hardware GPS field testing remain pending |

---

## F. Human Actions Required

1. **Hosted Supabase Migration Approval & Deployment (`BLOCKED`):** Review and apply [20261222000001_harden_phone_otp_and_shift_pin_security.sql](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations/20261222000001_harden_phone_otp_and_shift_pin_security.sql) and [20261225000001_scoped_trip_display_rpcs.sql](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations/20261225000001_scoped_trip_display_rpcs.sql) to staging then production (`kgzmxozajbpqkjxpbmtt`) following [SEC_001_STAGING_DEPLOYMENT_PLAN.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/qa/SEC_001_STAGING_DEPLOYMENT_PLAN.md).
2. **Credential Rotation:** Rotate the service-role key flagged by `SUPABASE_SECRET_COMPROMISED=true` in `apps/web/.env.local` and audit privileged account passwords.
3. **Firebase / FCM Configuration:** Create a Firebase project for `in.schoolride.app`, download `google-services.json`, place it in `apps/mobile/google-services.json` (and reference it in `app.json` -> `expo.android.googleServicesFile`), upload FCM v1 credentials to EAS (`eas credentials`), rebuild, and execute real foreground/background/killed push delivery tests.
4. **Production Release Signing Keystore:** Provision a production `.jks` keystore / Play App Signing key outside Git; never publish the debug-signed QA APK.
5. **Multi-Role Live Test Accounts:** Provision `SCHOOL_ADMIN`, `SUPER_ADMIN`, School B tenant, and a 2nd Parent account on staging/hosted Supabase to execute live cross-tenant and `/admin/review-queue` end-to-end tests.
6. **Physical-Device Field Validation:** Install an `arm64-v8a` release-signed build on physical Android devices (Samsung/Xiaomi/OnePlus/Pixel) to verify OEM background GPS survival, cellular handoff, real GPS drift, and TalkBack accessibility.
7. **Git Remote Configuration:** Configure an origin remote (`git remote add origin <url>`) if source backup/CI is needed.
8. **Optional Polish:** Consider installing `expo-linear-gradient` to eliminate subtle cloud banding on `PhoneOtpScreen` (`BUG-018`).

---

## G. Release Verdict

# **NOT READY**

**Rationale:** Although the local codebase, automated tests (`47/47` DB, `127/127` app, `6/6` typecheck, `0` lint errors, `32/32` web build), and emulator-verified universal QA APK are in strong shape, the platform **cannot** be declared production-ready or pilot-ready while:
1. **`SEC-001` migration (`20261222000001`) is NOT deployed** to hosted production Supabase (leaving unauthenticated OTP RPCs exposed).
2. **Production release signing keystore** is absent (APK is signed with `CN=Android Debug`).
3. **Firebase Cloud Messaging (`google-services.json`)** is absent (no remote push delivery verified).
4. **Physical-device field testing** and **live multi-role admin/multi-tenant accounts** remain unverified.

**Path to `READY FOR CONTROLLED PILOT`:** Apply migrations `20261222000001` & `20261225000001`, rotate the compromised service-role key, sign with a proper release keystore, and validate on 2+ physical Android devices.  
**Path to `PRODUCTION READY`:** Complete all pilot gates plus FCM remote push delivery verification (FG/BG/killed), live multi-tenant/Super Admin account QA, and `git` CI/backup configuration.
