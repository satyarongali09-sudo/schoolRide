-- ==============================================================================
-- SchoolRide Migration 008: Mobile Operational RLS, Stop Events & Secure RPCs
-- File: 20261211000001_mobile_operational_rls_and_stop_events.sql
-- Scope: Attendant RLS alignment, trip_stop_arrivals, Push/Stop Notification Fan-Out,
--        Shift PIN lockout verification, Handover PIN custody RPC, SRT Student Claim
-- ==============================================================================

-- 1. Ensure future telemetry partitions never fail inserts
CREATE TABLE IF NOT EXISTS trip_location_logs_default PARTITION OF trip_location_logs DEFAULT;

-- 2. Stop Arrival Tracking Table (for live stop progression & parent alerts)
CREATE TABLE IF NOT EXISTS trip_stop_arrivals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  route_stop_id UUID NOT NULL REFERENCES route_stops(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('APPROACHING', 'ARRIVED', 'DEPARTED')),
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  resolved_address TEXT,
  recorded_by_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reached_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_trip_stop_arrival UNIQUE (trip_id, route_stop_id)
);

CREATE INDEX IF NOT EXISTS idx_trip_stop_arrivals_trip
  ON trip_stop_arrivals (trip_id, reached_at DESC);

ALTER TABLE trip_stop_arrivals ENABLE ROW LEVEL SECURITY;

GRANT ALL ON trip_stop_arrivals TO authenticated, anon;

-- 3. Additive RLS Policies for Mobile Operations (Zero impact on existing tests)

-- 3.1 Attendant Trip & Vehicle Visibility
DROP POLICY IF EXISTS attendant_trips_assigned ON trips;
CREATE POLICY attendant_trips_assigned ON trips
  FOR SELECT TO authenticated
  USING (auth.is_attendant_of_trip(id));

DROP POLICY IF EXISTS attendant_view_assigned_vehicle ON vehicles;
CREATE POLICY attendant_view_assigned_vehicle ON vehicles
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT t.vehicle_id FROM trips t
      JOIN attendants a ON a.id = t.attendant_id
      WHERE a.profile_id = auth.uid()
    )
  );

-- 3.2 Parent Scheduled Trip Visibility (so parents see today's bus & ETA before departure)
DROP POLICY IF EXISTS parent_view_assigned_trips_today ON trips;
CREATE POLICY parent_view_assigned_trips_today ON trips
  FOR SELECT TO authenticated
  USING (
    auth.is_parent_of_trip(id)
    AND status IN ('SCHEDULED'::trip_status, 'IN_PROGRESS'::trip_status, 'COMPLETED'::trip_status)
  );

-- 3.3 School Contact Visibility for Linked Parents & Assigned Crew (Support / Helpdesk)
DROP POLICY IF EXISTS school_participants_read ON schools;
CREATE POLICY school_participants_read ON schools
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT s.school_id
      FROM student_guardians sg
      JOIN guardians g ON g.id = sg.guardian_id
      JOIN students s ON s.id = sg.student_id
      WHERE g.profile_id = auth.uid()
      UNION
      SELECT t.school_id
      FROM trips t
      WHERE auth.is_driver_of_trip(t.id) OR auth.is_attendant_of_trip(t.id)
    )
  );

-- 3.4 Crew Read Trip Students & Temporary Handover Records
DROP POLICY IF EXISTS attendant_driver_read_trip_students ON trip_students;
CREATE POLICY attendant_driver_read_trip_students ON trip_students
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t
      WHERE t.id = trip_students.trip_id
        AND (auth.is_attendant_of_trip(t.id) OR auth.is_driver_of_trip(t.id))
    )
  );

DROP POLICY IF EXISTS attendant_read_handover ON temporary_handover_records;
CREATE POLICY attendant_read_handover ON temporary_handover_records
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trip_students ts
      JOIN trips t ON t.id = ts.trip_id
      WHERE ts.student_id = temporary_handover_records.student_id
        AND auth.is_attendant_of_trip(t.id)
        AND t.status IN ('SCHEDULED'::trip_status, 'IN_PROGRESS'::trip_status)
    )
  );

-- 3.5 Attendant Incident Reporting & Crew Read
DROP POLICY IF EXISTS attendant_report_incident ON incidents;
CREATE POLICY attendant_report_incident ON incidents
  FOR INSERT TO authenticated
  WITH CHECK (auth.is_attendant_of_trip(trip_id));

DROP POLICY IF EXISTS crew_read_trip_incidents ON incidents;
CREATE POLICY crew_read_trip_incidents ON incidents
  FOR SELECT TO authenticated
  USING (auth.is_driver_of_trip(trip_id) OR auth.is_attendant_of_trip(trip_id));

-- 3.6 Trip Stop Arrivals Policies
DROP POLICY IF EXISTS school_admin_stop_arrivals ON trip_stop_arrivals;
CREATE POLICY school_admin_stop_arrivals ON trip_stop_arrivals
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t
      WHERE t.id = trip_stop_arrivals.trip_id
        AND auth.can_admin_school(t.school_id)
    )
  );

DROP POLICY IF EXISTS crew_manage_stop_arrivals ON trip_stop_arrivals;
CREATE POLICY crew_manage_stop_arrivals ON trip_stop_arrivals
  FOR ALL TO authenticated
  USING (auth.is_driver_of_trip(trip_id) OR auth.is_attendant_of_trip(trip_id))
  WITH CHECK (auth.is_driver_of_trip(trip_id) OR auth.is_attendant_of_trip(trip_id));

DROP POLICY IF EXISTS parent_read_stop_arrivals ON trip_stop_arrivals;
CREATE POLICY parent_read_stop_arrivals ON trip_stop_arrivals
  FOR SELECT TO authenticated
  USING (auth.is_parent_of_trip(trip_id));

-- ==============================================================================
-- 4. Security-Definer Operational RPCs
-- ==============================================================================

-- 4.1 Driver Shift PIN Verification with 5-Failure Lockout Enforcement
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

  v_pin_hash := encode(sha256(convert_to(p_pin, 'UTF8')), 'hex');

  IF v_driver.shift_pin_hash = v_pin_hash OR v_driver.shift_pin_hash = p_pin THEN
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

-- 4.2 Single-Use Handover PIN Verification & Custody Release RPC
CREATE OR REPLACE FUNCTION public.verify_student_handover_pin(
  p_trip_id UUID,
  p_student_id UUID,
  p_entered_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_attendant_id UUID;
  v_trip RECORD;
  v_handover RECORD;
  v_student RECORD;
  v_pin_hash TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_entered_pin IS NULL OR p_entered_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('verified', FALSE, 'message', 'Handover PIN must be exactly 4 digits.');
  END IF;

  SELECT id, status INTO v_trip
  FROM public.trips
  WHERE id = p_trip_id;

  IF NOT FOUND OR v_trip.status <> 'IN_PROGRESS' THEN
    RETURN jsonb_build_object('verified', FALSE, 'message', 'Active in-progress trip required for custody handover.');
  END IF;

  IF NOT (auth.is_attendant_of_trip(p_trip_id, v_caller_id) OR auth.is_driver_of_trip(p_trip_id, v_caller_id)) THEN
    RAISE EXCEPTION 'Unauthorized: caller is not assigned crew on trip %', p_trip_id;
  END IF;

  SELECT id INTO v_attendant_id FROM public.attendants WHERE profile_id = v_caller_id LIMIT 1;

  SELECT * INTO v_handover
  FROM public.temporary_handover_records
  WHERE student_id = p_student_id
    AND authorized_date = CURRENT_DATE
    AND status = 'PENDING'
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('verified', FALSE, 'message', 'No pending handover authorization found for today.');
  END IF;

  v_pin_hash := encode(sha256(convert_to(p_entered_pin, 'UTF8')), 'hex');
  IF v_handover.pin_hash <> v_pin_hash AND v_handover.pin_hash <> p_entered_pin THEN
    RETURN jsonb_build_object('verified', FALSE, 'message', 'INVALID PIN. Do not release child. Contact parent immediately.');
  END IF;

  UPDATE public.temporary_handover_records
  SET status = 'VERIFIED',
      trip_id = p_trip_id,
      verified_by_attendant_id = v_attendant_id,
      verified_at = CURRENT_TIMESTAMP
  WHERE id = v_handover.id;

  UPDATE public.trip_students
  SET status = 'DROPPED',
      marked_by_profile_id = v_caller_id,
      marked_at = CURRENT_TIMESTAMP
  WHERE trip_id = p_trip_id AND student_id = p_student_id;

  SELECT first_name, last_name INTO v_student FROM public.students WHERE id = p_student_id;

  INSERT INTO public.notifications (recipient_profile_id, title, body, channel, delivery_status, metadata)
  SELECT
    g.profile_id,
    format('Custody Verified: %s %s', COALESCE(v_student.first_name, 'Student'), COALESCE(v_student.last_name, '')),
    format('Safely handed over to %s after 4-digit PIN verification.', v_handover.recipient_name),
    'PUSH'::public.notification_channel,
    'SENT'::public.notification_status,
    jsonb_build_object('trip_id', p_trip_id, 'student_id', p_student_id, 'event_type', 'HANDOVER_VERIFIED')
  FROM public.student_guardians sg
  JOIN public.guardians g ON g.id = sg.guardian_id
  WHERE sg.student_id = p_student_id AND sg.receives_alerts = TRUE;

  RETURN jsonb_build_object(
    'verified', TRUE,
    'recipient_name', v_handover.recipient_name,
    'custody_released_at', CURRENT_TIMESTAMP,
    'message', format('Verified! Custody released to %s.', v_handover.recipient_name)
  );
END;
$$;

-- 4.3 Stop Event Fan-Out RPC (Driver reaches stop -> Parent receives notification & arrival update)
CREATE OR REPLACE FUNCTION public.notify_stop_event(
  p_trip_id UUID,
  p_route_stop_id UUID,
  p_status TEXT,
  p_latitude NUMERIC DEFAULT NULL,
  p_longitude NUMERIC DEFAULT NULL,
  p_address TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_stop RECORD;
  v_notified_count INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_status NOT IN ('APPROACHING', 'ARRIVED', 'DEPARTED') THEN
    RAISE EXCEPTION 'Invalid stop arrival status: %', p_status;
  END IF;

  IF NOT (auth.is_driver_of_trip(p_trip_id, v_caller_id) OR auth.is_attendant_of_trip(p_trip_id, v_caller_id)) THEN
    RAISE EXCEPTION 'Unauthorized: caller is not assigned crew on trip %', p_trip_id;
  END IF;

  SELECT id, stop_name, sequence_index INTO v_stop
  FROM public.route_stops
  WHERE id = p_route_stop_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Route stop % not found', p_route_stop_id;
  END IF;

  INSERT INTO public.trip_stop_arrivals (
    trip_id,
    route_stop_id,
    status,
    latitude,
    longitude,
    resolved_address,
    recorded_by_profile_id,
    reached_at
  )
  VALUES (
    p_trip_id,
    p_route_stop_id,
    p_status,
    p_latitude,
    p_longitude,
    p_address,
    v_caller_id,
    CURRENT_TIMESTAMP
  )
  ON CONFLICT (trip_id, route_stop_id) DO UPDATE
  SET status = EXCLUDED.status,
      latitude = COALESCE(EXCLUDED.latitude, public.trip_stop_arrivals.latitude),
      longitude = COALESCE(EXCLUDED.longitude, public.trip_stop_arrivals.longitude),
      resolved_address = COALESCE(EXCLUDED.resolved_address, public.trip_stop_arrivals.resolved_address),
      recorded_by_profile_id = EXCLUDED.recorded_by_profile_id,
      reached_at = CURRENT_TIMESTAMP;

  WITH inserted AS (
    INSERT INTO public.notifications (recipient_profile_id, title, body, channel, delivery_status, metadata)
    SELECT DISTINCT ON (g.profile_id)
      g.profile_id,
      CASE
        WHEN ts.route_stop_id = p_route_stop_id AND p_status = 'ARRIVED'
          THEN format('Bus Arrived at Your Stop: %s', v_stop.stop_name)
        WHEN ts.route_stop_id = p_route_stop_id AND p_status = 'APPROACHING'
          THEN format('Bus Approaching Your Stop: %s', v_stop.stop_name)
        ELSE format('Stop #%s %s: %s', v_stop.sequence_index, INITCAP(LOWER(p_status)), v_stop.stop_name)
      END,
      CASE
        WHEN p_address IS NOT NULL AND LENGTH(TRIM(p_address)) > 0
          THEN format('School bus %s %s (%s).', LOWER(p_status), v_stop.stop_name, p_address)
        ELSE format('School bus %s Stop #%s (%s).', LOWER(p_status), v_stop.sequence_index, v_stop.stop_name)
      END,
      'PUSH'::public.notification_channel,
      'SENT'::public.notification_status,
      jsonb_build_object(
        'trip_id', p_trip_id,
        'route_stop_id', p_route_stop_id,
        'stop_name', v_stop.stop_name,
        'stop_sequence', v_stop.sequence_index,
        'status', p_status,
        'is_assigned_stop', (ts.route_stop_id = p_route_stop_id)
      )
    FROM public.trip_students ts
    JOIN public.student_guardians sg ON sg.student_id = ts.student_id
    JOIN public.guardians g ON g.id = sg.guardian_id
    WHERE ts.trip_id = p_trip_id
      AND sg.receives_alerts = TRUE
    ORDER BY g.profile_id, (ts.route_stop_id = p_route_stop_id) DESC
    RETURNING id
  )
  SELECT COUNT(*) INTO v_notified_count FROM inserted;

  RETURN jsonb_build_object(
    'success', TRUE,
    'trip_id', p_trip_id,
    'route_stop_id', p_route_stop_id,
    'status', p_status,
    'notified_parents', v_notified_count
  );
END;
$$;

-- 4.4 Parent Student Claim via Admission Number + School Registration Token (SRT)
CREATE OR REPLACE FUNCTION public.claim_student_with_token(
  p_admission_number TEXT,
  p_registration_token TEXT,
  p_relationship public.guardian_relationship DEFAULT 'MOTHER'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_student RECORD;
  v_school RECORD;
  v_guardian_id UUID;
  v_token_hash TEXT;
BEGIN
  IF v_caller_id IS NULL OR NOT auth.is_account_active(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Active authenticated session required.');
  END IF;

  SELECT * INTO v_student
  FROM public.students
  WHERE LOWER(admission_number) = LOWER(TRIM(p_admission_number))
    AND status = 'ACTIVE'
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'No active student found with that admission number.');
  END IF;

  v_token_hash := encode(sha256(convert_to(TRIM(p_registration_token), 'UTF8')), 'hex');
  IF v_student.registration_token_hash IS NULL
     OR (v_student.registration_token_hash <> v_token_hash AND v_student.registration_token_hash <> TRIM(p_registration_token)) THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Invalid school registration token.');
  END IF;

  IF v_student.token_expires_at IS NOT NULL AND v_student.token_expires_at < CURRENT_TIMESTAMP THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Registration token has expired. Request a new token from school.');
  END IF;

  SELECT id, organization_id, name INTO v_school
  FROM public.schools
  WHERE id = v_student.school_id;

  INSERT INTO public.guardians (profile_id, is_legal_guardian)
  VALUES (v_caller_id, TRUE)
  ON CONFLICT (profile_id) DO UPDATE SET is_legal_guardian = TRUE
  RETURNING id INTO v_guardian_id;

  INSERT INTO public.student_guardians (student_id, guardian_id, relationship_type, is_primary, receives_alerts, can_authorize_pickup)
  VALUES (v_student.id, v_guardian_id, p_relationship, FALSE, TRUE, TRUE)
  ON CONFLICT (student_id, guardian_id) DO NOTHING;

  INSERT INTO public.user_roles (profile_id, organization_id, school_id, role)
  VALUES (v_caller_id, v_school.organization_id, v_school.id, 'PRIMARY_PARENT'::public.role_type)
  ON CONFLICT (profile_id, organization_id, role) DO NOTHING;

  RETURN jsonb_build_object(
    'success', TRUE,
    'student', jsonb_build_object(
      'id', v_student.id,
      'first_name', v_student.first_name,
      'last_name', v_student.last_name,
      'grade', v_student.grade,
      'section', v_student.section,
      'school_name', v_school.name
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_driver_shift_pin(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_student_handover_pin(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.notify_stop_event(UUID, UUID, TEXT, NUMERIC, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_with_token(TEXT, TEXT, public.guardian_relationship) TO authenticated;
