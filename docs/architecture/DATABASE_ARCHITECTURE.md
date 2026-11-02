# SchoolRide — Database Architecture & Relational Data Model

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Database Architect & Backend Lead  
**Scope:** PostgreSQL 16 Schema Design, Entity Relationships, Constraints, Partitioning, and Retention  

---

## 1. Relational Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ SCHOOLS : owns
    ORGANIZATIONS ||--o{ USER_ROLES : governs
    ORGANIZATIONS ||--o{ VEHICLES : operates
    ORGANIZATIONS ||--o{ DRIVERS : employs
    ORGANIZATIONS ||--o{ ATTENDANTS : employs
    ORGANIZATIONS ||--o{ SUBSCRIPTIONS : billed_under

    SCHOOLS ||--o{ STUDENTS : enrolls
    SCHOOLS ||--o{ ROUTES : defines
    SCHOOLS ||--o{ TRIPS : schedules

    PROFILES ||--o{ USER_ROLES : holds
    PROFILES ||--o{ GUARDIANS : registers_as
    PROFILES ||--o{ DRIVERS : registers_as
    PROFILES ||--o{ ATTENDANTS : registers_as

    STUDENTS ||--o{ STUDENT_GUARDIANS : links
    GUARDIANS ||--o{ STUDENT_GUARDIANS : links
    STUDENTS ||--o{ AUTHORIZED_PICKUP_PERSONS : authorizes
    STUDENTS ||--o{ TEMPORARY_HANDOVER_RECORDS : generates_pin_for
    STUDENTS ||--o{ STUDENT_ROUTE_ASSIGNMENTS : assigned_to
    STUDENTS ||--o{ STUDENT_ABSENCES : reports_absence
    STUDENTS ||--o{ TEMPORARY_STOP_CHANGES : requests_stop_change

    ROUTES ||--o{ ROUTE_STOPS : contains
    ROUTES ||--o{ TRIPS : executed_as
    ROUTE_STOPS ||--o{ STUDENT_ROUTE_ASSIGNMENTS : pickup_drop_point

    VEHICLES ||--o{ VEHICLE_DOCUMENTS : compliance_files
    VEHICLES ||--o{ TRIPS : assigned_to

    DRIVERS ||--o{ TRIPS : operates
    ATTENDANTS ||--o{ TRIPS : assists

    TRIPS ||--o{ TRIP_STUDENTS : boards
    TRIPS ||--|| TRIP_LIVE_LOCATION : current_state
    TRIPS ||--o{ TRIP_LOCATION_LOGS : breadcrumbs
    TRIPS ||--o{ INCIDENTS : logs

    PROFILES ||--o{ NOTIFICATIONS : receives
    ORGANIZATIONS ||--o{ AUDIT_LOGS : audits
```

---

## 2. Data Classification Matrix

To optimize database throughput and cost, data is classified into 4 distinct storage and indexing tiers:

| Tier | Characteristics | Examples | Storage & Retention Strategy |
| :--- | :--- | :--- | :--- |
| **Tier 1: Permanent Master Data** | Slow-changing, business-critical, highly relational. | `organizations`, `schools`, `profiles`, `students`, `guardians`, `vehicles`, `routes`, `route_stops`. | Standard indexed PostgreSQL tables. Never deleted; soft deletes (`deleted_at`) used for offboarding. |
| **Tier 2: Transactional Operational Data** | Generated daily, moderate volume, requires ACID integrity and foreign key guarantees. | `trips`, `trip_students`, `student_absences`, `temporary_stop_changes`, `incidents`, `notifications`. | Retained for **7 years** to satisfy institutional compliance and audit requirements. |
| **Tier 3: Hot Ephemeral State** | High write frequency (every 3 seconds per bus), read constantly by parents during trips. | `trip_live_location`. | Exactly **1 row per active trip**. Overwritten via `UPSERT`. Minimal indexes. Unlogged or lightweight write path. |
| **Tier 4: High-Frequency Telemetry History** | Massive volume (~1,200 points/hr per bus), append-only, analytical value decays rapidly. | `trip_location_logs`. | **Partitioned monthly by range (`recorded_at`)**. Downsampled to 30-second intervals. Automatically dropped or archived to cold object storage after **30 days** via `pg_cron`. |

---

## 3. Comprehensive Entity Dictionary & Constraints

### 3.1 Organization & School Tier

#### 1. `organizations`
* **Purpose:** Multi-tenant root. Every school, operator, and administrative entity belongs to an organization.
* **Fields:** `id (UUID PK)`, `name (VARCHAR)`, `slug (VARCHAR UNIQUE)`, `org_type (ENUM: 'SCHOOL', 'OPERATOR', 'SOCIETY')`, `status (ENUM: 'ACTIVE', 'SUSPENDED')`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** Unique slug used for tenant subdomain routing.

#### 2. `schools`
* **Purpose:** Represents a physical educational campus belonging to an organization.
* **Fields:** `id (UUID PK)`, `organization_id (UUID FK -> organizations.id)`, `name (VARCHAR)`, `code (VARCHAR UNIQUE)`, `latitude (NUMERIC(10,7))`, `longitude (NUMERIC(10,7))`, `geofence_radius_meters (INT DEFAULT 200)`, `contact_phone (VARCHAR)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** Coordinates define the school campus geofence. `latitude` must be between -90 and 90, `longitude` between -180 and 180.

### 3.2 Identity, Roles & User Management

#### 3. `profiles`
* **Purpose:** Extends `auth.users`. Contains user demographic details and communication channels.
* **Fields:** `id (UUID PK -> auth.users.id ON DELETE CASCADE)`, `phone_number (VARCHAR(15) UNIQUE NOT NULL)`, `full_name (VARCHAR NOT NULL)`, `avatar_url (TEXT)`, `is_phone_verified (BOOLEAN DEFAULT FALSE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** Phone number validated against standard E.164 format (+91 for India).

#### 4. `user_roles`
* **Purpose:** Many-to-many role assignment decoupling identity from organizational authority.
* **Fields:** `id (UUID PK)`, `profile_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `organization_id (UUID FK -> organizations.id ON DELETE CASCADE)`, `school_id (UUID FK -> schools.id NULLABLE)`, `role (ENUM: 'SUPER_ADMIN', 'ORG_ADMIN', 'SCHOOL_ADMIN', 'DISPATCHER', 'DRIVER', 'ATTENDANT', 'PARENT')`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(profile_id, organization_id, role)`. A `SCHOOL_ADMIN` must have a non-null `school_id`.

### 3.3 Student, Guardian & Custody Tier

#### 5. `students`
* **Purpose:** Student master record within a specific school campus.
* **Fields:** `id (UUID PK)`, `school_id (UUID FK -> schools.id ON DELETE RESTRICT)`, `admission_number (VARCHAR NOT NULL)`, `first_name (VARCHAR NOT NULL)`, `last_name (VARCHAR NOT NULL)`, `grade (VARCHAR NOT NULL)`, `section (VARCHAR NOT NULL)`, `registration_token_hash (VARCHAR NULLABLE)`, `token_expires_at (TIMESTAMPTZ NULLABLE)`, `status (ENUM: 'ACTIVE', 'TRANSPORT_SUSPENDED', 'ALUMNI') DEFAULT 'ACTIVE'`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(school_id, admission_number)`. Prevents duplicate student entries within the same school.

#### 6. `guardians`
* **Purpose:** Master record for parents and legal guardians.
* **Fields:** `id (UUID PK)`, `profile_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `is_legal_guardian (BOOLEAN DEFAULT TRUE)`, `address (TEXT)`, `created_at (TIMESTAMPTZ)`.

#### 7. `student_guardians`
* **Purpose:** Granular parent-child relationship mapping with custody and communication permissions.
* **Fields:** `id (UUID PK)`, `student_id (UUID FK -> students.id ON DELETE CASCADE)`, `guardian_id (UUID FK -> guardians.id ON DELETE CASCADE)`, `relationship_type (ENUM: 'FATHER', 'MOTHER', 'COURT_GUARDIAN', 'OTHER')`, `is_primary (BOOLEAN DEFAULT FALSE)`, `receives_alerts (BOOLEAN DEFAULT TRUE)`, `can_authorize_pickup (BOOLEAN DEFAULT TRUE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(student_id, guardian_id)`. Business rule constraint: Exactly one guardian can be flagged `is_primary = TRUE` per student.

#### 8. `authorized_pickup_persons`
* **Purpose:** Pre-registered non-parent adults cleared for recurring physical child custody.
* **Fields:** `id (UUID PK)`, `student_id (UUID FK -> students.id ON DELETE CASCADE)`, `full_name (VARCHAR NOT NULL)`, `phone_number (VARCHAR(15) NOT NULL)`, `relationship_description (VARCHAR)`, `photograph_url (TEXT NOT NULL)`, `id_proof_type (VARCHAR)`, `id_proof_number_hash (VARCHAR)`, `is_active (BOOLEAN DEFAULT TRUE)`, `created_by_guardian_id (UUID FK -> guardians.id)`, `created_at (TIMESTAMPTZ)`.

#### 9. `temporary_handover_records`
* **Purpose:** Single-day, single-use handover PINs for ad-hoc child collection.
* **Fields:** `id (UUID PK)`, `student_id (UUID FK -> students.id ON DELETE CASCADE)`, `authorized_date (DATE NOT NULL)`, `trip_id (UUID FK -> trips.id NULLABLE)`, `recipient_name (VARCHAR NOT NULL)`, `recipient_phone (VARCHAR(15) NOT NULL)`, `pin_hash (VARCHAR NOT NULL)`, `status (ENUM: 'PENDING', 'VERIFIED', 'EXPIRED') DEFAULT 'PENDING'`, `verified_by_attendant_id (UUID NULLABLE)`, `verified_at (TIMESTAMPTZ NULLABLE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(student_id, authorized_date)`. PINs expire at midnight of the authorized date.

### 3.4 Fleet, Drivers & Vehicles Tier

#### 10. `vehicles`
* **Purpose:** Transport assets operated by an organization.
* **Fields:** `id (UUID PK)`, `organization_id (UUID FK -> organizations.id)`, `plate_number (VARCHAR(20) UNIQUE NOT NULL)`, `vehicle_type (ENUM: 'BUS', 'MINIBUS', 'VAN', 'AUTO')`, `passenger_capacity (INT NOT NULL)`, `status (ENUM: 'ACTIVE', 'MAINTENANCE', 'GROUNDED') DEFAULT 'ACTIVE'`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `passenger_capacity > 0`. `plate_number` formatted to Indian RTO standards (e.g., TS09UA1234).

#### 11. `vehicle_documents`
* **Purpose:** Regulatory compliance tracking for RTO documents (FC, RC, Insurance, PUC).
* **Fields:** `id (UUID PK)`, `vehicle_id (UUID FK -> vehicles.id ON DELETE CASCADE)`, `document_type (ENUM: 'FITNESS_CERTIFICATE', 'INSURANCE', 'PERMIT', 'REGISTRATION_RC', 'POLLUTION_PUC')`, `document_number (VARCHAR NOT NULL)`, `expiry_date (DATE NOT NULL)`, `document_url (TEXT NOT NULL)`, `verification_status (ENUM: 'VERIFIED', 'PENDING_REVIEW', 'EXPIRED')`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(vehicle_id, document_type)`. If `document_type IN ('FITNESS_CERTIFICATE', 'INSURANCE')` has `expiry_date < CURRENT_DATE`, a trigger automatically transitions `vehicles.status` to `'GROUNDED'`.

#### 12. `drivers`
* **Purpose:** Professional commercial driver records.
* **Fields:** `id (UUID PK)`, `profile_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `organization_id (UUID FK -> organizations.id)`, `license_number (VARCHAR(30) UNIQUE NOT NULL)`, `license_expiry (DATE NOT NULL)`, `badge_number (VARCHAR(30))`, `shift_pin_hash (VARCHAR(255) NOT NULL)`, `consecutive_pin_failures (INT DEFAULT 0)`, `is_locked (BOOLEAN DEFAULT FALSE)`, `verification_status (ENUM: 'PENDING', 'APPROVED', 'SUSPENDED') DEFAULT 'PENDING'`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `license_expiry >= CURRENT_DATE` during assignment.

#### 13. `attendants`
* **Purpose:** Vehicle conductors, aayahs, or assistants conducting student check-ins.
* **Fields:** `id (UUID PK)`, `profile_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `organization_id (UUID FK -> organizations.id)`, `employee_id (VARCHAR)`, `verification_status (ENUM: 'PENDING', 'APPROVED', 'SUSPENDED') DEFAULT 'APPROVED'`, `created_at (TIMESTAMPTZ)`.

### 3.5 Routes, Stops & Schedules Tier

#### 14. `routes`
* **Purpose:** Planned geographic journeys. Directional routes are split between morning and afternoon.
* **Fields:** `id (UUID PK)`, `school_id (UUID FK -> schools.id ON DELETE RESTRICT)`, `name (VARCHAR NOT NULL)`, `route_type (ENUM: 'MORNING_PICKUP', 'AFTERNOON_DROP', 'SPECIAL')`, `polyline_geometry (TEXT NULLABLE)`, `estimated_duration_minutes (INT NOT NULL)`, `total_distance_km (NUMERIC(5,2))`, `is_active (BOOLEAN DEFAULT TRUE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(school_id, name, route_type)`.

#### 15. `route_stops`
* **Purpose:** Ordered stopping locations along a route.
* **Fields:** `id (UUID PK)`, `route_id (UUID FK -> routes.id ON DELETE CASCADE)`, `sequence_index (INT NOT NULL)`, `stop_name (VARCHAR NOT NULL)`, `latitude (NUMERIC(10,7) NOT NULL)`, `longitude (NUMERIC(10,7) NOT NULL)`, `geofence_radius_meters (INT DEFAULT 50)`, `planned_arrival_time (TIME NOT NULL)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(route_id, sequence_index)`. Ensures sequential ordering without index collisions. Coordinates bounded to valid geographic ranges.

#### 16. `student_route_assignments`
* **Purpose:** Links enrolled students to their designated pickup and drop-off stops.
* **Fields:** `id (UUID PK)`, `student_id (UUID FK -> students.id ON DELETE CASCADE)`, `morning_route_id (UUID FK -> routes.id NULLABLE)`, `morning_pickup_stop_id (UUID FK -> route_stops.id NULLABLE)`, `afternoon_route_id (UUID FK -> routes.id NULLABLE)`, `afternoon_drop_stop_id (UUID FK -> route_stops.id NULLABLE)`, `is_active (BOOLEAN DEFAULT TRUE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(student_id)`. A student can only possess one active route assignment bundle at a time.

### 3.6 Daily Trips & Telemetry Tier

#### 17. `trips`
* **Purpose:** Concrete operational instance of a route executed on a specific date by an assigned vehicle, driver, and attendant.
* **Fields:** `id (UUID PK)`, `school_id (UUID FK -> schools.id)`, `route_id (UUID FK -> routes.id)`, `vehicle_id (UUID FK -> vehicles.id)`, `driver_id (UUID FK -> drivers.id)`, `attendant_id (UUID FK -> attendants.id NULLABLE)`, `trip_date (DATE NOT NULL)`, `session_type (ENUM: 'MORNING', 'AFTERNOON')`, `status (ENUM: 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') DEFAULT 'SCHEDULED'`, `scheduled_start (TIMESTAMPTZ NOT NULL)`, `actual_start (TIMESTAMPTZ NULLABLE)`, `actual_end (TIMESTAMPTZ NULLABLE)`, `cancellation_reason (TEXT NULLABLE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(route_id, trip_date, session_type)`. Prevents duplicate trips from being scheduled for the same route and shift.

#### 18. `trip_live_location`
* **Purpose:** Tier 3 Hot Cache. Stores the single latest known telemetry fix per active trip.
* **Fields:** `trip_id (UUID PK -> trips.id ON DELETE CASCADE)`, `latitude (NUMERIC(10,7) NOT NULL)`, `longitude (NUMERIC(10,7) NOT NULL)`, `speed_kmh (NUMERIC(5,2) NOT NULL)`, `heading (NUMERIC(5,2) NOT NULL)`, `accuracy_meters (NUMERIC(6,2) NOT NULL)`, `battery_pct (INT NOT NULL)`, `is_charging (BOOLEAN DEFAULT FALSE)`, `device_timestamp (TIMESTAMPTZ NOT NULL)`, `server_received_at (TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`.
* **Indexes:** Primary Key index on `trip_id` only. Overwritten every 3 seconds via `UPSERT`.

#### 19. `trip_location_logs` (Partitioned Table)
* **Purpose:** Tier 4 Telemetry Breadcrumbs. Downsampled historical trajectory for dispute resolution.
* **Fields:** `id (BIGSERIAL)`, `trip_id (UUID NOT NULL)`, `latitude (NUMERIC(10,7) NOT NULL)`, `longitude (NUMERIC(10,7) NOT NULL)`, `speed_kmh (NUMERIC(5,2))`, `heading (NUMERIC(5,2))`, `accuracy_meters (NUMERIC(6,2))`, `recorded_at (TIMESTAMPTZ NOT NULL)`.
* **Partitioning:** `PARTITION BY RANGE (recorded_at)`. Monthly partitions created automatically (e.g., `trip_location_logs_2026_11`).
* **Retention:** Dropped after 30 days via `pg_cron` routine.

#### 20. `trip_students`
* **Purpose:** Discrete student attendance state during a specific trip.
* **Fields:** `id (UUID PK)`, `trip_id (UUID FK -> trips.id ON DELETE CASCADE)`, `student_id (UUID FK -> students.id ON DELETE RESTRICT)`, `route_stop_id (UUID FK -> route_stops.id)`, `status (ENUM: 'PENDING', 'BOARDED', 'DROPPED', 'ABSENT', 'EXCUSED_ABSENCE', 'NO_SHOW') DEFAULT 'PENDING'`, `marked_by_profile_id (UUID FK -> profiles.id NULLABLE)`, `marked_at (TIMESTAMPTZ NULLABLE)`, `latitude_at_marking (NUMERIC(10,7) NULLABLE)`, `longitude_at_marking (NUMERIC(10,7) NULLABLE)`, `distance_from_stop_meters (NUMERIC(7,2) NULLABLE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(trip_id, student_id)`. Every student appears exactly once per trip roster.

### 3.7 Operational Exceptions & Governance Tier

#### 21. `student_absences`
* **Purpose:** Parent-initiated student absence reports with advance cutoffs.
* **Fields:** `id (UUID PK)`, `student_id (UUID FK -> students.id ON DELETE CASCADE)`, `guardian_id (UUID FK -> guardians.id)`, `absence_date (DATE NOT NULL)`, `session (ENUM: 'MORNING', 'AFTERNOON', 'BOTH') NOT NULL`, `reason (TEXT)`, `created_at (TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`.
* **Constraints:** `UNIQUE(student_id, absence_date, session)`.

#### 22. `temporary_stop_changes`
* **Purpose:** Single-day ad-hoc stop adjustments along an authorized route.
* **Fields:** `id (UUID PK)`, `student_id (UUID FK -> students.id ON DELETE CASCADE)`, `effective_date (DATE NOT NULL)`, `session (ENUM: 'MORNING', 'AFTERNOON') NOT NULL`, `original_stop_id (UUID FK -> route_stops.id)`, `target_stop_id (UUID FK -> route_stops.id)`, `requested_by_guardian_id (UUID FK -> guardians.id)`, `status (ENUM: 'PENDING', 'APPROVED', 'REJECTED') DEFAULT 'PENDING'`, `approved_by_profile_id (UUID NULLABLE)`, `created_at (TIMESTAMPTZ)`.
* **Constraints:** `UNIQUE(student_id, effective_date, session)`. Trigger verifies that `target_stop_id` belongs to the student's authorized route.

#### 23. `incidents`
* **Purpose:** Operational emergencies, mechanical breakdowns, traffic delays, and SOS alerts.
* **Fields:** `id (UUID PK)`, `trip_id (UUID FK -> trips.id ON DELETE CASCADE)`, `category (ENUM: 'BREAKDOWN', 'TRAFFIC_DELAY', 'ACCIDENT', 'MEDICAL_EMERGENCY', 'DETOUR', 'SOS') NOT NULL`, `severity (ENUM: 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL`, `description (TEXT NOT NULL)`, `latitude (NUMERIC(10,7) NULLABLE)`, `longitude (NUMERIC(10,7) NULLABLE)`, `relief_vehicle_id (UUID FK -> vehicles.id NULLABLE)`, `status (ENUM: 'ACTIVE', 'RESOLVED') DEFAULT 'ACTIVE'`, `reported_by_profile_id (UUID FK -> profiles.id)`, `resolved_at (TIMESTAMPTZ NULLABLE)`, `created_at (TIMESTAMPTZ)`.

#### 24. `notifications`
* **Purpose:** Audit log of outbound push, SMS, and in-app communications.
* **Fields:** `id (UUID PK)`, `recipient_profile_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `title (VARCHAR NOT NULL)`, `body (TEXT NOT NULL)`, `channel (ENUM: 'PUSH', 'SMS', 'IN_APP') NOT NULL`, `delivery_status (ENUM: 'QUEUED', 'SENT', 'DELIVERED', 'FAILED') DEFAULT 'QUEUED'`, `failure_reason (TEXT NULLABLE)`, `metadata (JSONB NULLABLE)`, `sent_at (TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`.

#### 25. `audit_logs`
* **Purpose:** Tamper-evident, immutable audit trail for administrative governance and compliance.
* **Fields:** `id (BIGSERIAL PK)`, `actor_profile_id (UUID NULLABLE)`, `organization_id (UUID NOT NULL)`, `action (VARCHAR(50) NOT NULL)`, `entity_name (VARCHAR(50) NOT NULL)`, `entity_id (VARCHAR(50) NOT NULL)`, `ip_address (VARCHAR(45))`, `device_fingerprint (VARCHAR(255))`, `payload_before (JSONB NULLABLE)`, `payload_after (JSONB NULLABLE)`, `recorded_at (TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`.
* **Security Rule:** PostgreSQL trigger revokes `UPDATE` and `DELETE` on this table for all database users including service accounts.

---

## 4. Indexing & Query Optimization Strategy

```sql
-- Conceptual composite indexes required for sub-millisecond query performance:

-- 1. High-speed lookup of active trips for TOCC Live Fleet View
CREATE INDEX idx_trips_tocc_active ON trips (school_id, status) WHERE status = 'IN_PROGRESS';

-- 2. Fast retrieval of students assigned to an active trip
CREATE INDEX idx_trip_students_lookup ON trip_students (trip_id, status);

-- 3. Parent live location lookup
CREATE INDEX idx_parent_active_tracking ON trip_live_location (trip_id);

-- 4. Route stop sequencing
CREATE INDEX idx_route_stops_ordered ON route_stops (route_id, sequence_index ASC);

-- 5. Student lookup by school and admission number
CREATE INDEX idx_students_school_adm ON students (school_id, admission_number);
```
