-- ==============================================================================
-- SchoolRide Portfolio Demonstration Seed Script (Synthetic Data Only)
-- Institution: Horizon International Academy Trust — Jubilee Hills Campus
-- Contains:
--   - 1 Educational Institution (Organization)
--   - 1 School Branch
--   - 2 Buses (with verified statutory Fitness & Insurance documents)
--   - 2 Drivers (with hashed 4-digit Shift PINs)
--   - 1 Attendant
--   - 3 Parents (Guardians)
--   - 6 Synthetic Students (with SRT registration tokens)
--   - 6 Transport Stops across 2 Routes
--   - 1 Active (IN_PROGRESS) Trip + 1 Scheduled (SCHEDULED) Trip
--
-- Safe to run in an isolated local PostgreSQL / PGlite / staging database.
-- Do NOT run against production without explicit authorization.
-- Idempotent: safe to re-run without duplicating rows.
-- ==============================================================================

DO $$
DECLARE
  v_org_id UUID := 'a1000000-0000-4000-8000-000000000101';
  v_school_id UUID := 'b1000000-0000-4000-8000-000000000101';

  -- Vehicles (2 Buses)
  v_bus1_id UUID := 'c1000000-0000-4000-8000-000000000101';
  v_bus2_id UUID := 'c1000000-0000-4000-8000-000000000102';

  -- Routes (2 Routes)
  v_route1_id UUID := 'd1000000-0000-4000-8000-000000000101';
  v_route2_id UUID := 'd1000000-0000-4000-8000-000000000102';

  -- Stops (6 Stops across 2 Routes)
  v_r1_stop1_id UUID := 'e1000000-0000-4000-8000-000000000101';
  v_r1_stop2_id UUID := 'e1000000-0000-4000-8000-000000000102';
  v_r1_stop3_id UUID := 'e1000000-0000-4000-8000-000000000103';
  v_r2_stop1_id UUID := 'e1000000-0000-4000-8000-000000000201';
  v_r2_stop2_id UUID := 'e1000000-0000-4000-8000-000000000202';
  v_r2_stop3_id UUID := 'e1000000-0000-4000-8000-000000000203';

  -- Auth / Profile UUIDs
  v_admin_uid UUID := '11000000-0000-4000-8000-000000000101';
  v_dispatcher_uid UUID := '11000000-0000-4000-8000-000000000102';
  v_driver1_uid UUID := '11000000-0000-4000-8000-000000000103';
  v_driver2_uid UUID := '11000000-0000-4000-8000-000000000104';
  v_attendant_uid UUID := '11000000-0000-4000-8000-000000000105';
  v_parent1_uid UUID := '11000000-0000-4000-8000-000000000106';
  v_parent2_uid UUID := '11000000-0000-4000-8000-000000000107';
  v_parent3_uid UUID := '11000000-0000-4000-8000-000000000108';

  -- Domain Entity IDs
  v_driver1_id UUID := '21000000-0000-4000-8000-000000000101';
  v_driver2_id UUID := '21000000-0000-4000-8000-000000000102';
  v_attendant_id UUID := '21000000-0000-4000-8000-000000000103';
  v_guardian1_id UUID := '21000000-0000-4000-8000-000000000104';
  v_guardian2_id UUID := '21000000-0000-4000-8000-000000000105';
  v_guardian3_id UUID := '21000000-0000-4000-8000-000000000106';

  -- 6 Synthetic Students
  v_student1_id UUID := '31000000-0000-4000-8000-000000000101';
  v_student2_id UUID := '31000000-0000-4000-8000-000000000102';
  v_student3_id UUID := '31000000-0000-4000-8000-000000000103';
  v_student4_id UUID := '31000000-0000-4000-8000-000000000104';
  v_student5_id UUID := '31000000-0000-4000-8000-000000000105';
  v_student6_id UUID := '31000000-0000-4000-8000-000000000106';

  -- 2 Trips (1 Active IN_PROGRESS, 1 SCHEDULED)
  v_trip_active_id UUID := '41000000-0000-4000-8000-000000000101';
  v_trip_sched_id UUID := '41000000-0000-4000-8000-000000000102';
BEGIN
  -- 1. Organization & School Branch
  INSERT INTO public.organizations (id, name, slug, org_type, status)
  VALUES (v_org_id, 'Horizon International Academy Trust', 'horizon-academy-hyd', 'SCHOOL', 'ACTIVE')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.schools (id, organization_id, name, code, latitude, longitude, geofence_radius_meters, contact_phone, address)
  VALUES (v_school_id, v_org_id, 'Horizon Academy — Jubilee Hills Campus', 'HIA-JH-01', 17.4326000, 78.4071000, 200, '+914023009900', 'Plot 18, Road No. 45, Jubilee Hills, Hyderabad')
  ON CONFLICT (id) DO NOTHING;

  -- 2. Profiles (Synthetic Names & Reserved Fictional Phone Numbers)
  INSERT INTO public.profiles (id, phone_number, full_name, is_phone_verified, is_active)
  VALUES
    (v_admin_uid, '+919000000101', 'Ananya Deshmukh', TRUE, TRUE),
    (v_dispatcher_uid, '+919000000102', 'Karthik Rao', TRUE, TRUE),
    (v_driver1_uid, '+919000000103', 'Vikram Verma', TRUE, TRUE),
    (v_driver2_uid, '+919000000104', 'Suresh Reddy', TRUE, TRUE),
    (v_attendant_uid, '+919000000105', 'Kavitha Nair', TRUE, TRUE),
    (v_parent1_uid, '+919000000106', 'Meera Iyer', TRUE, TRUE),
    (v_parent2_uid, '+919000000107', 'Anil Kapoor', TRUE, TRUE),
    (v_parent3_uid, '+919000000108', 'Priya Menon', TRUE, TRUE)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (profile_id, organization_id, school_id, role)
  VALUES
    (v_admin_uid, v_org_id, v_school_id, 'SCHOOL_ADMIN'),
    (v_dispatcher_uid, v_org_id, v_school_id, 'DISPATCHER'),
    (v_driver1_uid, v_org_id, v_school_id, 'DRIVER'),
    (v_driver2_uid, v_org_id, v_school_id, 'DRIVER'),
    (v_attendant_uid, v_org_id, v_school_id, 'ATTENDANT'),
    (v_parent1_uid, v_org_id, v_school_id, 'PRIMARY_PARENT'),
    (v_parent2_uid, v_org_id, v_school_id, 'PRIMARY_PARENT'),
    (v_parent3_uid, v_org_id, v_school_id, 'PRIMARY_PARENT')
  ON CONFLICT (profile_id, organization_id, role) DO NOTHING;

  -- 3. Two Buses & Verified Statutory Compliance Documents
  INSERT INTO public.vehicles (id, organization_id, school_id, plate_number, vehicle_type, passenger_capacity, status)
  VALUES
    (v_bus1_id, v_org_id, v_school_id, 'TS09PA1001', 'BUS', 42, 'ACTIVE'),
    (v_bus2_id, v_org_id, v_school_id, 'TS09PA1002', 'BUS', 36, 'ACTIVE')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.vehicle_documents (vehicle_id, document_type, document_number, expiry_date, document_url, verification_status)
  VALUES
    (v_bus1_id, 'FITNESS_CERTIFICATE', 'FC-HIA-2028-01', '2028-12-31', 'https://example.invalid/fc-1001.pdf', 'VERIFIED'),
    (v_bus1_id, 'INSURANCE', 'INS-HIA-2028-01', '2028-12-31', 'https://example.invalid/ins-1001.pdf', 'VERIFIED'),
    (v_bus2_id, 'FITNESS_CERTIFICATE', 'FC-HIA-2028-02', '2028-12-31', 'https://example.invalid/fc-1002.pdf', 'VERIFIED'),
    (v_bus2_id, 'INSURANCE', 'INS-HIA-2028-02', '2028-12-31', 'https://example.invalid/ins-1002.pdf', 'VERIFIED')
  ON CONFLICT (vehicle_id, document_type) DO NOTHING;

  -- 4. Two Drivers, One Attendant, Three Guardians
  INSERT INTO public.drivers (id, profile_id, organization_id, license_number, license_expiry, badge_number, shift_pin_hash, verification_status)
  VALUES
    (v_driver1_id, v_driver1_uid, v_org_id, 'TS09-DL-2025-201', '2031-12-31', 'DRV-201', encode(sha256(convert_to('2468', 'UTF8')), 'hex'), 'APPROVED'),
    (v_driver2_id, v_driver2_uid, v_org_id, 'TS09-DL-2025-202', '2031-12-31', 'DRV-202', encode(sha256(convert_to('1357', 'UTF8')), 'hex'), 'APPROVED')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.attendants (id, profile_id, organization_id, employee_id, verification_status)
  VALUES (v_attendant_id, v_attendant_uid, v_org_id, 'ATT-201', 'APPROVED')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.guardians (id, profile_id, is_legal_guardian, address)
  VALUES
    (v_guardian1_id, v_parent1_uid, TRUE, '101 Green Park Enclave, Banjara Hills, Hyderabad'),
    (v_guardian2_id, v_parent2_uid, TRUE, '204 Lakeview Residency, Jubilee Hills, Hyderabad'),
    (v_guardian3_id, v_parent3_uid, TRUE, '308 Cyber Meadows, Madhapur, Hyderabad')
  ON CONFLICT (id) DO NOTHING;

  -- 5. Two Routes & Six Transport Stops
  INSERT INTO public.routes (id, school_id, name, route_type, estimated_duration_minutes, total_distance_km, is_active)
  VALUES
    (v_route1_id, v_school_id, 'Route A — Banjara Hills Morning', 'MORNING_PICKUP', 38, 9.80, TRUE),
    (v_route2_id, v_school_id, 'Route B — Madhapur Corridor', 'MORNING_PICKUP', 45, 13.20, TRUE)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.route_stops (id, route_id, sequence_index, stop_name, latitude, longitude, geofence_radius_meters, planned_arrival_time)
  VALUES
    (v_r1_stop1_id, v_route1_id, 1, 'KBR Park North Gate', 17.4239000, 78.4215000, 80, '07:15:00'),
    (v_r1_stop2_id, v_route1_id, 2, 'Banjara Hills Road 12', 17.4172000, 78.4368000, 80, '07:26:00'),
    (v_r1_stop3_id, v_route1_id, 3, 'Horizon Academy Main Gate', 17.4326000, 78.4071000, 150, '07:45:00'),
    (v_r2_stop1_id, v_route2_id, 1, 'Durgam Cheruvu Metro', 17.4424000, 78.3872000, 80, '07:10:00'),
    (v_r2_stop2_id, v_route2_id, 2, 'HITEC Cyber Towers', 17.4504000, 78.3808000, 80, '07:24:00'),
    (v_r2_stop3_id, v_route2_id, 3, 'Horizon Academy Main Gate', 17.4326000, 78.4071000, 150, '07:50:00')
  ON CONFLICT (id) DO NOTHING;

  -- 6. Six Synthetic Students & Guardian Links
  INSERT INTO public.students (id, school_id, admission_number, first_name, last_name, grade, section, registration_token_hash, status)
  VALUES
    (v_student1_id, v_school_id, 'HIA-2026-001', 'Rohan', 'Iyer', '5', 'A', encode(sha256(convert_to('SRT-201-ROHAN', 'UTF8')), 'hex'), 'ACTIVE'),
    (v_student2_id, v_school_id, 'HIA-2026-002', 'Diya', 'Iyer', '3', 'B', encode(sha256(convert_to('SRT-202-DIYA', 'UTF8')), 'hex'), 'ACTIVE'),
    (v_student3_id, v_school_id, 'HIA-2026-003', 'Kabir', 'Kapoor', '6', 'A', encode(sha256(convert_to('SRT-203-KABIR', 'UTF8')), 'hex'), 'ACTIVE'),
    (v_student4_id, v_school_id, 'HIA-2026-004', 'Tara', 'Kapoor', '2', 'C', encode(sha256(convert_to('SRT-204-TARA', 'UTF8')), 'hex'), 'ACTIVE'),
    (v_student5_id, v_school_id, 'HIA-2026-005', 'Arjun', 'Menon', '7', 'B', encode(sha256(convert_to('SRT-205-ARJUN', 'UTF8')), 'hex'), 'ACTIVE'),
    (v_student6_id, v_school_id, 'HIA-2026-006', 'Sana', 'Menon', '4', 'A', encode(sha256(convert_to('SRT-206-SANA', 'UTF8')), 'hex'), 'ACTIVE')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.student_guardians (student_id, guardian_id, relationship_type, is_primary, receives_alerts, can_authorize_pickup)
  VALUES
    (v_student1_id, v_guardian1_id, 'MOTHER', TRUE, TRUE, TRUE),
    (v_student2_id, v_guardian1_id, 'MOTHER', TRUE, TRUE, TRUE),
    (v_student3_id, v_guardian2_id, 'FATHER', TRUE, TRUE, TRUE),
    (v_student4_id, v_guardian2_id, 'FATHER', TRUE, TRUE, TRUE),
    (v_student5_id, v_guardian3_id, 'MOTHER', TRUE, TRUE, TRUE),
    (v_student6_id, v_guardian3_id, 'MOTHER', TRUE, TRUE, TRUE)
  ON CONFLICT (student_id, guardian_id) DO NOTHING;

  INSERT INTO public.student_route_assignments (student_id, morning_route_id, morning_pickup_stop_id, is_active)
  VALUES
    (v_student1_id, v_route1_id, v_r1_stop1_id, TRUE),
    (v_student2_id, v_route1_id, v_r1_stop1_id, TRUE),
    (v_student3_id, v_route1_id, v_r1_stop2_id, TRUE),
    (v_student4_id, v_route2_id, v_r2_stop1_id, TRUE),
    (v_student5_id, v_route2_id, v_r2_stop2_id, TRUE),
    (v_student6_id, v_route2_id, v_r2_stop2_id, TRUE)
  ON CONFLICT (student_id) DO NOTHING;

  -- 7. Active Trip (IN_PROGRESS) + Scheduled Trip (SCHEDULED)
  INSERT INTO public.trips (id, school_id, route_id, vehicle_id, driver_id, attendant_id, trip_date, session_type, status, scheduled_start, actual_start)
  VALUES
    (v_trip_active_id, v_school_id, v_route1_id, v_bus1_id, v_driver1_id, v_attendant_id, CURRENT_DATE, 'MORNING', 'IN_PROGRESS', ((CURRENT_DATE::TEXT || ' 07:10:00+05:30')::TIMESTAMPTZ), ((CURRENT_DATE::TEXT || ' 07:12:00+05:30')::TIMESTAMPTZ)),
    (v_trip_sched_id, v_school_id, v_route2_id, v_bus2_id, v_driver2_id, NULL, CURRENT_DATE, 'MORNING', 'SCHEDULED', ((CURRENT_DATE::TEXT || ' 07:05:00+05:30')::TIMESTAMPTZ), NULL)
  ON CONFLICT (route_id, trip_date, session_type) DO NOTHING;

  INSERT INTO public.trip_students (trip_id, student_id, route_stop_id, status)
  VALUES
    (v_trip_active_id, v_student1_id, v_r1_stop1_id, 'BOARDED'),
    (v_trip_active_id, v_student2_id, v_r1_stop1_id, 'BOARDED'),
    (v_trip_active_id, v_student3_id, v_r1_stop2_id, 'PENDING'),
    (v_trip_sched_id, v_student4_id, v_r2_stop1_id, 'PENDING'),
    (v_trip_sched_id, v_student5_id, v_r2_stop2_id, 'PENDING'),
    (v_trip_sched_id, v_student6_id, v_r2_stop2_id, 'PENDING')
  ON CONFLICT (trip_id, student_id) DO NOTHING;
END $$;
