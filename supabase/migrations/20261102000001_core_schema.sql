-- ==============================================================================
-- SchoolRide Migration 001: Core Database Schema
-- Version: 1.0.0
-- Scope: Extensions, Custom Enumerations, and Foundational Domain Tables
-- ==============================================================================

-- 1. Enable Required Extensions and Schemas
-- Note: gen_random_uuid() is built natively into PostgreSQL 13+
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS "pgcrypto";
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

CREATE SCHEMA IF NOT EXISTS auth;

-- Ensure standard Supabase roles exist for local/testing environments
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN;
  END IF;
END $$;

-- Standard Supabase auth.uid() helper fallback for standalone PostgreSQL / local environments
CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
$$ LANGUAGE SQL STABLE;

-- 2. Domain Enumerations
CREATE TYPE org_type AS ENUM ('SCHOOL', 'COLLEGE', 'OPERATOR', 'SOCIETY');
CREATE TYPE org_status AS ENUM ('ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED');

CREATE TYPE role_type AS ENUM (
  'SUPER_ADMIN',
  'ORG_ADMIN',
  'SCHOOL_ADMIN',
  'COLLEGE_ADMIN',
  'TRANSPORT_MANAGER',
  'DISPATCHER',
  'DRIVER',
  'ATTENDANT',
  'PRIMARY_PARENT',
  'SECONDARY_GUARDIAN'
);

CREATE TYPE student_status AS ENUM ('ACTIVE', 'TRANSPORT_SUSPENDED', 'ALUMNI');
CREATE TYPE guardian_relationship AS ENUM ('FATHER', 'MOTHER', 'COURT_GUARDIAN', 'OTHER');
CREATE TYPE handover_status AS ENUM ('PENDING', 'VERIFIED', 'EXPIRED');

CREATE TYPE vehicle_type AS ENUM ('BUS', 'MINIBUS', 'VAN', 'AUTO');
CREATE TYPE vehicle_status AS ENUM ('ACTIVE', 'MAINTENANCE', 'GROUNDED');
CREATE TYPE document_type AS ENUM (
  'FITNESS_CERTIFICATE',
  'INSURANCE',
  'PERMIT',
  'REGISTRATION_RC',
  'POLLUTION_PUC'
);
CREATE TYPE document_status AS ENUM ('VERIFIED', 'PENDING_REVIEW', 'EXPIRED');

CREATE TYPE verification_status AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED');
CREATE TYPE route_type AS ENUM ('MORNING_PICKUP', 'AFTERNOON_DROP', 'SPECIAL');
CREATE TYPE trip_session_type AS ENUM ('MORNING', 'AFTERNOON');
CREATE TYPE trip_status AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE boarding_status AS ENUM (
  'PENDING',
  'BOARDED',
  'DROPPED',
  'ABSENT',
  'EXCUSED_ABSENCE',
  'NO_SHOW'
);

CREATE TYPE absence_session AS ENUM ('MORNING', 'AFTERNOON', 'BOTH');
CREATE TYPE stop_change_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE incident_category AS ENUM (
  'BREAKDOWN',
  'TRAFFIC_DELAY',
  'ACCIDENT',
  'MEDICAL_EMERGENCY',
  'DETOUR',
  'SOS'
);
CREATE TYPE incident_severity AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE incident_status AS ENUM ('ACTIVE', 'RESOLVED');

CREATE TYPE notification_channel AS ENUM ('PUSH', 'SMS', 'IN_APP');
CREATE TYPE notification_status AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'FAILED');

-- ==============================================================================
-- 3. Core Identity & Organization Entities
-- ==============================================================================

-- 3.1 Organizations (Root Tenant Boundary)
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  org_type org_type NOT NULL DEFAULT 'SCHOOL',
  status org_status NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3.2 School Campuses
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50) NOT NULL,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  geofence_radius_meters INT NOT NULL DEFAULT 200,
  contact_phone VARCHAR(20) NOT NULL,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_school_code_per_org UNIQUE (organization_id, code)
);

-- 3.3 User Profiles (Links to Supabase auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY, -- Must match auth.users.id
  phone_number VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  is_phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3.4 Role Assignments
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  role role_type NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_profile_org_role UNIQUE (profile_id, organization_id, role)
);

-- ==============================================================================
-- 4. Student, Guardian & Custody Entities
-- ==============================================================================

-- 4.1 Students Master
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  admission_number VARCHAR(100) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  grade VARCHAR(20) NOT NULL,
  section VARCHAR(20) NOT NULL,
  registration_token_hash VARCHAR(255),
  token_expires_at TIMESTAMPTZ,
  status student_status NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_school_admission UNIQUE (school_id, admission_number)
);

-- 4.2 Guardians Master
CREATE TABLE guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
  is_legal_guardian BOOLEAN NOT NULL DEFAULT TRUE,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4.3 Student-Guardian Links
CREATE TABLE student_guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  relationship_type guardian_relationship NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  receives_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  can_authorize_pickup BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_guardian UNIQUE (student_id, guardian_id)
);

-- 4.4 Student Emergency Contacts (Strictly Fallback Contacts — NO Pickup Authorization)
CREATE TABLE student_emergency_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  contact_name VARCHAR(150) NOT NULL,
  phone_number VARCHAR(20) NOT NULL,
  relationship_description VARCHAR(100) NOT NULL,
  priority_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4.5 Authorized Pickup Persons (Recurring Pre-Cleared Non-Parent Handover)
CREATE TABLE authorized_pickup_persons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  phone_number VARCHAR(20) NOT NULL,
  relationship_description VARCHAR(100) NOT NULL,
  photograph_url TEXT NOT NULL,
  id_proof_type VARCHAR(50),
  id_proof_number_hash VARCHAR(255),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4.6 Temporary Handover Records (Single-Day Single-Use PIN Handover)
CREATE TABLE temporary_handover_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  authorized_date DATE NOT NULL,
  trip_id UUID, -- Optional linkage to specific trip
  recipient_name VARCHAR(150) NOT NULL,
  recipient_phone VARCHAR(20) NOT NULL,
  pin_hash VARCHAR(255) NOT NULL,
  status handover_status NOT NULL DEFAULT 'PENDING',
  verified_by_attendant_id UUID,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_date_handover UNIQUE (student_id, authorized_date)
);

-- ==============================================================================
-- 5. Fleet, Drivers & Attendants Entities
-- ==============================================================================

-- 5.1 Vehicles Master
CREATE TABLE vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  school_id UUID REFERENCES schools(id) ON DELETE SET NULL,
  plate_number VARCHAR(30) NOT NULL UNIQUE,
  vehicle_type vehicle_type NOT NULL DEFAULT 'BUS',
  passenger_capacity INT NOT NULL,
  status vehicle_status NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5.2 Vehicle Documents (FC, RC, Insurance, Permits)
CREATE TABLE vehicle_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  document_type document_type NOT NULL,
  document_number VARCHAR(100) NOT NULL,
  expiry_date DATE NOT NULL,
  document_url TEXT NOT NULL,
  verification_status document_status NOT NULL DEFAULT 'PENDING_REVIEW',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_vehicle_doc_type UNIQUE (vehicle_id, document_type)
);

-- 5.3 Drivers Master
CREATE TABLE drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  license_number VARCHAR(50) NOT NULL UNIQUE,
  license_expiry DATE NOT NULL,
  badge_number VARCHAR(50),
  shift_pin_hash VARCHAR(255) NOT NULL,
  consecutive_pin_failures INT NOT NULL DEFAULT 0,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status verification_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5.4 Attendants Master
CREATE TABLE attendants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  employee_id VARCHAR(50),
  verification_status verification_status NOT NULL DEFAULT 'APPROVED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 6. Routes, Stops & Assignments Entities
-- ==============================================================================

-- 6.1 Routes Master
CREATE TABLE routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  name VARCHAR(150) NOT NULL,
  route_type route_type NOT NULL DEFAULT 'MORNING_PICKUP',
  polyline_geometry TEXT,
  estimated_duration_minutes INT NOT NULL,
  total_distance_km NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_school_route_name_type UNIQUE (school_id, name, route_type)
);

-- 6.2 Route Stops
CREATE TABLE route_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  sequence_index INT NOT NULL,
  stop_name VARCHAR(150) NOT NULL,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  geofence_radius_meters INT NOT NULL DEFAULT 50,
  planned_arrival_time TIME NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_route_stop_sequence UNIQUE (route_id, sequence_index)
);

-- 6.3 Student Route Assignments
CREATE TABLE student_route_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE UNIQUE,
  morning_route_id UUID REFERENCES routes(id) ON DELETE SET NULL,
  morning_pickup_stop_id UUID REFERENCES route_stops(id) ON DELETE SET NULL,
  afternoon_route_id UUID REFERENCES routes(id) ON DELETE SET NULL,
  afternoon_drop_stop_id UUID REFERENCES route_stops(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 7. Daily Trips, Live State & Telemetry History
-- ==============================================================================

-- 7.1 Trips Master
CREATE TABLE trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  route_id UUID NOT NULL REFERENCES routes(id) ON DELETE RESTRICT,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
  attendant_id UUID REFERENCES attendants(id) ON DELETE SET NULL,
  trip_date DATE NOT NULL,
  session_type trip_session_type NOT NULL,
  status trip_status NOT NULL DEFAULT 'SCHEDULED',
  scheduled_start TIMESTAMPTZ NOT NULL,
  actual_start TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_trip_route_date_session UNIQUE (route_id, trip_date, session_type)
);

-- 7.2 Hot Cache: Latest Known Vehicle Location (1 Row per Trip)
CREATE TABLE trip_live_location (
  trip_id UUID PRIMARY KEY REFERENCES trips(id) ON DELETE CASCADE,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  speed_kmh NUMERIC(5, 2) NOT NULL,
  heading NUMERIC(5, 2) NOT NULL,
  accuracy_meters NUMERIC(6, 2) NOT NULL,
  battery_pct INT NOT NULL,
  is_charging BOOLEAN NOT NULL DEFAULT FALSE,
  device_timestamp TIMESTAMPTZ NOT NULL,
  server_received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7.3 Historical Downsampled Telemetry Logs
CREATE TABLE trip_location_logs (
  id BIGSERIAL,
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  client_sequence BIGINT,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  speed_kmh NUMERIC(5, 2),
  heading NUMERIC(5, 2),
  accuracy_meters NUMERIC(6, 2),
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id, recorded_at)
) PARTITION BY RANGE (recorded_at);

-- 7.4 Trip Student Roster & Boarding State
CREATE TABLE trip_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  route_stop_id UUID NOT NULL REFERENCES route_stops(id) ON DELETE RESTRICT,
  status boarding_status NOT NULL DEFAULT 'PENDING',
  marked_by_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  marked_at TIMESTAMPTZ,
  latitude_at_marking NUMERIC(10, 7),
  longitude_at_marking NUMERIC(10, 7),
  distance_from_stop_meters NUMERIC(7, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_trip_student UNIQUE (trip_id, student_id)
);

-- ==============================================================================
-- 8. Exceptions, Incidents & Governance Entities
-- ==============================================================================

-- 8.1 Student Absences (Parent-Reported with Advance Cutoff)
CREATE TABLE student_absences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE RESTRICT,
  absence_date DATE NOT NULL,
  session absence_session NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_absence_date_session UNIQUE (student_id, absence_date, session)
);

-- 8.2 Temporary Stop Changes (Single-Day Reassignments)
CREATE TABLE temporary_stop_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  effective_date DATE NOT NULL,
  session trip_session_type NOT NULL,
  original_stop_id UUID NOT NULL REFERENCES route_stops(id) ON DELETE RESTRICT,
  target_stop_id UUID NOT NULL REFERENCES route_stops(id) ON DELETE RESTRICT,
  requested_by_guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE RESTRICT,
  status stop_change_status NOT NULL DEFAULT 'PENDING',
  approved_by_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_stop_change_date UNIQUE (student_id, effective_date, session)
);

-- 8.3 Incidents & Emergency Reports
CREATE TABLE incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  category incident_category NOT NULL,
  severity incident_severity NOT NULL,
  description TEXT NOT NULL,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  relief_vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  status incident_status NOT NULL DEFAULT 'ACTIVE',
  reported_by_profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8.4 Emergency Campus Closures
CREATE TABLE emergency_campus_closures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  closure_date DATE NOT NULL,
  reason_category VARCHAR(100) NOT NULL,
  official_announcement_text TEXT NOT NULL,
  declared_by_profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_school_closure_date UNIQUE (school_id, closure_date)
);

-- 8.5 Notifications Audit Log
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  channel notification_channel NOT NULL DEFAULT 'PUSH',
  delivery_status notification_status NOT NULL DEFAULT 'QUEUED',
  failure_reason TEXT,
  metadata JSONB,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8.6 System Audit Logs (Append-Only Governance Log)
CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  school_id UUID REFERENCES schools(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  entity_name VARCHAR(80) NOT NULL,
  entity_id VARCHAR(100) NOT NULL,
  ip_address VARCHAR(45),
  device_fingerprint VARCHAR(255),
  payload_before JSONB,
  payload_after JSONB,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
