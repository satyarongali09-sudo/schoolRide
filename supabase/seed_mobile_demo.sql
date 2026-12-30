-- ==============================================================================
-- SchoolRide Demo Seed Script (DPS Madhapur Campus — Route 101 Morning Express)
-- Run in Supabase SQL Editor after restoring the SchoolRide project.
-- Idempotent: safe to re-run without duplicating rows.
-- ==============================================================================

DO $$
DECLARE
  v_org_id UUID := 'a0000000-0000-4000-8000-000000000001';
  v_school_id UUID := 'b0000000-0000-4000-8000-000000000001';
  v_vehicle_id UUID := 'c0000000-0000-4000-8000-000000000001';
  v_route_id UUID := 'd0000000-0000-4000-8000-000000000001';
  v_stop1_id UUID := 'e0000000-0000-4000-8000-000000000001';
  v_stop2_id UUID := 'e0000000-0000-4000-8000-000000000002';
  v_stop3_id UUID := 'e0000000-0000-4000-8000-000000000003';
  v_stop4_id UUID := 'e0000000-0000-4000-8000-000000000004';
  v_driver_uid UUID := '10000000-0000-4000-8000-000000000001';
  v_attendant_uid UUID := '10000000-0000-4000-8000-000000000002';
  v_parent_uid UUID := '10000000-0000-4000-8000-000000000003';
  v_multi_uid UUID := '10000000-0000-4000-8000-000000000004';
  v_driver_id UUID := '20000000-0000-4000-8000-000000000001';
  v_attendant_id UUID := '20000000-0000-4000-8000-000000000002';
  v_guardian_id UUID := '20000000-0000-4000-8000-000000000003';
  v_student1_id UUID := '30000000-0000-4000-8000-000000000001';
  v_student2_id UUID := '30000000-0000-4000-8000-000000000002';
  v_student3_id UUID := '30000000-0000-4000-8000-000000000003';
  v_trip_id UUID := '40000000-0000-4000-8000-000000000001';
BEGIN
  -- 1. Organization & School
  INSERT INTO public.organizations (id, name, slug, org_type, status)
  VALUES (v_org_id, 'Delhi Public School Society Hyderabad', 'dps-hyderabad', 'SCHOOL', 'ACTIVE')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.schools (id, organization_id, name, code, latitude, longitude, geofence_radius_meters, contact_phone, address)
  VALUES (v_school_id, v_org_id, 'DPS Madhapur Campus', 'DPS-MDP-01', 17.4485000, 78.3908000, 200, '+914023114455', 'Madhapur, Jubilee Hills Corridor, Hyderabad')
  ON CONFLICT (id) DO NOTHING;

  -- 2. Auth Users (Email+Password free dev credentials: SchoolRide@2026)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    VALUES
      (v_driver_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'driver@schoolride.in', crypt('SchoolRide@2026', gen_salt('bf')), CURRENT_TIMESTAMP, '+919877770001', CURRENT_TIMESTAMP, '{"provider":"email","providers":["email","phone"]}'::jsonb, '{"full_name":"Ramesh Kumar","phone_number":"+919877770001"}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
      (v_attendant_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'attendant@schoolride.in', crypt('SchoolRide@2026', gen_salt('bf')), CURRENT_TIMESTAMP, '+919877770002', CURRENT_TIMESTAMP, '{"provider":"email","providers":["email","phone"]}'::jsonb, '{"full_name":"Lakshmi Devi","phone_number":"+919877770002"}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
      (v_parent_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'parent@schoolride.in', crypt('SchoolRide@2026', gen_salt('bf')), CURRENT_TIMESTAMP, '+919876543210', CURRENT_TIMESTAMP, '{"provider":"email","providers":["email","phone"]}'::jsonb, '{"full_name":"Sunita Sharma","phone_number":"+919876543210"}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
      (v_multi_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ramesh.multi@schoolride.in', crypt('SchoolRide@2026', gen_salt('bf')), CURRENT_TIMESTAMP, '+919877770009', CURRENT_TIMESTAMP, '{"provider":"email","providers":["email","phone"]}'::jsonb, '{"full_name":"Ramesh Sharma","phone_number":"+919877770009"}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- 3. Profiles & Roles
  INSERT INTO public.profiles (id, phone_number, full_name, is_phone_verified, is_active)
  VALUES
    (v_driver_uid, '+919877770001', 'Ramesh Kumar', TRUE, TRUE),
    (v_attendant_uid, '+919877770002', 'Lakshmi Devi', TRUE, TRUE),
    (v_parent_uid, '+919876543210', 'Sunita Sharma', TRUE, TRUE),
    (v_multi_uid, '+919877770009', 'Ramesh Sharma', TRUE, TRUE)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (profile_id, organization_id, school_id, role)
  VALUES
    (v_driver_uid, v_org_id, v_school_id, 'DRIVER'),
    (v_attendant_uid, v_org_id, v_school_id, 'ATTENDANT'),
    (v_parent_uid, v_org_id, v_school_id, 'PRIMARY_PARENT'),
    (v_multi_uid, v_org_id, v_school_id, 'DRIVER'),
    (v_multi_uid, v_org_id, v_school_id, 'PRIMARY_PARENT')
  ON CONFLICT (profile_id, organization_id, role) DO NOTHING;

  -- 4. Vehicle & Compliance Docs
  INSERT INTO public.vehicles (id, organization_id, school_id, plate_number, vehicle_type, passenger_capacity, status)
  VALUES (v_vehicle_id, v_org_id, v_school_id, 'TS09UA0001', 'BUS', 42, 'ACTIVE')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.vehicle_documents (vehicle_id, document_type, document_number, expiry_date, document_url, verification_status)
  VALUES
    (v_vehicle_id, 'FITNESS_CERTIFICATE', 'FC-TS09-2027', '2027-12-31', 'https://example.invalid/fc.pdf', 'VERIFIED'),
    (v_vehicle_id, 'INSURANCE', 'INS-TS09-2027', '2027-12-31', 'https://example.invalid/ins.pdf', 'VERIFIED')
  ON CONFLICT (vehicle_id, document_type) DO NOTHING;

  -- 5. Driver (Shift PIN: 1234), Attendant, Guardian
  INSERT INTO public.drivers (id, profile_id, organization_id, license_number, license_expiry, badge_number, shift_pin_hash, verification_status)
  VALUES (v_driver_id, v_driver_uid, v_org_id, 'TS09-DL-2024-001', '2030-12-31', 'DRV-101', encode(sha256(convert_to('1234', 'UTF8')), 'hex'), 'APPROVED')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.attendants (id, profile_id, organization_id, employee_id, verification_status)
  VALUES (v_attendant_id, v_attendant_uid, v_org_id, 'ATT-101', 'APPROVED')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.guardians (id, profile_id, is_legal_guardian, address)
  VALUES (v_guardian_id, v_parent_uid, TRUE, 'Plot 42, Road No. 10, Jubilee Hills, Hyderabad')
  ON CONFLICT (id) DO NOTHING;

  -- 6. Route 101 & 4 Sequenced Stops
  INSERT INTO public.routes (id, school_id, name, route_type, estimated_duration_minutes, total_distance_km, is_active)
  VALUES (v_route_id, v_school_id, 'Route 101 — Jubilee Hills Express', 'MORNING_PICKUP', 42, 11.40, TRUE)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.route_stops (id, route_id, sequence_index, stop_name, latitude, longitude, geofence_radius_meters, planned_arrival_time)
  VALUES
    (v_stop1_id, v_route_id, 1, 'Road No. 10 Junction', 17.4294000, 78.4126000, 80, '07:15:00'),
    (v_stop2_id, v_route_id, 2, 'Journalist Colony Gate', 17.4352000, 78.4048000, 80, '07:25:00'),
    (v_stop3_id, v_route_id, 3, 'Road No. 36 Circle', 17.4418000, 78.3965000, 80, '07:38:00'),
    (v_stop4_id, v_route_id, 4, 'DPS Madhapur Campus Gate 2', 17.4485000, 78.3908000, 150, '07:55:00')
  ON CONFLICT (id) DO NOTHING;

  -- 7. Students & Assignments
  INSERT INTO public.students (id, school_id, admission_number, first_name, last_name, grade, section, registration_token_hash, status)
  VALUES
    (v_student1_id, v_school_id, 'DPS-2024-0101', 'Aarav', 'Sharma', '4', 'A', encode(sha256(convert_to('SRT-101-AARAV', 'UTF8')), 'hex'), 'ACTIVE'),
    (v_student2_id, v_school_id, 'DPS-2024-0102', 'Ananya', 'Sharma', '2', 'B', encode(sha256(convert_to('SRT-102-ANANYA', 'UTF8')), 'hex'), 'ACTIVE'),
    (v_student3_id, v_school_id, 'DPS-2024-0103', 'Vihaan', 'Reddy', '5', 'C', encode(sha256(convert_to('SRT-103-VIHAAN', 'UTF8')), 'hex'), 'ACTIVE')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.student_guardians (student_id, guardian_id, relationship_type, is_primary, receives_alerts, can_authorize_pickup)
  VALUES
    (v_student1_id, v_guardian_id, 'MOTHER', TRUE, TRUE, TRUE),
    (v_student2_id, v_guardian_id, 'MOTHER', TRUE, TRUE, TRUE)
  ON CONFLICT (student_id, guardian_id) DO NOTHING;

  INSERT INTO public.student_route_assignments (student_id, morning_route_id, morning_pickup_stop_id, is_active)
  VALUES
    (v_student1_id, v_route_id, v_stop1_id, TRUE),
    (v_student2_id, v_route_id, v_stop2_id, TRUE),
    (v_student3_id, v_route_id, v_stop3_id, TRUE)
  ON CONFLICT (student_id) DO NOTHING;

  -- 8. Today's Trip & Roster
  INSERT INTO public.trips (id, school_id, route_id, vehicle_id, driver_id, attendant_id, trip_date, session_type, status, scheduled_start)
  VALUES (v_trip_id, v_school_id, v_route_id, v_vehicle_id, v_driver_id, v_attendant_id, CURRENT_DATE, 'MORNING', 'SCHEDULED', ((CURRENT_DATE::TEXT || ' 07:10:00+05:30')::TIMESTAMPTZ))
  ON CONFLICT (route_id, trip_date, session_type) DO NOTHING;

  INSERT INTO public.trip_students (trip_id, student_id, route_stop_id, status)
  VALUES
    (v_trip_id, v_student1_id, v_stop1_id, 'PENDING'),
    (v_trip_id, v_student2_id, v_stop2_id, 'PENDING'),
    (v_trip_id, v_student3_id, v_stop3_id, 'PENDING')
  ON CONFLICT (trip_id, student_id) DO NOTHING;
END $$;
