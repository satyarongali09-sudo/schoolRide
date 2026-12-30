-- ==============================================================================
-- SchoolRide Migration 010: Live Phone OTP Auth & Trip Push Token RPCs
-- File: 20261213000002_rpc_phone_otp_and_push_tokens.sql
-- Scope:
--   1. public.request_phone_otp(p_phone TEXT) — rate-limited salted SHA-256 OTP
--   2. public.verify_phone_otp(p_phone TEXT, p_otp TEXT, p_full_name TEXT) — verifies
--      OTP, provisions/updates auth.users + auth.identities + profiles, returns
--      single-use GoTrue signInWithPassword exchange secret
--   3. public.complete_phone_otp_exchange(p_challenge_id UUID) — restores prior
--      password hash or burns single-use secret immediately after JWT issuance
--   4. public.get_trip_guardian_push_tokens(p_trip_id UUID) — authorized push tokens
-- ==============================================================================

ALTER TABLE public.phone_otp_challenges
  ADD COLUMN IF NOT EXISTS user_id UUID,
  ADD COLUMN IF NOT EXISTS prev_pw_hash TEXT;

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
  v_profile RECORD;
  v_roles TEXT[];
  v_role_hint TEXT := 'NEW_PARENT';
  v_push_tokens TEXT[] := ARRAY[]::TEXT[];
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
    'ANDROID_NOTIFICATION',
    CURRENT_TIMESTAMP + INTERVAL '5 minutes'
  )
  RETURNING id INTO v_challenge_id;

  SELECT id, full_name INTO v_profile
  FROM public.profiles
  WHERE phone_number IN (v_phone, SUBSTR(v_phone, 2))
  LIMIT 1;

  IF v_profile.id IS NOT NULL THEN
    SELECT ARRAY_AGG(role::TEXT) INTO v_roles
    FROM public.user_roles
    WHERE profile_id = v_profile.id;

    IF v_roles IS NOT NULL AND ('PRIMARY_PARENT' = ANY(v_roles) OR 'SECONDARY_GUARDIAN' = ANY(v_roles)) THEN
      v_role_hint := 'PARENT';
    ELSIF v_roles IS NOT NULL AND 'DRIVER' = ANY(v_roles) THEN
      v_role_hint := 'DRIVER';
    ELSIF v_roles IS NOT NULL AND 'ATTENDANT' = ANY(v_roles) THEN
      v_role_hint := 'ATTENDANT';
    ELSE
      v_role_hint := 'PARENT';
    END IF;

    IF to_regclass('public.device_push_tokens') IS NOT NULL THEN
      SELECT COALESCE(ARRAY_AGG(device_token), ARRAY[]::TEXT[]) INTO v_push_tokens
      FROM public.device_push_tokens
      WHERE profile_id = v_profile.id AND is_active = TRUE;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'challenge_id', v_challenge_id,
    'expires_in_seconds', 300,
    'account_exists', (v_profile.id IS NOT NULL),
    'role_hint', v_role_hint,
    'otp_code', v_otp,
    'push_tokens', to_jsonb(COALESCE(v_push_tokens, ARRAY[]::TEXT[])),
    'message', '6-digit verification OTP generated.'
  );
END;
$$;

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
    UPDATE public.phone_otp_challenges
    SET consumed_at = CURRENT_TIMESTAMP
    WHERE id = v_challenge.id;
    RETURN jsonb_build_object('success', FALSE, 'message', 'Verification code expired. Request a new code.');
  END IF;

  IF v_challenge.attempts >= v_challenge.max_attempts THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Too many incorrect attempts. Request a new OTP code.');
  END IF;

  v_computed := ENCODE(sha256(CONVERT_TO(v_challenge.salt || ':' || v_otp, 'UTF8')), 'hex');
  IF v_computed <> v_challenge.otp_hash THEN
    UPDATE public.phone_otp_challenges
    SET attempts = attempts + 1
    WHERE id = v_challenge.id;
    v_remaining := GREATEST(0, v_challenge.max_attempts - (v_challenge.attempts + 1));
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', CASE
        WHEN v_remaining > 0 THEN format('Incorrect 6-digit code. %s attempt(s) remaining.', v_remaining)
        ELSE 'Verification locked for this code. Request a new OTP.'
      END
    );
  END IF;

  UPDATE public.phone_otp_challenges
  SET consumed_at = CURRENT_TIMESTAMP
  WHERE id = v_challenge.id;

  v_digits := REGEXP_REPLACE(v_phone, '[^0-9]', '', 'g');
  v_secret := ENCODE(gen_random_bytes(18), 'hex');
  v_secret_hash := crypt(v_secret, gen_salt('bf'));

  SELECT id, full_name, email
  INTO v_user_id, v_existing_name, v_email
  FROM public.profiles
  WHERE phone_number IN (v_phone, v_digits)
  LIMIT 1;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'encrypted_password'
  ) THEN
    IF v_user_id IS NULL THEN
      SELECT id, email, encrypted_password
      INTO v_user_id, v_email, v_prev_pw_hash
      FROM auth.users
      WHERE phone IN (v_phone, v_digits)
         OR raw_user_meta_data->>'phone_number' = v_phone
      LIMIT 1;
    ELSE
      SELECT email, encrypted_password
      INTO v_email, v_prev_pw_hash
      FROM auth.users
      WHERE id = v_user_id;
    END IF;

    IF v_user_id IS NULL THEN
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
        v_user_id,
        '00000000-0000-0000-0000-000000000000',
        'authenticated',
        'authenticated',
        v_email,
        v_secret_hash,
        CURRENT_TIMESTAMP,
        v_phone,
        CURRENT_TIMESTAMP,
        '', '', '', '', '', '', '', '',
        FALSE,
        FALSE,
        '{"provider":"email","providers":["email","phone"]}'::JSONB,
        jsonb_build_object('full_name', v_full_name, 'phone_number', v_phone, 'email', v_email),
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      );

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
    ELSE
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
  ELSE
    IF v_user_id IS NULL THEN
      v_is_new := TRUE;
      v_user_id := gen_random_uuid();
      v_email := format('parent.%s@users.schoolride.in', v_digits);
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
  SET user_id = v_user_id,
      prev_pw_hash = v_prev_pw_hash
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
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Authentication required');
  END IF;

  SELECT id, user_id, prev_pw_hash INTO v_ch
  FROM public.phone_otp_challenges
  WHERE id = p_challenge_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Challenge not found for caller');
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
  SET prev_pw_hash = NULL
  WHERE id = v_ch.id;

  RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_trip_guardian_push_tokens(p_trip_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tokens TEXT[] := ARRAY[]::TEXT[];
  v_authorized BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'tokens', '[]'::JSONB);
  END IF;

  IF p_trip_id IS NULL THEN
    SELECT COALESCE(ARRAY_AGG(DISTINCT device_token), ARRAY[]::TEXT[])
    INTO v_tokens
    FROM public.device_push_tokens
    WHERE profile_id = v_uid AND is_active = TRUE;

    RETURN jsonb_build_object('success', TRUE, 'tokens', to_jsonb(COALESCE(v_tokens, ARRAY[]::TEXT[])));
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.trips t
    LEFT JOIN public.drivers d ON d.id = t.driver_id
    LEFT JOIN public.attendants a ON a.id = t.attendant_id
    WHERE t.id = p_trip_id
      AND (d.profile_id = v_uid OR a.profile_id = v_uid)
  ) INTO v_authorized;

  IF NOT v_authorized THEN
    RETURN jsonb_build_object('success', FALSE, 'tokens', '[]'::JSONB, 'message', 'Forbidden');
  END IF;

  SELECT COALESCE(ARRAY_AGG(DISTINCT dpt.device_token), ARRAY[]::TEXT[])
  INTO v_tokens
  FROM public.trip_students ts
  JOIN public.student_guardians sg ON sg.student_id = ts.student_id
  JOIN public.guardians g ON g.id = sg.guardian_id
  JOIN public.device_push_tokens dpt ON dpt.profile_id = g.profile_id
  WHERE ts.trip_id = p_trip_id
    AND sg.receives_alerts = TRUE
    AND dpt.is_active = TRUE;

  RETURN jsonb_build_object('success', TRUE, 'tokens', to_jsonb(COALESCE(v_tokens, ARRAY[]::TEXT[])));
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_phone_otp(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_phone_otp(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_phone_otp_exchange(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_trip_guardian_push_tokens(UUID) TO authenticated;
