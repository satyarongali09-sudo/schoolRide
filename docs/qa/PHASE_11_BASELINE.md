# SchoolRide Phase 11 — Baseline Snapshot

**Date:** 2026-12-25  
**Repository:** `C:\Users\satya\Desktop\projects\SCHOOLRIDE`  
**Branch:** `qa/schoolride-full-remediation`  
**Commit:** `2bf9d76db9308f75c180ba60175e06047e6572d1`  
**GitHub Remote:** None configured (`git remote -v` empty)  
**Working Tree Status:** `164` pre-existing status lines (all preserved; no resets, cleans, commits, or pushes)

---

## Baseline Health (Entering Phase 11)
- **TypeScript (`npm run typecheck`):** `6/6` Turbo tasks PASS
- **Database Tests (`npm run test:db`):** `45/45` PASS (6 suites, incl. `7/7` hardening tests)
- **Application Suites (`npm run test:suites`):** `121/121` PASS (30 suites, incl. `9/9` QA regressions)
- **Web Build (`@schoolride/web`):** `32/32` routes compiled cleanly
- **ESLint (`@schoolride/web`):** FAIL — interactive setup prompt (`BUG-017`)
- **Expo Doctor (`apps/mobile`):** `19/20` PASS — 5 patch mismatches (`expo`, `expo-dev-client`, `expo-notifications`, `expo-sqlite`, `expo-task-manager`) (`BUG-015`)
- **Candidate APK (`release/qa-candidate/SchoolRide-Android-QA.apk`):** `59,905,143` bytes (`57.13 MB`), `arm64-v8a` + `x86_64`, debug-signed (`CN=Android Debug`), SHA-256 `9915A1872B81D99AEF74D2882F3C4C030D9152770E9344B8AA0DA86DF7EA3B40`

## Open Security & Functional Targets
- **`SEC-001` (P0):** Tighten `verify_driver_shift_pin` caller binding (`auth.uid()`); prepare staging deployment plan (hosted DB remains `BLOCKED — HUMAN APPROVAL REQUIRED`).
- **`SEC-002` (P0):** Full input/role/cross-institution validation across all 5 Web API routes + automated HTTP/unit test suite.
- **`BUG-014` (P2):** Remote FCM push configuration instructions & graceful UI state (actual delivery `BLOCKED` without `google-services.json`).
- **`BUG-015` (P2):** Align 5 Expo SDK 58 patch versions.
- **`BUG-016` (P2):** Mobile password-reset email flow (`resetPasswordForEmail`).
- **`BUG-017` (P3):** Non-interactive ESLint configuration for `apps/web`.
- **`BUG-018` / `BUG-019` (P3):** Login scrim seam & hardcoded phone/email prefill.
- **`BUG-021` / `BUG-029` (P2/P3):** Scoped read-only RPC for assigned attendant/driver/vehicle display info without weakening RLS.
- **`BUG-022` (P3):** Header top spacing beneath Android status bar.
- **`BUG-023` (P3):** Consistent IST (`Asia/Kolkata`) time formatting & seed timestamp offset.
- **`BUG-025` (P2):** Replace deprecated `SafeAreaView` from `react-native` with `react-native-safe-area-context`.
- **`BUG-026` (P3):** Suppress Realtime `send()` REST fallback warning when channel not joined.
- **`BUG-030` (P3):** Offline sync pill consistency (`Offline` / `Syncing...` / `Synced`).
- **`BUG-031` (P3):** Explicit Android notification channel routing in `sendLocalNotification`.
- **`BUG-032` (P3):** Stale GPS UX (`Last seen <relative>`, hide outdated speed/ETA).
- **Web UI Polish:** Super Admin `/admin/review-queue` access-restricted screen, confirm/reject modal with reason, skeleton loading, duplicate-click guard; Institution Portal `Sidebar` & `dashboard` polish.
