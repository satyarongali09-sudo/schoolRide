-- ==============================================================================
-- SchoolRide Migration 002: Constraints, Partitions & Performance Indexes
-- Version: 1.0.0
-- Scope: Data Integrity Checks, Monthly Telemetry Partitioning, and Query Indexes
-- ==============================================================================

-- ==============================================================================
-- 1. Domain Check Constraints
-- ==============================================================================

-- 1.1 Geographic Coordinate Bounds
ALTER TABLE schools
  ADD CONSTRAINT chk_school_lat CHECK (latitude >= -90.0 AND latitude <= 90.0),
  ADD CONSTRAINT chk_school_lng CHECK (longitude >= -180.0 AND longitude <= 180.0),
  ADD CONSTRAINT chk_school_geofence CHECK (geofence_radius_meters >= 20 AND geofence_radius_meters <= 1000);

ALTER TABLE route_stops
  ADD CONSTRAINT chk_stop_lat CHECK (latitude >= -90.0 AND latitude <= 90.0),
  ADD CONSTRAINT chk_stop_lng CHECK (longitude >= -180.0 AND longitude <= 180.0),
  ADD CONSTRAINT chk_stop_geofence CHECK (geofence_radius_meters >= 20 AND geofence_radius_meters <= 500);

ALTER TABLE trip_live_location
  ADD CONSTRAINT chk_live_lat CHECK (latitude >= -90.0 AND latitude <= 90.0),
  ADD CONSTRAINT chk_live_lng CHECK (longitude >= -180.0 AND longitude <= 180.0),
  ADD CONSTRAINT chk_live_speed CHECK (speed_kmh >= 0.0 AND speed_kmh <= 110.0),
  ADD CONSTRAINT chk_live_heading CHECK (heading >= 0.0 AND heading <= 360.0),
  ADD CONSTRAINT chk_live_battery CHECK (battery_pct >= 0 AND battery_pct <= 100),
  ADD CONSTRAINT chk_live_accuracy CHECK (accuracy_meters >= 0.0 AND accuracy_meters <= 200.0);

ALTER TABLE trip_students
  ADD CONSTRAINT chk_student_mark_lat CHECK (latitude_at_marking IS NULL OR (latitude_at_marking >= -90.0 AND latitude_at_marking <= 90.0)),
  ADD CONSTRAINT chk_student_mark_lng CHECK (longitude_at_marking IS NULL OR (longitude_at_marking >= -180.0 AND longitude_at_marking <= 180.0));

ALTER TABLE incidents
  ADD CONSTRAINT chk_incident_lat CHECK (latitude IS NULL OR (latitude >= -90.0 AND latitude <= 90.0)),
  ADD CONSTRAINT chk_incident_lng CHECK (longitude IS NULL OR (longitude >= -180.0 AND longitude <= 180.0));

-- 1.2 Format Constraints (Phone & Vehicle Plate)
ALTER TABLE profiles
  ADD CONSTRAINT chk_profile_phone_e164 CHECK (phone_number ~ '^\+91[6-9][0-9]{9}$');

ALTER TABLE vehicles
  ADD CONSTRAINT chk_vehicle_capacity_positive CHECK (passenger_capacity > 0 AND passenger_capacity <= 100);

ALTER TABLE route_stops
  ADD CONSTRAINT chk_stop_sequence_positive CHECK (sequence_index > 0);

ALTER TABLE routes
  ADD CONSTRAINT chk_route_duration_positive CHECK (estimated_duration_minutes > 0 AND estimated_duration_minutes <= 360),
  ADD CONSTRAINT chk_route_distance_positive CHECK (total_distance_km >= 0.0);

-- ==============================================================================
-- 2. Partitioning Setup: trip_location_logs
-- ==============================================================================

-- Create initial monthly telemetry partitions (2026-11 through 2027-01)
CREATE TABLE IF NOT EXISTS trip_location_logs_2026_11 PARTITION OF trip_location_logs
  FOR VALUES FROM ('2026-11-01 00:00:00+00') TO ('2026-12-01 00:00:00+00');

CREATE TABLE IF NOT EXISTS trip_location_logs_2026_12 PARTITION OF trip_location_logs
  FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');

CREATE TABLE IF NOT EXISTS trip_location_logs_2027_01 PARTITION OF trip_location_logs
  FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2027-02-01 00:00:00+00');

-- Partition check constraints for speed and coordinates
ALTER TABLE trip_location_logs
  ADD CONSTRAINT chk_log_lat CHECK (latitude >= -90.0 AND latitude <= 90.0),
  ADD CONSTRAINT chk_log_lng CHECK (longitude >= -180.0 AND longitude <= 180.0),
  ADD CONSTRAINT chk_log_speed CHECK (speed_kmh IS NULL OR (speed_kmh >= 0.0 AND speed_kmh <= 110.0));

-- ==============================================================================
-- 3. High-Performance Query Indexes
-- ==============================================================================

-- 3.1 TOCC Real-Time Live Fleet Queries
CREATE INDEX idx_trips_tocc_active ON trips (school_id, status) WHERE status = 'IN_PROGRESS';
CREATE INDEX idx_trips_date_session ON trips (trip_date, session_type, status);

-- 3.2 Live Roster & Boarding Reconciliation
CREATE INDEX idx_trip_students_trip_status ON trip_students (trip_id, status);
CREATE INDEX idx_trip_students_student ON trip_students (student_id);

-- 3.3 Route Stop Sequencing
CREATE INDEX idx_route_stops_ordered ON route_stops (route_id, sequence_index ASC);

-- 3.4 Student Lookups & Parent Claims
CREATE INDEX idx_students_school_adm ON students (school_id, admission_number);
CREATE INDEX idx_student_guardians_guardian ON student_guardians (guardian_id);
CREATE INDEX idx_student_guardians_student ON student_guardians (student_id);

-- 3.5 Role & Identity Access Paths
CREATE INDEX idx_user_roles_profile_role ON user_roles (profile_id, role);
CREATE INDEX idx_user_roles_school ON user_roles (school_id) WHERE school_id IS NOT NULL;
CREATE INDEX idx_user_roles_org ON user_roles (organization_id);

-- 3.6 Exceptions & Governance
CREATE INDEX idx_student_absences_date ON student_absences (student_id, absence_date);
CREATE INDEX idx_temporary_stop_changes_effective ON temporary_stop_changes (student_id, effective_date, status);
CREATE INDEX idx_incidents_active ON incidents (trip_id, status) WHERE status = 'ACTIVE';

-- 3.7 Audit & Security Logs
CREATE INDEX idx_audit_logs_org_time ON audit_logs (organization_id, recorded_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_name, entity_id);
