# SchoolRide — Security & Data Privacy Architecture

## 1. Security Model Overview

SchoolRide enforces defense-in-depth across four layers:
1. **Authentication (Supabase GoTrue + Hardened RPCs):** Email/Password, Phone OTP, and Driver 4-digit Shift PIN.
2. **PostgreSQL Row Level Security (RLS):** Multi-tenant isolation by `organization_id`, `school_id`, and guardian-student linkage.
3. **Web API Route Hardening (`SEC-002`):** Fail-closed authentication, role verification, tenant scoping, and malformed-JSON rejection before any privileged action.
4. **Client & Transport Hygiene:** Phone number masking (`maskPhoneNumber`), HTML/XSS escaping in WebView map popups, and zero hardcoded secrets in client bundles.

---

## 2. Authentication & Session Controls

- **Web Control Centre (`apps/web/src/middleware.ts`):** Protects institutional routes (`/institution/*`, `/students`, `/fleet`, `/drivers`, `/routes`, `/data-center`) using Supabase session cookies (plus explicit sandbox demo cookies only in evaluation mode).
- **Mobile App (`apps/mobile/src/services/auth.service.ts`):** Stores session tokens in `expo-secure-store` (with in-memory dev/test fallback) and routes users strictly by verified database role (`DRIVER`, `ATTENDANT`, `PRIMARY_PARENT`/`GUARDIAN`).
- **Driver Shift PIN Lockout:** `verify_driver_shift_pin` requires SHA-256 hashed PINs and locks the driver after **5 consecutive failed attempts**.
- **Handover PIN Lockout:** Custody release PIN verification locks after **3 consecutive failed attempts**.

---

## 3. Multi-Tenancy & Row Level Security (RLS)

PostgreSQL RLS policies in `supabase/migrations/20261102000005_rls_policies.sql` and `20261211000001_mobile_operational_rls_and_stop_events.sql` enforce:
- **Cross-School Isolation:** `School Admin A`, `Dispatcher A`, `Driver A`, and `Parent A` cannot read or mutate students, vehicles, routes, or trips belonging to `School B`.
- **Parent-Child Isolation:** A parent can only read `students` and `trip_students` rows linked via `student_guardians`, and cannot view unrelated students on the same bus or school.
- **Account & Org Suspension Safety:** Setting `profiles.is_active = FALSE` or `organizations.status = 'SUSPENDED'` immediately revokes RLS authority even for existing JWTs.
- **Anonymous Location Lockdown:** Anonymous (`anon`) queries against `trip_live_location` return **0 rows** (`ANON_READ_ROWS = 0` verified against hosted Supabase).
- **Immutable Audit Logs:** Database triggers enforce append-only behavior on audit logs.

---

## 4. API Route Protection (`SEC-002`)

Verified via `tests/web/sec-002-api-auth.test.mjs` and `29/29` live HTTP checks:
- `/api/v1/admin/registrations`: Enforces `401` (unauthenticated), `403` (non-`SUPER_ADMIN`), `400` (invalid UUID/enum), `409` (duplicate).
- `/api/v1/institution/import`: Authenticates **before** payload parsing and enforces cross-institution isolation (`403` on unknown/foreign `schoolId`).
- `/api/v1/notifications/dispatch`: Enforces role, `eventType` enum, UUID validation, and tenant scope.
- `/api/v1/notifications/register-token` & `/api/v1/notifications/preferences`: Enforce self-ownership (`403`) and strict boolean/enum/JSON validation (`400` on malformed JSON).
- `/api/v1/telemetry`: Enforces bearer token (`401`), coordinate bounds, and speed limit (`<= 110 km/h` -> `422`).

---

## 5. Verification Status & Known Deployment Blockers

> [!IMPORTANT]
> Local verification in isolated PGlite does **not** mean a migration is active on hosted production.

| Security Control | Local / Isolated PGlite | Hosted Supabase (`kgzmxozajbpqkjxpbmtt`) |
|---|---|---|
| **Core Schema & RLS (`001`–`010`)** | **Verified** (`48/48` DB tests PASS) | Applied (verified `ANON_READ_ROWS = 0` read-only) |
| **`SEC-001` (`20261222000001_harden_phone_otp_and_shift_pin_security.sql`)** | **Verified** (`9/9` hardening tests PASS) | **NOT APPLIED — HUMAN APPROVAL REQUIRED** |
| **Scoped Display RPCs (`20261225000001_scoped_trip_display_rpcs.sql`)** | **Verified** (`48/48` DB tests PASS) | **NOT APPLIED — HUMAN APPROVAL REQUIRED** |
| **`SEC-002` Web API Hardening** | **Verified** (`29/29` live HTTP matrix PASS) | Ready for web deployment |
| **Credential Rotation** | Staging plan documented | **PENDING HUMAN ACTION** |

**What `SEC-001` & `20261225000001` Fix Locally (Pending Hosted Deployment):**
- `20261222000001`: Binds `verify_driver_shift_pin` to `auth.uid()`, adds identical `Forbidden` anti-enumeration responses, adds `exchange_completed_at` replay protection, upserts `auth.identities`, and revokes `PUBLIC`/`anon` execution.
- `20261225000001`: Adds `get_assigned_trip_display_info()` (`SECURITY DEFINER`) so Drivers see the Attendant's name and Parents see the Bus plate without weakening `profiles` or `vehicles` RLS.
