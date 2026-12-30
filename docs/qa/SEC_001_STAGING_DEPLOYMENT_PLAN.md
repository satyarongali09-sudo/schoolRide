# SEC-001 & Scoped Display RPC — Staging & Production Deployment Plan

> **STATUS: `BLOCKED — HUMAN APPROVAL REQUIRED`**  
> Do **NOT** execute these commands against hosted production Supabase (`kgzmxozajbpqkjxpbmtt`) without explicit human authorization.

---

## 1. Migrations Pending Hosted Deployment
1. `supabase/migrations/20261222000001_harden_phone_otp_and_shift_pin_security.sql`
   - **Effect:**
     - Revokes `EXECUTE` on `public.request_phone_otp(TEXT)` and `public.verify_phone_otp(TEXT, TEXT, TEXT)` from `PUBLIC`, `anon`, and `authenticated` (restricts strictly to `service_role` Edge Functions).
     - Removes plaintext `otp_code`, `push_tokens`, `account_exists`, and `role_hint` from `request_phone_otp` return payload.
     - Blocks `verify_phone_otp` from altering credentials for privileged roles (`SUPER_ADMIN`, `ORG_ADMIN`, `SCHOOL_ADMIN`, `DISPATCHER`).
     - Hardens `verify_driver_shift_pin(TEXT, TEXT)`: removes plaintext PIN fallback (`shift_pin_hash = p_pin`), revokes `anon` execute, and enforces caller ownership (`v_profile.id = auth.uid()` when `auth.uid() IS NOT NULL`).
2. `supabase/migrations/20261225000001_scoped_trip_display_rpcs.sql`
   - **Effect:**
     - Adds read-only `public.get_assigned_trip_display_info(p_trip_id UUID)` (`SECURITY DEFINER`, `search_path = public, auth, pg_temp`).
     - Returns ONLY non-sensitive display fields (`vehicle_plate`, `vehicle_type`, `vehicle_capacity`, `driver_name`, `attendant_name`, `route_name`, `school_name`, `school_contact_phone`) to authorized assigned Driver, Attendant, linked Guardian, or `can_admin_school`.
     - Revokes `PUBLIC` and `anon` execute; grants to `authenticated` only.

---

## 2. Pre-Deployment Checklist (Staging First)
- [ ] Confirm database backup / point-in-time snapshot exists for staging & production.
- [ ] Confirm `SUPABASE_SECRET_COMPROMISED` flag in `apps/web/.env.local` has been resolved and the compromised service-role key rotated in **Supabase Dashboard -> Project Settings -> API**.
- [ ] Audit `auth.users` / `public.phone_otp_challenges` for any suspicious OTP resets prior to deployment; rotate passwords for any privileged admin accounts if previously exposed.
- [ ] Verify `supabase/functions/otp-auth/index.ts` is the hardened local version (no `otpForDeviceNotification`, no `otp` in push payload, blocks admin roles) before deploying any Edge Function.
- [ ] Confirm all local PGlite tests pass: `npm run test:db`.

---

## 3. Deployment Steps (Execute Only After Human Approval)
```powershell
# 1. Link to STAGING project first and preview diff
npx supabase link --project-ref <STAGING_PROJECT_REF>
npx supabase db push --dry-run

# 2. Apply migrations to STAGING
npx supabase db push

# 3. Verify staging probes (MUST match expected status)
#    - anon POST /rest/v1/rpc/request_phone_otp -> HTTP 401/403 (permission denied)
#    - anon POST /rest/v1/rpc/verify_phone_otp  -> HTTP 401/403 (permission denied)
#    - anon POST /rest/v1/rpc/verify_driver_shift_pin -> HTTP 401/403 (permission denied)
#    - Parent A calling get_assigned_trip_display_info(own_trip) -> authorized: true, vehicle_plate set
#    - Parent A calling get_assigned_trip_display_info(other_trip) -> authorized: false

# 4. After staging sign-off, repeat against production (kgzmxozajbpqkjxpbmtt)
npx supabase link --project-ref kgzmxozajbpqkjxpbmtt
npx supabase db push --dry-run
# Explicit human approval checkpoint before running:
npx supabase db push
```

---

## 4. Rollback Note
- **Do NOT roll back** `REVOKE EXECUTE` on `request_phone_otp` / `verify_phone_otp` to `anon` (that reopens P0 account takeover).
- If a legitimate client workflow requires OTP, route it strictly through the server-side `otp-auth` Edge Function using `service_role` + a verified SMS provider (e.g., MSG91 / Twilio / AWS SNS).
- If `get_assigned_trip_display_info` needs removal, run `DROP FUNCTION IF EXISTS public.get_assigned_trip_display_info(UUID);` — mobile clients automatically fall back safely.
