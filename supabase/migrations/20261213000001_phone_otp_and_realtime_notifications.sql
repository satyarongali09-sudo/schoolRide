-- ==============================================================================
-- SchoolRide Migration 009: Phone OTP Challenges, Profile Sync & Realtime Push Fan-Out
-- File: 20261213000001_phone_otp_and_realtime_notifications.sql
-- Scope:
--   1. public.phone_otp_challenges (service-role-only salted SHA-256 OTP store)
--   2. Safe handle_new_auth_user() fallback phone uniqueness & name sync
--   3. public.update_my_profile(p_full_name TEXT) RPC for parent onboarding
--   4. Custody, Trip-Start, and SOS Notification fan-out triggers -> public.notifications
--   5. Realtime publication registration for live parent & crew sync
-- ==============================================================================

-- 1. Phone OTP Challenge Store (Accessed strictly via Edge Functions with service_role)
CREATE TABLE IF NOT EXISTS public.phone_otp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number VARCHAR(20) NOT NULL,
  otp_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  delivery_channel VARCHAR(40) NOT NULL DEFAULT 'ANDROID_NOTIFICATION',
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_phone_otp_challenges_phone_created
  ON public.phone_otp_challenges (phone_number, created_at DESC);

ALTER TABLE public.phone_otp_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.phone_otp_challenges FROM anon, authenticated;

-- 2. Harden auth.users -> public.profiles sync trigger against NULL/synthetic phone collisions
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
DECLARE
  v_phone VARCHAR(20);
  v_full_name VARCHAR(255);
  v_email VARCHAR(255);
  v_phone_verified BOOLEAN;
  v_json JSONB;
BEGIN
  v_json := to_jsonb(NEW);
  v_phone := COALESCE(
    NULLIF(TRIM(v_json->>'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'phone_number'), ''),
    '+919' || LPAD(((ABS(('x' || SUBSTR(REPLACE(NEW.id::TEXT, '-', ''), 1, 8))::BIT(32)::INT)::BIGINT) % 900000000 + 100000000)::TEXT, 9, '0')
  );
  IF v_phone !~ '^\+91[6-9][0-9]{9}$' THEN
    v_phone := '+919' || LPAD(((ABS(('x' || SUBSTR(REPLACE(NEW.id::TEXT, '-', ''), 1, 8))::BIT(32)::INT)::BIGINT) % 900000000 + 100000000)::TEXT, 9, '0');
  END IF;
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    'SchoolRide User'
  );
  v_email := COALESCE(NEW.raw_user_meta_data->>'email', v_json->>'email', NULL);
  v_phone_verified := (v_json->>'phone_confirmed_at' IS NOT NULL);

  INSERT INTO public.profiles (id, phone_number, full_name, email, is_phone_verified, is_active)
  VALUES (NEW.id, v_phone, v_full_name, v_email, v_phone_verified, TRUE)
  ON CONFLICT (id) DO UPDATE
  SET
    phone_number = CASE
      WHEN NULLIF(TRIM(v_json->>'phone'), '') IS NOT NULL AND (v_json->>'phone') ~ '^\+91[6-9][0-9]{9}$'
        THEN v_json->>'phone'
      ELSE public.profiles.phone_number
    END,
    full_name = CASE
      WHEN NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), '') IS NOT NULL
        THEN TRIM(NEW.raw_user_meta_data->>'full_name')
      ELSE public.profiles.full_name
    END,
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    is_phone_verified = (public.profiles.is_phone_verified OR EXCLUDED.is_phone_verified),
    updated_at = CURRENT_TIMESTAMP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, pg_temp;

-- 3. Authenticated Parent/User Profile Update RPC
CREATE OR REPLACE FUNCTION public.update_my_profile(p_full_name TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean_name TEXT := TRIM(COALESCE(p_full_name, ''));
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = v_uid AND is_active = TRUE
  ) THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Active authenticated session required.');
  END IF;

  IF LENGTH(v_clean_name) < 2 OR LENGTH(v_clean_name) > 120 THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Full name must be between 2 and 120 characters.');
  END IF;

  UPDATE public.profiles
  SET full_name = v_clean_name,
      updated_at = CURRENT_TIMESTAMP
  WHERE id = v_uid;

  RETURN jsonb_build_object('success', TRUE, 'full_name', v_clean_name);
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_my_profile(TEXT) TO authenticated;

-- 4. Automated Custody Notification Fan-Out (Boarding / Drop-off / No-Show / Absent)
CREATE OR REPLACE FUNCTION public.fn_notify_parent_on_custody_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_student RECORD;
  v_title TEXT;
  v_body TEXT;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status NOT IN ('BOARDED', 'DROPPED', 'NO_SHOW', 'ABSENT') THEN
    RETURN NEW;
  END IF;

  SELECT first_name, last_name INTO v_student
  FROM public.students
  WHERE id = NEW.student_id;

  IF NEW.status = 'BOARDED' THEN
    v_title := format('Boarded Bus: %s %s', COALESCE(v_student.first_name, 'Student'), COALESCE(v_student.last_name, ''));
    v_body := 'Your child has safely boarded the school bus and attendance is recorded.';
  ELSIF NEW.status = 'DROPPED' THEN
    v_title := format('Safe Drop-Off: %s %s', COALESCE(v_student.first_name, 'Student'), COALESCE(v_student.last_name, ''));
    v_body := 'Your child has been safely dropped off and released from bus custody.';
  ELSIF NEW.status = 'NO_SHOW' THEN
    v_title := format('No-Show Alert: %s %s', COALESCE(v_student.first_name, 'Student'), COALESCE(v_student.last_name, ''));
    v_body := 'The bus crew completed the 90-second curbside wait protocol and departed the stop.';
  ELSE
    v_title := format('Marked Absent: %s %s', COALESCE(v_student.first_name, 'Student'), COALESCE(v_student.last_name, ''));
    v_body := 'Student attendance updated to Absent on the bus manifest.';
  END IF;

  INSERT INTO public.notifications (recipient_profile_id, title, body, channel, delivery_status, metadata)
  SELECT DISTINCT
    g.profile_id,
    TRIM(v_title),
    v_body,
    'PUSH'::public.notification_channel,
    'SENT'::public.notification_status,
    jsonb_build_object(
      'trip_id', NEW.trip_id,
      'student_id', NEW.student_id,
      'boarding_status', NEW.status::TEXT,
      'event_type', CASE
        WHEN NEW.status = 'BOARDED' THEN 'STUDENT_BOARDED'
        WHEN NEW.status = 'DROPPED' THEN 'STUDENT_DROPPED'
        ELSE 'CUSTODY_ALERT'
      END
    )
  FROM public.student_guardians sg
  JOIN public.guardians g ON g.id = sg.guardian_id
  WHERE sg.student_id = NEW.student_id
    AND sg.receives_alerts = TRUE;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_parent_on_custody_change ON public.trip_students;
CREATE TRIGGER trg_notify_parent_on_custody_change
  AFTER UPDATE OF status ON public.trip_students
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_notify_parent_on_custody_change();

-- 5. Automated Trip Start Notification Fan-Out
CREATE OR REPLACE FUNCTION public.fn_notify_parents_on_trip_start()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_route_name TEXT;
  v_plate TEXT;
BEGIN
  IF OLD.status = 'SCHEDULED' AND NEW.status = 'IN_PROGRESS' THEN
    SELECT name INTO v_route_name FROM public.routes WHERE id = NEW.route_id;
    SELECT plate_number INTO v_plate FROM public.vehicles WHERE id = NEW.vehicle_id;

    INSERT INTO public.notifications (recipient_profile_id, title, body, channel, delivery_status, metadata)
    SELECT DISTINCT
      g.profile_id,
      format('Bus Departed: %s', COALESCE(v_plate, 'School Bus')),
      format('%s (%s) has started the %s trip. Live GPS tracking is now active.',
        COALESCE(v_route_name, 'Assigned Route'),
        COALESCE(v_plate, 'Bus'),
        LOWER(NEW.session_type::TEXT)
      ),
      'PUSH'::public.notification_channel,
      'SENT'::public.notification_status,
      jsonb_build_object(
        'trip_id', NEW.id,
        'route_id', NEW.route_id,
        'event_type', 'TRIP_STARTED'
      )
    FROM public.trip_students ts
    JOIN public.student_guardians sg ON sg.student_id = ts.student_id
    JOIN public.guardians g ON g.id = sg.guardian_id
    WHERE ts.trip_id = NEW.id
      AND sg.receives_alerts = TRUE;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_parents_on_trip_start ON public.trips;
CREATE TRIGGER trg_notify_parents_on_trip_start
  AFTER UPDATE OF status ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_notify_parents_on_trip_start();

-- 6. Automated SOS / Emergency Incident Notification Fan-Out
CREATE OR REPLACE FUNCTION public.fn_notify_parents_on_sos_incident()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF NEW.category IN ('SOS', 'ACCIDENT', 'MEDICAL_EMERGENCY') OR NEW.severity = 'CRITICAL' THEN
    INSERT INTO public.notifications (recipient_profile_id, title, body, channel, delivery_status, metadata)
    SELECT DISTINCT
      g.profile_id,
      format('URGENT %s Alert', REPLACE(NEW.category::TEXT, '_', ' ')),
      COALESCE(NEW.description, 'School bus emergency alert raised. Transport control has been notified.'),
      'PUSH'::public.notification_channel,
      'SENT'::public.notification_status,
      jsonb_build_object(
        'trip_id', NEW.trip_id,
        'incident_id', NEW.id,
        'category', NEW.category::TEXT,
        'severity', NEW.severity::TEXT,
        'event_type', 'EMERGENCY_SOS'
      )
    FROM public.trip_students ts
    JOIN public.student_guardians sg ON sg.student_id = ts.student_id
    JOIN public.guardians g ON g.id = sg.guardian_id
    WHERE ts.trip_id = NEW.trip_id
      AND sg.receives_alerts = TRUE;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_parents_on_sos_incident ON public.incidents;
CREATE TRIGGER trg_notify_parents_on_sos_incident
  AFTER INSERT ON public.incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_notify_parents_on_sos_incident();

-- 7. Register live operational tables with Supabase Realtime publication (when present)
DO $$
DECLARE
  v_table TEXT;
  v_tables TEXT[] := ARRAY[
    'notifications',
    'trip_live_location',
    'trip_stop_arrivals',
    'trip_students',
    'trips'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      EXCEPTION
        WHEN duplicate_object THEN NULL;
        WHEN undefined_table THEN NULL;
      END;
    END LOOP;
  END IF;
END $$;
