-- ==============================================================================
-- SchoolRide Migration 005: Row Level Security (RLS) Policy Suite
-- Version: 1.0.0
-- Scope: Multi-Tenant Kernel Isolation, Parent Privacy Shield, Driver Scoping
-- ==============================================================================

-- ==============================================================================
-- 1. Grant Table & Schema Access to Standard Supabase Roles
-- (RLS policies below govern actual row-level visibility and mutations)
-- ==============================================================================

GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, anon;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, anon;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO authenticated, anon;

-- ==============================================================================
-- 2. Enable RLS on All Public Domain Tables
-- ==============================================================================

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE authorized_pickup_persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE temporary_handover_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendants ENABLE ROW LEVEL SECURITY;
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_route_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_live_location ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_location_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_absences ENABLE ROW LEVEL SECURITY;
ALTER TABLE temporary_stop_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_campus_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 2. Organizations & Schools Policies
-- ==============================================================================

-- 2.1 Organizations
CREATE POLICY super_admin_orgs_full ON organizations
  FOR ALL TO authenticated
  USING (auth.has_role('SUPER_ADMIN'::role_type));

CREATE POLICY org_members_read ON organizations
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT organization_id FROM user_roles 
      WHERE profile_id = auth.uid()
    )
  );

-- 2.2 Schools
CREATE POLICY super_admin_schools_full ON schools
  FOR ALL TO authenticated
  USING (auth.has_role('SUPER_ADMIN'::role_type));

CREATE POLICY org_admin_schools_all ON schools
  FOR ALL TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM user_roles 
      WHERE profile_id = auth.uid() AND role = 'ORG_ADMIN'::role_type
    )
  );

CREATE POLICY school_members_read ON schools
  FOR SELECT TO authenticated
  USING (auth.can_admin_school(id));

-- ==============================================================================
-- 3. Profiles & User Roles Policies
-- ==============================================================================

-- 3.1 Profiles
CREATE POLICY user_read_own_profile ON profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR auth.has_role('SUPER_ADMIN'::role_type));

CREATE POLICY user_update_own_profile ON profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY school_admin_read_profiles ON profiles
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_roles ur
      WHERE ur.profile_id = profiles.id 
        AND auth.can_admin_school(ur.school_id)
    )
  );

-- 3.2 User Roles
CREATE POLICY super_admin_roles_full ON user_roles
  FOR ALL TO authenticated
  USING (auth.has_role('SUPER_ADMIN'::role_type));

CREATE POLICY user_read_own_roles ON user_roles
  FOR SELECT TO authenticated
  USING (profile_id = auth.uid());

CREATE POLICY school_admin_roles_read ON user_roles
  FOR SELECT TO authenticated
  USING (auth.can_admin_school(school_id));

-- ==============================================================================
-- 4. Students & Custody Policies
-- ==============================================================================

-- 4.1 Students
CREATE POLICY school_admin_students_all ON students
  FOR ALL TO authenticated
  USING (auth.can_admin_school(school_id));

CREATE POLICY parent_students_read ON students
  FOR SELECT TO authenticated
  USING (auth.is_parent_of_student(id));

CREATE POLICY driver_attendant_students_read ON students
  FOR SELECT TO authenticated
  USING (auth.is_crew_of_trip_student(id));

-- 4.2 Guardians and Student Guardians Link
CREATE POLICY user_manage_own_guardian ON guardians
  FOR ALL TO authenticated
  USING (profile_id = auth.uid())
  WITH CHECK (profile_id = auth.uid());

CREATE POLICY school_admin_guardians_read ON guardians
  FOR SELECT TO authenticated
  USING (auth.can_admin_guardian(id));

CREATE POLICY school_admin_student_guardians_all ON student_guardians
  FOR ALL TO authenticated
  USING (auth.can_admin_student(student_id));

CREATE POLICY parent_read_own_links ON student_guardians
  FOR SELECT TO authenticated
  USING (auth.is_parent_of_student(student_id));

-- 4.3 Student Emergency Contacts (Read-only for Admin, Attendants, & Linked Parents)
CREATE POLICY school_admin_emergency_contacts ON student_emergency_contacts
  FOR ALL TO authenticated
  USING (auth.can_admin_student(student_id));

CREATE POLICY parent_manage_emergency_contacts ON student_emergency_contacts
  FOR ALL TO authenticated
  USING (auth.is_parent_of_student(student_id))
  WITH CHECK (auth.is_parent_of_student(student_id));

CREATE POLICY attendant_read_emergency_contacts ON student_emergency_contacts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trip_students ts
      JOIN trips t ON t.id = ts.trip_id
      WHERE ts.student_id = student_emergency_contacts.student_id
        AND auth.is_attendant_of_trip(t.id)
        AND t.status = 'IN_PROGRESS'::trip_status
    )
  );

-- 4.4 Authorized Pickup Persons (Strict Custody Verification)
CREATE POLICY school_admin_pickup_persons ON authorized_pickup_persons
  FOR ALL TO authenticated
  USING (auth.can_admin_student(student_id));

CREATE POLICY parent_manage_pickup_persons ON authorized_pickup_persons
  FOR ALL TO authenticated
  USING (auth.can_authorize_pickup_for_student(student_id))
  WITH CHECK (auth.can_authorize_pickup_for_student(student_id));

CREATE POLICY attendant_read_pickup_persons ON authorized_pickup_persons
  FOR SELECT TO authenticated
  USING (
    is_active = TRUE AND
    EXISTS (
      SELECT 1 FROM trip_students ts
      JOIN trips t ON t.id = ts.trip_id
      WHERE ts.student_id = authorized_pickup_persons.student_id
        AND auth.is_attendant_of_trip(t.id)
        AND t.status = 'IN_PROGRESS'::trip_status
    )
  );

-- 4.5 Temporary Handover Records
CREATE POLICY parent_manage_handover_records ON temporary_handover_records
  FOR ALL TO authenticated
  USING (auth.is_parent_of_student(student_id))
  WITH CHECK (auth.is_parent_of_student(student_id));

CREATE POLICY attendant_verify_handover ON temporary_handover_records
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trip_students ts
      JOIN trips t ON t.id = ts.trip_id
      WHERE ts.student_id = temporary_handover_records.student_id
        AND auth.is_attendant_of_trip(t.id)
        AND t.status = 'IN_PROGRESS'::trip_status
    )
  );

-- ==============================================================================
-- 5. Fleet, Routes & Stops Policies
-- ==============================================================================

-- 5.1 Vehicles & Fleet
CREATE POLICY admin_vehicles_all ON vehicles
  FOR ALL TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM user_roles 
      WHERE profile_id = auth.uid() AND role = 'ORG_ADMIN'::role_type
    )
    OR (school_id IS NOT NULL AND auth.can_admin_school(school_id))
    OR (school_id IS NULL AND organization_id IN (
      SELECT organization_id FROM user_roles 
      WHERE profile_id = auth.uid() AND role IN ('SCHOOL_ADMIN'::role_type, 'DISPATCHER'::role_type)
    ))
  );

CREATE POLICY driver_view_assigned_vehicle ON vehicles
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT t.vehicle_id FROM trips t
      JOIN drivers d ON d.id = t.driver_id
      WHERE d.profile_id = auth.uid()
    )
  );

-- Vehicle Documents Compliance
CREATE POLICY admin_vehicle_docs_all ON vehicle_documents
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM vehicles v 
      WHERE v.id = vehicle_documents.vehicle_id 
        AND (
          v.organization_id IN (
            SELECT organization_id FROM user_roles 
            WHERE profile_id = auth.uid() AND role = 'ORG_ADMIN'::role_type
          )
          OR (v.school_id IS NOT NULL AND auth.can_admin_school(v.school_id))
          OR (v.school_id IS NULL AND v.organization_id IN (
            SELECT organization_id FROM user_roles 
            WHERE profile_id = auth.uid() AND role IN ('SCHOOL_ADMIN'::role_type, 'DISPATCHER'::role_type)
          ))
        )
    )
  );

-- Drivers
CREATE POLICY admin_drivers_all ON drivers
  FOR ALL TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM user_roles 
      WHERE profile_id = auth.uid() 
        AND role IN ('ORG_ADMIN'::role_type, 'SCHOOL_ADMIN'::role_type, 'DISPATCHER'::role_type)
    )
  );

CREATE POLICY driver_read_own_profile ON drivers
  FOR SELECT TO authenticated
  USING (profile_id = auth.uid());

-- Attendants
CREATE POLICY admin_attendants_all ON attendants
  FOR ALL TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM user_roles 
      WHERE profile_id = auth.uid() 
        AND role IN ('ORG_ADMIN'::role_type, 'SCHOOL_ADMIN'::role_type, 'DISPATCHER'::role_type)
    )
  );

CREATE POLICY attendant_read_own_profile ON attendants
  FOR SELECT TO authenticated
  USING (profile_id = auth.uid());

-- 5.2 Routes & Stops
CREATE POLICY school_admin_routes_all ON routes
  FOR ALL TO authenticated
  USING (auth.can_admin_school(school_id));

CREATE POLICY parent_view_assigned_route ON routes
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT sra.morning_route_id FROM student_route_assignments sra
      WHERE auth.is_parent_of_student(sra.student_id)
      UNION
      SELECT sra.afternoon_route_id FROM student_route_assignments sra
      WHERE auth.is_parent_of_student(sra.student_id)
    )
  );

CREATE POLICY driver_attendant_routes_read ON routes
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT t.route_id FROM trips t
      WHERE auth.is_driver_of_trip(t.id) OR auth.is_attendant_of_trip(t.id)
    )
  );

-- Route Stops
CREATE POLICY route_stops_read ON route_stops
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM routes r WHERE r.id = route_stops.route_id)
  );

CREATE POLICY school_admin_stops_write ON route_stops
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM routes r 
      WHERE r.id = route_stops.route_id 
        AND auth.can_admin_school(r.school_id)
    )
  );

-- Student Route Assignments
CREATE POLICY school_admin_student_route_assignments ON student_route_assignments
  FOR ALL TO authenticated
  USING (auth.can_admin_student(student_id));

CREATE POLICY parent_student_route_assignments ON student_route_assignments
  FOR SELECT TO authenticated
  USING (auth.is_parent_of_student(student_id));

-- ==============================================================================
-- 6. Trips & Telemetry Policies
-- ==============================================================================

-- 6.1 Trips
CREATE POLICY school_admin_trips_all ON trips
  FOR ALL TO authenticated
  USING (auth.can_admin_school(school_id));

CREATE POLICY driver_trips_assigned ON trips
  FOR SELECT TO authenticated
  USING (auth.is_driver_of_trip(id));

CREATE POLICY driver_start_end_trip ON trips
  FOR UPDATE TO authenticated
  USING (auth.is_driver_of_trip(id))
  WITH CHECK (auth.is_driver_of_trip(id));

CREATE POLICY parent_view_active_trip ON trips
  FOR SELECT TO authenticated
  USING (
    status = 'IN_PROGRESS'::trip_status AND auth.is_parent_of_trip(id)
  );

-- 6.2 Hot Cache: trip_live_location
CREATE POLICY school_admin_live_fleet ON trip_live_location
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t 
      WHERE t.id = trip_live_location.trip_id 
        AND auth.can_admin_school(t.school_id)
    )
  );

CREATE POLICY parent_live_bus_shield ON trip_live_location
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t
      WHERE t.id = trip_live_location.trip_id
        AND t.status = 'IN_PROGRESS'::trip_status
        AND auth.is_parent_of_trip(t.id)
    )
  );

CREATE POLICY driver_update_live_location ON trip_live_location
  FOR ALL TO authenticated
  USING (auth.is_driver_of_trip(trip_id))
  WITH CHECK (auth.is_driver_of_trip(trip_id));

-- 6.3 Telemetry Ingestion Persistence: trip_location_logs
CREATE POLICY school_admin_trip_location_logs ON trip_location_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t 
      WHERE t.id = trip_location_logs.trip_id 
        AND auth.can_admin_school(t.school_id)
    )
  );

CREATE POLICY driver_insert_trip_location_logs ON trip_location_logs
  FOR INSERT TO authenticated
  WITH CHECK (auth.is_driver_of_trip(trip_id));

CREATE POLICY parent_read_trip_location_logs ON trip_location_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t
      WHERE t.id = trip_location_logs.trip_id
        AND t.status = 'IN_PROGRESS'::trip_status
        AND auth.is_parent_of_trip(t.id)
    )
  );

-- 6.3 Trip Students Roster
CREATE POLICY school_admin_trip_students ON trip_students
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t 
      WHERE t.id = trip_students.trip_id 
        AND auth.can_admin_school(t.school_id)
    )
  );

CREATE POLICY attendant_driver_mark_boarding ON trip_students
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t 
      WHERE t.id = trip_students.trip_id 
        AND (auth.is_attendant_of_trip(t.id) OR auth.is_driver_of_trip(t.id))
        AND t.status = 'IN_PROGRESS'::trip_status
    )
  );

CREATE POLICY parent_view_child_boarding ON trip_students
  FOR SELECT TO authenticated
  USING (auth.is_parent_of_student(student_id));

-- ==============================================================================
-- 7. Exceptions & Audit Logs Policies
-- ==============================================================================

-- 7.1 Student Absences
CREATE POLICY parent_manage_absences ON student_absences
  FOR ALL TO authenticated
  USING (auth.is_parent_of_student(student_id))
  WITH CHECK (auth.is_parent_of_student(student_id));

CREATE POLICY school_admin_view_absences ON student_absences
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM students s 
      WHERE s.id = student_absences.student_id 
        AND auth.can_admin_school(s.school_id)
    )
  );

-- 7.2 Incidents
CREATE POLICY school_admin_incidents_all ON incidents
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM trips t 
      WHERE t.id = incidents.trip_id 
        AND auth.can_admin_school(t.school_id)
    )
  );

CREATE POLICY driver_report_incident ON incidents
  FOR INSERT TO authenticated
  WITH CHECK (auth.is_driver_of_trip(trip_id));

-- 7.3 Temporary Stop Changes
CREATE POLICY parent_manage_temporary_stop_changes ON temporary_stop_changes
  FOR ALL TO authenticated
  USING (auth.is_parent_of_student(student_id))
  WITH CHECK (auth.is_parent_of_student(student_id));

CREATE POLICY school_admin_temporary_stop_changes ON temporary_stop_changes
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM students s 
      WHERE s.id = temporary_stop_changes.student_id 
        AND auth.can_admin_school(s.school_id)
    )
  );

-- 7.4 Emergency Campus Closures
CREATE POLICY school_admin_emergency_campus_closures ON emergency_campus_closures
  FOR ALL TO authenticated
  USING (auth.can_admin_school(school_id));

CREATE POLICY school_members_read_emergency_campus_closures ON emergency_campus_closures
  FOR SELECT TO authenticated
  USING (
    school_id IN (
      SELECT ur.school_id FROM user_roles ur WHERE ur.profile_id = auth.uid()
      UNION
      SELECT s.school_id FROM student_guardians sg
      JOIN guardians g ON g.id = sg.guardian_id
      JOIN students s ON s.id = sg.student_id
      WHERE g.profile_id = auth.uid()
    )
  );

-- 7.5 Notifications
CREATE POLICY user_read_own_notifications ON notifications
  FOR SELECT TO authenticated
  USING (recipient_profile_id = auth.uid());

CREATE POLICY user_update_own_notifications ON notifications
  FOR UPDATE TO authenticated
  USING (recipient_profile_id = auth.uid())
  WITH CHECK (recipient_profile_id = auth.uid());

-- 7.6 Audit Logs (Strictly Protected View for Administrators)
CREATE POLICY super_admin_audit_logs ON audit_logs
  FOR SELECT TO authenticated
  USING (auth.has_role('SUPER_ADMIN'::role_type));

CREATE POLICY org_admin_audit_logs ON audit_logs
  FOR SELECT TO authenticated
  USING (
    organization_id IN (
      SELECT organization_id FROM user_roles 
      WHERE profile_id = auth.uid() AND role = 'ORG_ADMIN'::role_type
    )
  );

CREATE POLICY school_admin_audit_logs ON audit_logs
  FOR SELECT TO authenticated
  USING (
    school_id IS NOT NULL AND auth.can_admin_school(school_id)
  );
