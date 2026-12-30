-- ==============================================================================
-- SchoolRide Migration 011: Security Hardening for Phone OTP & Shift PIN RPCs
-- File: 20261222000001_harden_phone_otp_and_shift_pin_security.sql
-- Status: LOCAL REMEDIATION ONLY — DO NOT APPLY TO HOSTED PRODUCTION WITHOUT APPROVAL
-- Fixes:
--   SEC-001 (P0): Revokes anon/authenticated EXECUTE on request_phone_otp and
--                 verify_phone_otp (restricts to service_role Edge Functions only),
--                 strips plaintext otp_code/push_tokens/account_exists/role_hint
--                 from request_phone_otp response, and blocks privileged admin
--                 account takeover via phone OTP.
--   SEC-005 (P1): Removes plaintext PIN fallback in verify_driver_shift_pin
--                 and requires an authenticated caller matching the profile
--                 when unlocking a shared-device session (no unauth profile_id leak).
-- ==============================================================================

-- 1. Harden request_phone_otp: never return plaintext OTP, push tokens, or role enumeration
CREATE OR REPLACE FUNCTION public.request_phone_otp(p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_cleaned TEXT := REGEXP_REPLACE(TRIM(COALESCE(p_phone, '')), '[\s\-()]', '', 'g');
  v_phone TEXT;
  v_recent_count INT;
  v_latest_created TIMESTAMPTZ;
  v_wait_sec INT;
  v_otp TEXT;
  v_salt TEXT;
  v_hash TEXT;
  v_challenge_id UUID;
BEGIN
  IF v_cleaned ~ '^[6-9][0-9]{9}$' THEN
    v_phone := '+91' || v_cleaned;
  ELSIF v_cleaned ~ '^91[6-9][0-9]{9}$' THEN
    v_phone := '+' || v_cleaned;
  ELSE
    v_phone := v_cleaned;
  END IF;

  IF v_phone !~ '^\+91[6-9][0-9]{9}$' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', 'Please enter a valid 10-digit Indian mobile number (+91).'
    );
  END IF;

  SELECT COUNT(*), MAX(created_at)
  INTO v_recent_count, v_latest_created
  FROM public.phone_otp_challenges
  WHERE phone_number = v_phone
    AND created_at >= CURRENT_TIMESTAMP - INTERVAL '15 minutes';

  IF v_latest_created IS NOT NULL AND v_latest_created > CURRENT_TIMESTAMP - INTERVAL '25 seconds' THEN
    v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_latest_created + INTERVAL '25 seconds') - CURRENT_TIMESTAMP)))::INT);
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', format('Please wait %ss before requesting another OTP code.', v_wait_sec)
    );
  END IF;

  IF v_recent_count >= 5 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', 'Too many OTP requests in 15 minutes. Please wait a few minutes.'
    );
  END IF;

  v_otp := LPAD(((ABS(('x' || ENCODE(gen_random_bytes(4), 'hex'))::BIT(32)::INT)::BIGINT % 900000) + 100000)::TEXT, 6, '0');
  v_salt := ENCODE(gen_random_bytes(12), 'hex');
  v_hash := ENCODE(sha256(CONVERT_TO(v_salt || ':' || v_otp, 'UTF8')), 'hex');

  UPDATE public.phone_otp_challenges
  SET consumed_at = CURRENT_TIMESTAMP
  WHERE phone_number = v_phone
    AND consumed_at IS NULL;

  INSERT INTO public.phone_otp_challenges (
    phone_number,
    otp_hash,
    salt,
    delivery_channel,
    expires_at
  )
  VALUES (
    v_phone,
    v_hash,
    v_salt,
    'SERVER_DISPATCHED',
    CURRENT_TIMESTAMP + INTERVAL '5 minutes'
  )
  RETURNING id INTO v_challenge_id;

  -- SECURITY: NEVER return otp_code, push_tokens, account_exists, or role_hint to client.
  -- Server-side trusted Edge Function (service_role) handles out-of-band SMS/push delivery.
  RETURN jsonb_build_object(
    'success', TRUE,
    'challenge_id', v_challenge_id,
    'expires_in_seconds', 300,
    'message', 'If eligible, a 6-digit verification code has been dispatched.'
  );
END;
$$;

-- 2. Harden verify_phone_otp: prevent takeover of privileged admin roles
CREATE OR REPLACE FUNCTION public.verify_phone_otp(
  p_phone TEXT,
  p_otp TEXT,
  p_full_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
  v_cleaned TEXT := REGEXP_REPLACE(TRIM(COALESCE(p_phone, '')), '[\s\-()]', '', 'g');
  v_phone TEXT;
  v_otp TEXT := TRIM(COALESCE(p_otp, ''));
  v_full_name TEXT := TRIM(COALESCE(p_full_name, ''));
  v_challenge RECORD;
  v_computed TEXT;
  v_remaining INT;
  v_user_id UUID;
  v_email TEXT;
  v_prev_pw_hash TEXT;
  v_existing_name TEXT;
  v_secret TEXT;
  v_secret_hash TEXT;
  v_is_new BOOLEAN := FALSE;
  v_digits TEXT;
  v_is_privileged BOOLEAN := FALSE;
BEGIN
  IF v_cleaned ~ '^[6-9][0-9]{9}$' THEN
    v_phone := '+91' || v_cleaned;
  ELSIF v_cleaned ~ '^91[6-9][0-9]{9}$' THEN
    v_phone := '+' || v_cleaned;
  ELSE
    v_phone := v_cleaned;
  END IF;

  IF v_phone !~ '^\+91[6-9][0-9]{9}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Invalid phone number format.');
  END IF;

  IF v_otp !~ '^[0-9]{6}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'OTP must be exactly 6 digits.');
  END IF;

  SELECT id, otp_hash, salt, attempts, max_attempts, expires_at
  INTO v_challenge
  FROM public.phone_otp_challenges
  WHERE phone_number = v_phone
    AND consumed_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'No active OTP challenge found. Request a new code.');
  END IF;

  IF v_challenge.expires_at < CURRENT_TIMESTAMP THEN
    UPDATE public.phone_otp_challenges SET consumed_at = CURRENT_TIMESTAMP WHERE id = v_challenge.id;
    RETURN jsonb_build_object('success', FALSE, 'message', 'Verification code expired. Request a new code.');
  END IF;

  IF v_challenge.attempts >= v_challenge.max_attempts THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Too many incorrect attempts. Request a new OTP code.');
  END IF;

  v_computed := ENCODE(sha256(CONVERT_TO(v_challenge.salt || ':' || v_otp, 'UTF8')), 'hex');
  IF v_computed <> v_challenge.otp_hash THEN
    UPDATE public.phone_otp_challenges SET attempts = attempts + 1 WHERE id = v_challenge.id;
    v_remaining := GREATEST(0, v_challenge.max_attempts - (v_challenge.attempts + 1));
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', CASE
        WHEN v_remaining > 0 THEN format('Incorrect 6-digit code. %s attempt(s) remaining.', v_remaining)
        ELSE 'Verification locked for this code. Request a new OTP.'
      END
    );
  END IF;

  v_digits := REGEXP_REPLACE(v_phone, '[^0-9]', '', 'g');
  SELECT id, full_name, email
  INTO v_user_id, v_existing_name, v_email
  FROM public.profiles
  WHERE phone_number IN (v_phone, v_digits)
  LIMIT 1;

  -- Block password/session takeover of privileged admin accounts via phone OTP
  IF v_user_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE profile_id = v_user_id
        AND role::TEXT IN ('SUPER_ADMIN', 'ORG_ADMIN', 'SCHOOL_ADMIN', 'DISPATCHER')
    ) INTO v_is_privileged;

    IF v_is_privileged THEN
      UPDATE public.phone_otp_challenges SET consumed_at = CURRENT_TIMESTAMP WHERE id = v_challenge.id;
      RETURN jsonb_build_object(
        'success', FALSE,
        'message', 'Administrator accounts must sign in with email and password.'
      );
    END IF;
  END IF;

  UPDATE public.phone_otp_challenges SET consumed_at = CURRENT_TIMESTAMP WHERE id = v_challenge.id;

  v_secret := ENCODE(gen_random_bytes(18), 'hex');
  v_secret_hash := crypt(v_secret, gen_salt('bf'));

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'encrypted_password'
  ) THEN
    IF v_user_id IS NOT NULL THEN
      SELECT email, encrypted_password INTO v_email, v_prev_pw_hash
      FROM auth.users WHERE id = v_user_id;
      IF v_email IS NULL OR LENGTH(TRIM(v_email)) = 0 THEN
        v_email := format('parent.%s@users.schoolride.in', v_digits);
      END IF;
      IF v_email LIKE '%@users.schoolride.in' THEN
        v_prev_pw_hash := NULL;
      END IF;
      UPDATE auth.users
      SET email = v_email,
          email_confirmed_at = COALESCE(email_confirmed_at, CURRENT_TIMESTAMP),
          phone = v_phone,
          phone_confirmed_at = COALESCE(phone_confirmed_at, CURRENT_TIMESTAMP),
          encrypted_password = v_secret_hash,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = v_user_id;
    ELSE
      v_is_new := TRUE;
      v_user_id := gen_random_uuid();
      v_email := format('parent.%s@users.schoolride.in', v_digits);
      IF LENGTH(v_full_name) < 2 THEN
        v_full_name := 'SchoolRide Parent';
      END IF;
      INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
        phone, phone_confirmed_at, confirmation_token, recovery_token, email_change,
        email_change_token_new, phone_change, phone_change_token, email_change_token_current,
        reauthentication_token, is_sso_user, is_anonymous, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at
      )
      VALUES (
        v_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        v_email, v_secret_hash, CURRENT_TIMESTAMP, v_phone, CURRENT_TIMESTAMP,
        '', '', '', '', '', '', '', '', FALSE, FALSE,
        '{"provider":"email","providers":["email","phone"]}'::JSONB,
        jsonb_build_object('full_name', v_full_name, 'phone_number', v_phone, 'email', v_email),
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      );
    END IF;

    IF to_regclass('auth.identities') IS NOT NULL THEN
      INSERT INTO auth.identities (
        provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
      )
      VALUES (
        v_user_id::TEXT,
        v_user_id,
        jsonb_build_object('sub', v_user_id::TEXT, 'email', v_email, 'email_verified', TRUE, 'phone_verified', TRUE),
        'email',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  IF LENGTH(v_full_name) < 2 THEN
    v_full_name := COALESCE(NULLIF(TRIM(v_existing_name), ''), 'SchoolRide Parent');
  END IF;

  INSERT INTO public.profiles (id, phone_number, full_name, email, is_phone_verified, is_active)
  VALUES (v_user_id, v_phone, v_full_name, v_email, TRUE, TRUE)
  ON CONFLICT (id) DO UPDATE SET
    phone_number = EXCLUDED.phone_number,
    full_name = CASE
      WHEN LENGTH(TRIM(p_full_name)) >= 2 THEN TRIM(p_full_name)
      ELSE public.profiles.full_name
    END,
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    is_phone_verified = TRUE,
    updated_at = CURRENT_TIMESTAMP;

  UPDATE public.phone_otp_challenges
  SET user_id = v_user_id, prev_pw_hash = v_prev_pw_hash
  WHERE id = v_challenge.id;

  RETURN jsonb_build_object(
    'success', TRUE,
    'challenge_id', v_challenge.id,
    'user_id', v_user_id,
    'email', v_email,
    'session_secret', v_secret,
    'is_new_user', v_is_new,
    'message', 'OTP verified.'
  );
END;
$$;

-- 3. Restrict direct RPC execution: MUST be invoked server-side via service_role only
REVOKE ALL ON FUNCTION public.request_phone_otp(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.verify_phone_otp(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.request_phone_otp(TEXT) TO service_role;
    GRANT EXECUTE ON FUNCTION public.verify_phone_otp(TEXT, TEXT, TEXT) TO service_role;
  END IF;
END $$;

-- 4. Harden verify_driver_shift_pin: remove plaintext PIN comparison fallback
CREATE OR REPLACE FUNCTION public.verify_driver_shift_pin(
  p_phone TEXT,
  p_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_profile RECORD;
  v_driver RECORD;
  v_pin_hash TEXT;
  v_failures INT;
BEGIN
  IF p_pin IS NULL OR p_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', FALSE,
      'attempts_remaining', NULL,
      'message', 'Shift PIN must be exactly 4 digits.'
    );
  END IF;

  SELECT id, full_name, phone_number, is_active
  INTO v_profile
  FROM public.profiles
  WHERE phone_number = p_phone
  LIMIT 1;

  -- Prevent an authenticated user from attempting/locking out or enumerating another driver's phone
  IF auth.uid() IS NOT NULL AND NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', FALSE,
      'attempts_remaining', NULL,
      'message', 'Forbidden: Shift PIN unlock is permitted only for your own signed-in account.'
    );
  END IF;

  IF auth.uid() IS NOT NULL AND v_profile.id <> auth.uid() THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', FALSE,
      'attempts_remaining', NULL,
      'message', 'Forbidden: Shift PIN unlock is permitted only for your own signed-in account.'
    );
  END IF;

  IF NOT FOUND OR NOT v_profile.is_active THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', FALSE,
      'attempts_remaining', NULL,
      'message', 'No active driver profile found for this mobile number.'
    );
  END IF;

  SELECT id, shift_pin_hash, consecutive_pin_failures, is_locked, verification_status
  INTO v_driver
  FROM public.drivers
  WHERE profile_id = v_profile.id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', FALSE,
      'attempts_remaining', NULL,
      'message', 'Driver credentials are not configured for this account.'
    );
  END IF;

  IF v_driver.verification_status <> 'APPROVED' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', FALSE,
      'attempts_remaining', NULL,
      'message', 'Driver account is pending institutional approval.'
    );
  END IF;

  IF v_driver.is_locked THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', TRUE,
      'attempts_remaining', 0,
      'message', 'Account locked after 5 failed PIN attempts. Contact school dispatch.'
    );
  END IF;

  -- Strictly compare SHA-256 hash only (no plaintext fallback)
  v_pin_hash := encode(sha256(convert_to(p_pin, 'UTF8')), 'hex');

  IF v_driver.shift_pin_hash = v_pin_hash THEN
    UPDATE public.drivers
    SET consecutive_pin_failures = 0,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = v_driver.id;

    RETURN jsonb_build_object(
      'success', TRUE,
      'locked', FALSE,
      'attempts_remaining', 5,
      'profile_id', v_profile.id,
      'driver_id', v_driver.id,
      'full_name', v_profile.full_name,
      'message', 'Shift PIN verified.'
    );
  ELSE
    v_failures := v_driver.consecutive_pin_failures + 1;
    UPDATE public.drivers
    SET consecutive_pin_failures = v_failures,
        is_locked = (v_failures >= 5),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = v_driver.id;

    RETURN jsonb_build_object(
      'success', FALSE,
      'locked', (v_failures >= 5),
      'attempts_remaining', GREATEST(0, 5 - v_failures),
      'message', CASE
        WHEN v_failures >= 5 THEN 'Account locked after 5 consecutive failed PIN attempts. Contact school dispatch.'
        ELSE format('Incorrect 4-digit Shift PIN. %s attempt(s) remaining before lock.', 5 - v_failures)
      END
    );
  END IF;
END;
$$;

-- Restrict verify_driver_shift_pin to authenticated sessions only (prevents unauth brute-force DoS/lockout)
REVOKE ALL ON FUNCTION public.verify_driver_shift_pin(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_driver_shift_pin(TEXT, TEXT) TO authenticated;

-- 5. Harden complete_phone_otp_exchange against replay clobbering & tighten PUBLIC/anon grants
ALTER TABLE public.phone_otp_challenges
  ADD COLUMN IF NOT EXISTS exchange_completed_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.complete_phone_otp_exchange(p_challenge_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ch RECORD;
  v_next_hash TEXT;
BEGIN
  IF v_uid IS NULL OR p_challenge_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Authentication required');
  END IF;

  SELECT id, user_id, prev_pw_hash, exchange_completed_at INTO v_ch
  FROM public.phone_otp_challenges
  WHERE id = p_challenge_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Challenge not found for caller');
  END IF;

  -- Idempotent replay protection: never clobber a restored password on duplicate exchange call
  IF v_ch.exchange_completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', TRUE, 'already_completed', TRUE);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'encrypted_password'
  ) THEN
    IF v_ch.prev_pw_hash IS NOT NULL THEN
      UPDATE auth.users
      SET encrypted_password = v_ch.prev_pw_hash,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = v_uid;
    ELSE
      v_next_hash := crypt(ENCODE(gen_random_bytes(24), 'hex'), gen_salt('bf'));
      UPDATE auth.users
      SET encrypted_password = v_next_hash,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = v_uid;
    END IF;
  END IF;

  UPDATE public.phone_otp_challenges
  SET prev_pw_hash = NULL,
      exchange_completed_at = CURRENT_TIMESTAMP
  WHERE id = v_ch.id;

  RETURN jsonb_build_object('success', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.complete_phone_otp_exchange(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_phone_otp_exchange(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.get_trip_guardian_push_tokens(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_trip_guardian_push_tokens(UUID) TO authenticated;
