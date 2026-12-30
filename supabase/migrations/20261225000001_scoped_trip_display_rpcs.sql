-- ==============================================================================
-- SchoolRide Migration 012: Scoped Read-Only Display Info RPC for Trips
-- File: 20261225000001_scoped_trip_display_rpcs.sql
-- Status: LOCAL REMEDIATION ONLY — DO NOT APPLY TO HOSTED PRODUCTION WITHOUT APPROVAL
-- Fixes:
--   BUG-021 (P2): Driver sees generic "Bus Attendant" because profiles RLS restricts
--                 direct reads to own row.
--   BUG-029 (P3): Parent sees generic "Assigned Bus" because vehicles RLS restricts
--                 direct reads for parents.
-- Security Design:
--   Does NOT weaken profiles or vehicles RLS policies.
--   Exposes ONLY non-sensitive operational display fields (plate, type, capacity,
--   driver/attendant display names, route/school names, school desk phone) strictly
--   to authorized assigned crew, linked guardians, or school admins.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.get_assigned_trip_display_info(p_trip_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_trip RECORD;
  v_authorized BOOLEAN := FALSE;
  v_vehicle RECORD;
  v_route_name TEXT;
  v_school RECORD;
  v_driver_name TEXT;
  v_attendant_name TEXT;
BEGIN
  IF v_uid IS NULL OR p_trip_id IS NULL THEN
    RETURN jsonb_build_object('authorized', FALSE);
  END IF;

  SELECT id, school_id, route_id, vehicle_id, driver_id, attendant_id
  INTO v_trip
  FROM public.trips
  WHERE id = p_trip_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('authorized', FALSE);
  END IF;

  -- 1. Assigned driver on this trip
  IF v_trip.driver_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.drivers d
    WHERE d.id = v_trip.driver_id AND d.profile_id = v_uid
  ) THEN
    v_authorized := TRUE;
  END IF;

  -- 2. Assigned attendant on this trip
  IF NOT v_authorized AND v_trip.attendant_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.attendants a
    WHERE a.id = v_trip.attendant_id AND a.profile_id = v_uid
  ) THEN
    v_authorized := TRUE;
  END IF;

  -- 3. Guardian linked to a student on this trip OR assigned to this trip's route
  IF NOT v_authorized AND EXISTS (
    SELECT 1
    FROM public.guardians g
    JOIN public.student_guardians sg ON sg.guardian_id = g.id
    WHERE g.profile_id = v_uid
      AND (
        EXISTS (
          SELECT 1 FROM public.trip_students ts
          WHERE ts.trip_id = v_trip.id AND ts.student_id = sg.student_id
        )
        OR EXISTS (
          SELECT 1 FROM public.student_route_assignments sra
          WHERE sra.student_id = sg.student_id
            AND (sra.morning_route_id = v_trip.route_id OR sra.afternoon_route_id = v_trip.route_id)
        )
      )
  ) THEN
    v_authorized := TRUE;
  END IF;

  -- 4. Authorized school administrator for this trip's campus
  IF NOT v_authorized AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.profile_id = v_uid
      AND (
        ur.role::TEXT = 'SUPER_ADMIN'
        OR (
          ur.role::TEXT IN ('ORG_ADMIN', 'SCHOOL_ADMIN', 'DISPATCHER')
          AND (
            ur.school_id = v_trip.school_id
            OR ur.organization_id = (SELECT s.organization_id FROM public.schools s WHERE s.id = v_trip.school_id)
          )
        )
      )
  ) THEN
    v_authorized := TRUE;
  END IF;

  IF NOT v_authorized THEN
    RETURN jsonb_build_object('authorized', FALSE);
  END IF;

  SELECT plate_number, vehicle_type, passenger_capacity
  INTO v_vehicle
  FROM public.vehicles
  WHERE id = v_trip.vehicle_id
  LIMIT 1;

  SELECT name INTO v_route_name
  FROM public.routes
  WHERE id = v_trip.route_id
  LIMIT 1;

  SELECT name, contact_phone INTO v_school
  FROM public.schools
  WHERE id = v_trip.school_id
  LIMIT 1;

  SELECT p.full_name INTO v_driver_name
  FROM public.drivers d
  JOIN public.profiles p ON p.id = d.profile_id
  WHERE d.id = v_trip.driver_id
  LIMIT 1;

  SELECT p.full_name INTO v_attendant_name
  FROM public.attendants a
  JOIN public.profiles p ON p.id = a.profile_id
  WHERE a.id = v_trip.attendant_id
  LIMIT 1;

  -- Return ONLY display-safe operational metadata (never personal phone/email/PIN/tokens)
  RETURN jsonb_build_object(
    'authorized', TRUE,
    'trip_id', v_trip.id,
    'vehicle_plate', v_vehicle.plate_number,
    'vehicle_type', v_vehicle.vehicle_type,
    'vehicle_capacity', v_vehicle.passenger_capacity,
    'driver_name', v_driver_name,
    'attendant_name', v_attendant_name,
    'route_name', v_route_name,
    'school_name', v_school.name,
    'school_contact_phone', v_school.contact_phone
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_assigned_trip_display_info(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_assigned_trip_display_info(UUID) TO authenticated;
