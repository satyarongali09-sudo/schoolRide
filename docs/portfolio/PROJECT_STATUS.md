# SchoolRide — Project Status & Implementation Inventory

## 1. Classification Summary

| Status | Meaning |
|---|---|
| **Completed & Locally Verified** | Implemented and passing in automated TypeScript, PGlite, unit, or Next.js build checks |
| **Emulator Verified** | Verified end-to-end on `Medium_Phone_API_37.0` (`in.schoolride.app`) |
| **Hosted Verified (Read-Only)** | Verified against hosted Supabase without modifying production data (`ANON_READ_ROWS = 0`) |
| **Pending Human Approval / Hardware** | Blocked on production DB approval, Firebase credentials, release keystore, or physical Android devices |
| **Not Implemented** | Out of scope (e.g., `TEACHER` role, iOS App Store build, Play Store release) |

---

## 2. Feature Implementation Inventory

| Feature | Implemented | Tested | Demonstrable | Remaining Work |
|---|---|---|---|---|
| **7-Role RBAC (`SUPER_ADMIN`, `ORG_ADMIN`, `SCHOOL_ADMIN`, `DISPATCHER`, `DRIVER`, `ATTENDANT`, `PRIMARY_PARENT`)** | Yes | Yes (PGlite + E2E) | Yes | None (Teacher role intentionally excluded) |
| **Web Control Centre (TOCC) & 6-in-1 Sheet Data Hub** | Yes | Yes (Build + Playwright) | Yes | Optional live Supabase sync when hosted project active |
| **GIS Route & Stop Builder (MapLibre + Schematic Fallback)** | Yes | Yes (Playwright + Unit) | Yes | None |
| **Fleet Statutory Grounding (Fitness & Insurance Expiry)** | Yes | Yes (DB Triggers + Suite) | Yes | None |
| **Android Driver Cabin (Checklist, GPS FGS, Lockout >15 km/h)** | Yes | Yes (Emulator + Unit) | Yes | Physical-device GNSS & Doze field test |
| **Android Attendant Roster (Boarding, Masking, Handover PIN)** | Yes | Yes (Emulator + Unit) | Yes | None |
| **Android Parent App (Live Map, ETA, QR Pass, SRT Claim)** | Yes | Yes (Emulator + Unit) | Yes | None |
| **GPS Dual-Watcher Deduplication & Telemetry Offline Queue** | Yes | Yes (Unit + Emulator) | Yes | Re-verify 20-pt live benchmark on rebuilt APK |
| **Web API Hardening (`SEC-002`)** | Yes | Yes (`29/29` HTTP) | Yes | Deploy web app to hosting |
| **Phone OTP & Shift PIN Hardening (`SEC-001`) + Scoped RPCs** | Yes | Yes (PGlite `48/48`) | Local only | Human approval to apply to hosted Supabase |
| **FCM Remote Push Delivery (`BUG-014`)** | Partial (Deep links + API) | Local deep links only | Local only | Provision Firebase `google-services.json` |
| **Production Release Signing (`SIGN-01`)** | Config separated | Verified debug QA APK | QA APK | Generate production upload keystore |
| **Teacher Role** | No | N/A | N/A | Not part of product requirements |
