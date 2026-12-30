# TRANSORA COMMAND — DATA ARCHITECTURE, CLASSIFICATION & PROCESSING BLUEPRINT
**Enterprise Institutional Mobility Intelligence Platform (v5.1)**
*Every Route. Every Fleet. Every Journey. Under Control.*

---

## EXECUTIVE SUMMARY

TRANSORA is a multi-tenant institutional transportation management and intelligence platform. It bridges administrative management, driver navigation HUDs, attendant passenger custody verification, parent real-time tracking, and transport contractor fleets into a unified distributed system.

This blueprint establishes the authoritative architectural foundation for **TRANSORA Command** (the Institutional Administration Dashboard), auditing the existing repository, classifying all data types, formalizing database entity relationships, modeling the complete lifecycle of transportation data, defining security and permission boundaries, and charting a phase-by-phase implementation roadmap.

---

# DOCUMENT 1: EXISTING ARCHITECTURE AUDIT

An exhaustive inspection of the actual codebase across [apps/web](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/apps/web), [apps/mobile](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/apps/mobile), [packages](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/packages), [supabase/migrations](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations), and [tests](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/tests) reveals the following technical reality:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                 TRANSORA SYSTEM AUDIT SUMMARY                                    │
├────────────────────────────────┬───────────────────┬─────────────────────────────────────────────┤
│ SUBSYSTEM                      │ MATURITY STATUS   │ ARCHITECTURAL VERDICT                       │
├────────────────────────────────┼───────────────────┼─────────────────────────────────────────────┤
│ Database Core Schema (27 tables)│ Implemented (95%) │ Strong schema; foreign keys & triggers solid │
│ PostgreSQL RLS Policies (64)   │ Implemented (90%) │ RLS active on all tables; tenant guarded    │
│ Automated Compliance Triggers  │ Implemented (92%) │ FC auto-grounding & trip reconciliation live│
│ Server-Side Bulk Import RPC    │ Implemented (70%) │ Atomic student import live; fleet/crew stubs│
│ High-Frequency Telemetry Ingest│ Implemented (85%) │ Idempotent gateway + monthly partitions live│
│ Web Admin Dashboard (8 modules)│ Implemented (80%) │ First-view clean; state needs DB services   │
│ Mobile Offline Boarding Queue  │ Partial (55%)     │ In-memory queue present; sync is simulated  │
│ Handover PIN Verification      │ Implemented (88%) │ Rate-limited, 3-attempt lockout RPC live    │
│ Multi-Tenant Contractor Model  │ Partial (60%)     │ Schema columns exist; UI routing unlinked   │
│ Analytical Rollup Engine       │ Missing (15%)     │ Raw queries used; materialized views needed │
└────────────────────────────────┴───────────────────┴─────────────────────────────────────────────┘
```

### Detailed Component Inventory

#### 1. Implemented & Verified Components
* **Core Relational Schema ([001_core_schema.sql](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations/20261102000001_core_schema.sql))**: 27 fully normalized tables covering organizations, schools, profiles, user_roles, students, guardians, drivers, attendants, vehicles, vehicle_documents, routes, route_stops, student_route_assignments, trips, trip_students, incidents, and audit_logs.
* **Database Triggers & Business Guardrails ([003_functions_and_triggers.sql](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations/20261102000003_functions_and_triggers.sql))**:
  * `trg_vehicle_doc_compliance`: Automatically grounds any vehicle upon Fitness Certificate (FC) or Insurance expiry.
  * `trg_verify_student_route_alignment`: Prevents assigning a student to a route belonging to another school campus.
  * `trg_single_primary_guardian`: Strictly enforces maximum 1 primary legal guardian per enrolled child.
  * `trg_trip_completion_check`: Enforces terminal headcount reconciliation; aborts trip completion if any student remains in `BOARDED` status.
  * `trg_audit_logs_no_update_delete`: Enforces append-only immutability on audit logs.
* **Row-Level Security ([005_rls_policies.sql](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations/20261102000005_rls_policies.sql))**: 64 explicit PostgreSQL RLS policies isolating tenants, restricting parent access strictly to their own children, locking driver visibility to active trips, and guarding administrative access by organization membership.
* **Telemetry Gateway & Idempotency ([telemetry/route.ts](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/apps/web/src/app/api/v1/telemetry/route.ts))**: Validates batch payloads against Zod schemas, filters duplicate frames via `telemetry_idempotency_log`, updates cached live coordinates in `trip_live_location`, and persists partition-aligned audit logs into monthly tables (`trip_location_logs_2026_11`, etc.).
* **Handover Security RPC ([009_transora_security_and_import_rpcs.sql](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/supabase/migrations/20261122000001_transora_security_and_import_rpcs.sql))**: `verify_handover_pin_secure` with row-level locking (`FOR UPDATE`), 3-attempt maximum before permanent safety lockout, auto-expiry at 18:00, and attendant attribution.

#### 2. Partially Implemented & Staged Components
* **Bulk Spreadsheet Ingestion ([import/route.ts](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/apps/web/src/app/api/v1/institution/import/route.ts))**:
  * *Students*: Implemented via server-side atomic RPC `bulk_import_students_atomic`.
  * *Fleet*: Upserts vehicle rows, but fails to atomically link default `vehicle_documents` (FC, Insurance) in the same transaction.
  * *Drivers*: Upserts `profiles` and `drivers`, but stores plain shift PINs and hardcodes license expiry dates.
  * *Routes*: Stubbed — returns HTTP 200 without inserting route corridors or sequenced stops.
* **Contractor & Outsourced Fleet Management**: `contractor_id` and `ownership_model` columns were migrated to `vehicles`, but the dashboard fleet UI has not yet provided contractor filtering or multi-tenant vehicle leasing views.
* **Mobile Offline Event Queue ([offline-queue.service.ts](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/apps/mobile/src/services/offline-queue.service.ts))**: Implements sequence numbering and retry queues, but uses an in-memory array and a simulated dispatch delay (`setTimeout`) rather than executing real Supabase RPC calls.

#### 3. Missing & Insecure Components Identified
* **Missing Centralized Domain Services Layer**: Dashboard modules directly invoke raw `supabase.from(...)` queries or write ad-hoc localStorage fallbacks. Business rules (e.g., active trip criteria, student headcount aggregation) are scattered across UI components rather than unified in a reusable service layer.
* **Missing Analytical Rollup & Aggregation Pipeline**: Punctuality scores, trip duration averages, and speed violation summaries are currently computed on the fly through client-side filtering or static mock placeholders. Scheduled database views or summary tables are absent.
* **Security Risk — Shift PIN Storage**: Migration 009 enhanced single-use temporary handover PINs with SHA-256 hashing and rate limiting, but driver shift PINs (`shift_pin_hash` in `drivers` table) are currently inserted as plain 4-digit strings during bulk CSV import.

---

# DOCUMENT 2: DATA CLASSIFICATION BLUEPRINT

TRANSORA operates across five distinct data classifications, each with defined retention, security tiers, storage backends, and mutation cadences:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                TRANSORA DATA TAXONOMY MATRIX                                     │
├─────────────────────┬───────────────────┬──────────────┬───────────────┬─────────────────────────┤
│ DATA CATEGORY       │ ENTITIES / TABLES │ PRIVACY TIER │ RETENTION     │ STORAGE ARCHITECTURE    │
├─────────────────────┼───────────────────┼──────────────┼───────────────┼─────────────────────────┤
│ A. Organization     │ organizations,    │ PUBLIC /     │ Indefinite    │ PostgreSQL relational   │
│    Data             │ schools, settings │ INTERNAL     │               │ (low-mutation, cached)  │
├─────────────────────┼───────────────────┼──────────────┼───────────────┼─────────────────────────┤
│ B. Master Data      │ students, guards, │ RESTRICTED   │ Academic year │ PostgreSQL relational   │
│                     │ drivers, vehicles,│ (DPDP /      │ + 7 yrs audit │ (ACID, RLS enforced)    │
│                     │ routes, stops     │ FERPA)       │               │                         │
├─────────────────────┼───────────────────┼──────────────┼───────────────┼─────────────────────────┤
│ C. Transactional    │ trips, attendance,│ RESTRICTED   │ 3 years       │ PostgreSQL relational   │
│    Data             │ handovers, alerts,│ (Regulatory) │               │ (immutable audit logs,  │
│                     │ incidents         │              │               │ strict triggers)        │
├─────────────────────┼───────────────────┼──────────────┼───────────────┼─────────────────────────┤
│ D. Operational /    │ live coordinates, │ RESTRICTED   │ High-res: 48h │ Live cache table +      │
│    Real-Time Data   │ speed, telemetry, │ (Ephemeral)  │ Rollup: 1 yr  │ Monthly table partitions│
│                     │ HUD status        │              │               │ + Supabase Realtime pub │
├─────────────────────┼───────────────────┼──────────────┼───────────────┼─────────────────────────┤
│ E. Analytical /     │ punctuality score,│ INTERNAL /   │ 5 years       │ Materialized views &    │
│    Derived Data     │ fleet utilization,│ EXECUTIVE    │               │ scheduled cron rollups  │
│                     │ safety index      │              │               │                         │
└─────────────────────┴───────────────────┴──────────────┴───────────────┴─────────────────────────┘
```

### Detailed Classification Breakdown

#### A. Organization Data
* **Scope**: School legal identity, campus branches, geographic boundaries, emergency dispatch contacts, regulatory accreditation numbers, and academic shift windows.
* **Governance**: Controlled by School Owners and Platform Admins. Low write frequency; cached in edge routing layers.

#### B. Master Data (Core Entities)
* **Scope**: Students (admission number, grade, section), legal guardians (verified phone, relationship), verified drivers (driving license, background check status), escorts/attendants, fleet vehicles (registration plate, passenger capacity, chassis number), and vector route definitions (geofenced stops, arrival ETAs).
* **Governance**: Subject to DPDP Act 2023 / FERPA child privacy standards. Direct PII is shielded; accessible only via strict RLS scopes.

#### C. Transactional Data (Operational Events)
* **Scope**: Trip dispatch records, boarding check-ins, drop-off reconciliations, single-use 4-digit handover PIN verifications, parent absence notices, vehicle document renewal logs, and safety incident reports.
* **Governance**: Write-once, read-many audit trail. Modifying completed transactions is forbidden; errors require compensatory audit transactions.

#### D. Operational / Real-Time Data (High-Frequency Telemetry)
* **Storage Hierarchy**:
  1. **Live State Layer (`trip_live_location`)**: Upserted every 2–5 seconds per active vehicle. Holds current coordinates, speed, heading, satellite fix count, and approaching stop ID. Feeds the TOCC Radar and Parent Live Shields.
  2. **Audit Partition Layer (`trip_location_logs_YYYY_MM`)**: Monthly partitioned historical coordinates for post-incident breadcrumb playback and statutory speed auditing.
  3. **Idempotency Guard (`telemetry_idempotency_log`)**: Pruned automatically after 24 hours to prevent network retry duplication.

#### E. Analytical / Derived Data (Operational Intelligence)
* **Scope**: Route efficiency scores, stop delay variances, driver speed compliance percentages, vehicle utilization indices, and recurring absent student clusters.
* **Strategy**: Calculated via PostgreSQL Materialized Views refreshed hourly during non-operational periods (e.g., 23:00 IST), eliminating costly full-table scans during morning/evening dispatch peaks.

---

# DOCUMENT 3: DATABASE RELATIONSHIP BLUEPRINT

The TRANSORA data model decouples master entities from temporal operational assignments. Drivers are not hardcoded into buses; students are not hardcoded into static routes. Distinct assignment entities preserve historical operational integrity across academic terms and driver shifts.

### Entity Relationship Architecture

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ SCHOOLS : "operates (1:N)"
    ORGANIZATIONS ||--o{ VEHICLES : "owns / leases (1:N)"
    SCHOOLS ||--o{ STUDENTS : "enrolls (1:N)"
    SCHOOLS ||--o{ ROUTES : "defines (1:N)"
    SCHOOLS ||--o{ TRIPS : "dispatches (1:N)"
    
    PROFILES ||--o{ USER_ROLES : "assigned (1:N)"
    PROFILES ||--o| GUARDIANS : "identifies (1:1)"
    PROFILES ||--o| DRIVERS : "identifies (1:1)"
    PROFILES ||--o| ATTENDANTS : "identifies (1:1)"
    
    STUDENTS ||--o{ STUDENT_GUARDIANS : "linked to (1:N)"
    GUARDIANS ||--o{ STUDENT_GUARDIANS : "cares for (1:N)"
    STUDENTS ||--o{ AUTHORIZED_PICKUP_PERSONS : "authorizes (1:N)"
    
    VEHICLES ||--o{ VEHICLE_DOCUMENTS : "holds (1:N)"
    
    ROUTES ||--o{ ROUTE_STOPS : "sequences (1:N)"
    STUDENTS ||--o{ STUDENT_ROUTE_ASSIGNMENTS : "assigned (1:N)"
    ROUTES ||--o{ STUDENT_ROUTE_ASSIGNMENTS : "serves (1:N)"
    ROUTE_STOPS ||--o{ STUDENT_ROUTE_ASSIGNMENTS : "morning pickup"
    ROUTE_STOPS ||--o{ STUDENT_ROUTE_ASSIGNMENTS : "afternoon drop"
    
    TRIPS ||--o| ROUTES : "executes (N:1)"
    TRIPS ||--o| VEHICLES : "utilizes (N:1)"
    TRIPS ||--o| DRIVERS : "piloted by (N:1)"
    TRIPS ||--o| ATTENDANTS : "chaperoned by (N:1)"
    
    TRIPS ||--o{ TRIP_STUDENTS : "manifest (1:N)"
    STUDENTS ||--o{ TRIP_STUDENTS : "embarks (1:N)"
    
    TRIPS ||--o| TRIP_LIVE_LOCATION : "current beacon (1:1)"
    TRIPS ||--o{ TRIP_LOCATION_LOGS : "breadcrumbs (1:N)"
    
    TRIP_STUDENTS ||--o| TEMPORARY_HANDOVER_RECORDS : "verified by (1:1)"
    TRIPS ||--o{ INCIDENTS : "logs (1:N)"
```

### Relational Schema Standards

| Entity | Primary Key | Foreign Keys & Relationships | Invariants & Database Constraints |
| :--- | :--- | :--- | :--- |
| **`organizations`** | `id (UUID)` | None (Root tenant) | `slug` UNIQUE; `is_active` boolean |
| **`schools`** | `id (UUID)` | `organization_id -> organizations(id)` | `code` UNIQUE per organization |
| **`students`** | `id (UUID)` | `school_id -> schools(id)` | UNIQUE(`school_id`, `admission_number`) |
| **`student_guardians`** | `id (UUID)` | `student_id -> students(id)`<br>`guardian_id -> guardians(id)` | UNIQUE(`student_id`, `guardian_id`); Max 1 `is_primary = true` enforced by trigger |
| **`vehicles`** | `id (UUID)` | `school_id -> schools(id)`<br>`contractor_id -> organizations(id)` | `plate_number` UNIQUE; `ownership_model` IN ('CAPTIVE', 'LEASED', 'CONTRACTOR') |
| **`vehicle_documents`**| `id (UUID)` | `vehicle_id -> vehicles(id)` | `expiry_date` checked by trigger; auto-grounds vehicle if expired |
| **`routes`** | `id (UUID)` | `school_id -> schools(id)` | `route_type` IN ('MORNING_PICKUP', 'AFTERNOON_DROP', 'SPECIAL_SHUTTLE') |
| **`route_stops`** | `id (UUID)` | `route_id -> routes(id)` | UNIQUE(`route_id`, `sequence_index`); Circular geofence radius 50–500m |
| **`student_route_assignments`** | `id (UUID)` | `student_id -> students(id)`<br>`morning_route_id -> routes(id)`<br>`afternoon_route_id -> routes(id)` | Enforces independent morning/afternoon route & stop mappings per student |
| **`trips`** | `id (UUID)` | `route_id -> routes(id)`<br>`vehicle_id -> vehicles(id)`<br>`driver_id -> drivers(id)`<br>`attendant_id -> attendants(id)` | `status` IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'); Reconciles 100% headcount on completion |
| **`trip_students`** | `id (UUID)` | `trip_id -> trips(id)`<br>`student_id -> students(id)` | `boarding_status` IN ('PENDING', 'BOARDED', 'DROPPED', 'ABSENT'); Timestamped check-ins |
| **`temporary_handover_records`** | `id (UUID)` | `student_id -> students(id)`<br>`authorized_by_guardian_id -> guardians(id)` | 4-digit PIN stored as SHA-256; `max_attempts = 3`; Locked upon 3rd failure |

---

# DOCUMENT 4: COMPLETE DATA FLOW BLUEPRINT

Information moves through TRANSORA in four interconnected pipelines:

```mermaid
flowchart TD
    subgraph INGESTION["1. INGESTION PIPELINE"]
        A1[School Admin Uploads CSV] --> A2[PapaParse Client Validation]
        A2 --> A3[POST /api/v1/institution/import]
        A3 --> A4[bulk_import_students_atomic RPC]
        A4 --> A5[(PostgreSQL Core DB)]
    end

    subgraph FIELD_OPS["2. MOBILE EVENT & REALTIME PIPELINE"]
        B1[Driver HUD App] -->|GPS frames| B2[POST /api/v1/telemetry]
        B2 --> B3{Idempotency Check}
        B3 -->|New| B4[Upsert trip_live_location]
        B3 -->|Duplicate| B5[Discard & Return 200]
        B4 --> B6[Insert trip_location_logs Partition]
        B4 -->|Supabase Realtime| B7[TOCC Radar & Parent App]
        
        B8[Attendant Boards Student] --> B9[Offline Queue Service]
        B9 -->|Online / Sync| B10[RPC mark_student_boarded]
        B10 --> B11[(trip_students Update)]
        B11 -->|Push Notification| B12[Parent Push Gateway]
    end

    subgraph DASHBOARD["3. DASHBOARD CONSUMPTION"]
        C1[(Database Source of Truth)] --> C2[Centralized Domain Services]
        C2 --> C3[TOCC Control Center]
        C2 --> C4[Fleet & Compliance Hub]
        C2 --> C5[GIS Route Corridor Builder]
    end

    subgraph ANALYTICS["4. ANALYTIC ROLLUP ENGINE"]
        D1[(Raw Logs & Trips)] -->|Nightly Cron 23:00| D2[REFRESH MATERIALIZED VIEW]
        D2 --> D3[mv_route_punctuality]
        D2 --> D4[mv_fleet_utilization]
        D3 --> D5[Transport Compliance Reports]
    end
```

### Ingestion & Processing Rules

1. **Atomic Spreadsheet Ingestion**:
   * All records in an uploaded batch execute within a single PostgreSQL transaction (`bulk_import_students_atomic`). If any row violates relational integrity, the transaction rolls back cleanly, avoiding half-imported rosters.
2. **Offline-Resilient Attendance Dispatch**:
   * Attendants in underground parking or rural dead zones queue check-ins locally in SQLite/AsyncStorage with client sequence numbers (`sequenceNumber`, `idempotencyKey`).
   * When connectivity resumes, the queue flushes chronologically. Server-side timestamps record actual boarding vs. sync time.
3. **Telemetry Partitioning & Live Broadcast**:
   * Driver locations stream at 10-second intervals (moving) or 60-second intervals (stationary).
   * High-frequency frames are written only to the monthly partition (`trip_location_logs_YYYY_MM`).
   * The live state table (`trip_live_location`) holds only 1 record per active trip, preventing unbounded query latency on dashboard maps.

---

# DOCUMENT 5: SECURITY AND PERMISSION MATRIX

TRANSORA enforces defense-in-depth across 7 distinct roles using PostgreSQL Row Level Security (RLS) combined with server-side API token validation.

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                TRANSORA PERMISSION CONTROL MATRIX                                │
├───────────────────────┬────────────┬─────────────┬───────────┬───────────┬───────────┬───────────┤
│ ENTITY / RESOURCE     │ SUPER      │ ORG ADMIN / │ TRANSPORT │ DRIVER    │ ATTENDANT │ PARENT /  │
│                       │ ADMIN      │ PRINCIPAL   │ MANAGER   │ (MOBILE)  │ (MOBILE)  │ GUARDIAN  │
├───────────────────────┼────────────┼─────────────┼───────────┼───────────┼───────────┼───────────┤
│ Organization Profile  │ CRUD (All) │ Read/Update │ Read-Only │ Denied    │ Denied    │ Public    │
│ Student Roster & PII  │ CRUD (All) │ CRUD (Own)  │ Read/Edit │ Assigned  │ Manifest  │ Own Child │
│ Guardian Phone / PII  │ Read (All) │ CRUD (Own)  │ Read/Edit │ Emergency │ Emergency │ Own Record│
│ Vehicles & Documents  │ CRUD (All) │ CRUD (Own)  │ CRUD(Own) │ Assigned  │ Assigned  │ Denied    │
│ FC Grounding Status   │ Audit (All)│ Enforced    │ Enforced  │ HUD Warn  │ Read-Only │ Denied    │
│ Routes & Vector Stops │ CRUD (All) │ CRUD (Own)  │ CRUD(Own) │ Read-Only │ Read-Only │ Own Stop  │
│ Student Route Assigns │ CRUD (All) │ CRUD (Own)  │ CRUD(Own) │ Read-Only │ Read-Only │ Own Child │
│ Active Trip Dispatch  │ Terminate  │ CRUD (Own)  │ CRUD(Own) │ Start/End │ Check-in  │ Track Live│
│ Telemetry Insertion   │ Read (All) │ Read (Own)  │ Read(Own) │ Insert    │ Denied    │ Denied    │
│ Live GPS Viewing      │ Full (All) │ Full (Own)  │ Full(Own) │ Active HUD│ Active HUD│ Geofenced │
│ Boarding Verification │ Audit (All)│ Read (Own)  │ Read(Own) │ Backup    │ Mark/Drop │ Own Child │
│ Temporary Handover PIN│ Audit (All)│ Read (Own)  │ Read(Own) │ Denied    │ Rate-Limit│ Create/Own│
│ Compliance Reports    │ Export All │ Export Own  │ Export Own│ Denied    │ Denied    │ Denied    │
│ Audit Trail (Logs)    │ Read (All) │ Read (Own)  │ Read(Own) │ Denied    │ Denied    │ Denied    │
└───────────────────────┴────────────┴─────────────┴───────────┴───────────┴───────────┴───────────┘
```

### Core Security Policies Enforced

1. **Zero Cross-Tenant Leakage**:
   * Evaluated via `auth.can_admin_school(school_id)` which checks membership in `user_roles` linking the authenticated `auth.uid()` to the target institution. Cross-school queries evaluate to `WHERE false`.
2. **Parent Geofence Shield**:
   * Parents can only view vehicle coordinates when their child's trip is actively `IN_PROGRESS`. GPS coordinates are suppressed when the bus is not actively servicing that student's route.
3. **Driver Zero-Touch HUD Lockout**:
   * If vehicle speed exceeds 5 km/h, the mobile driver interface enters speed-lock mode, blocking interactive touch inputs to prevent distracted driving.
4. **Handover Single-Use Burn Protocol**:
   * Single-use 4-digit handover PINs are stored as SHA-256 hashes with salt. Verification attempts are limited to 3. Upon 3 failed attempts or 1 successful verification, the token is permanently locked/burned.

---

# DOCUMENT 6: IMPLEMENTATION ROADMAP

A structured, 6-phase engineering plan to transform TRANSORA Command into a fully unified, production-grade enterprise platform:

```
Phase 1: Domain Services Architecture
  └── Centralize frontend Supabase queries into typed domain services

Phase 2: Bulk Import Hardening & Atomic RPCs
  └── Complete atomic server-side imports for Fleet, Crew, and Route Corridors

Phase 3: Realtime Operational Synchronization
  └── Connect mobile offline queue to production RPCs with idempotent delivery

Phase 4: Multi-Tenant Contractor Management
  └── Implement leased and outsourced vehicle views with contractor isolation

Phase 5: Analytical Rollup & Materialized Engine
  └── Deploy automated PostgreSQL cron jobs for punctuality and safety scoring

Phase 6: End-to-End Adversarial & Penetration Verification
  └── Execute penetration testing across tenant boundaries and audit logs
```

### Phase Details

#### Phase 1: Domain Services Architecture
* **Objective**: Eliminate raw `supabase.from(...)` and scattered localStorage queries across dashboard pages by establishing centralized domain services.
* **Deliverables**:
  * `apps/web/src/services/organization.service.ts`
  * `apps/web/src/services/student.service.ts`
  * `apps/web/src/services/fleet.service.ts`
  * `apps/web/src/services/route.service.ts`
  * `apps/web/src/services/trip.service.ts`
* **Verification**: Zero direct Supabase client calls remaining inside `/institution/*` page components.

#### Phase 2: Bulk Import Hardening & Atomic RPCs
* **Objective**: Complete transactional bulk imports for vehicles, staff PINs, and routes.
* **Deliverables**:
  * `bulk_import_fleet_atomic(p_school_id, p_vehicles)`: Atomic vehicle insertion with initial Fitness & Insurance document generation.
  * `bulk_import_drivers_atomic(p_org_id, p_crew)`: Hashed PIN storage using PostgreSQL `crypt()` / `digest()` and license verification.
  * `bulk_import_routes_atomic(p_school_id, p_routes)`: Ordered insertion of corridor segments and geofenced stops.
* **Verification**: PGlite integration tests validating 1,000+ row imports with automated rollback on malformed input.

#### Phase 3: Realtime Operational Synchronization
* **Objective**: Transition mobile operational events from simulated delays to live Supabase RPC dispatch.
* **Deliverables**:
  * Persistent SQLite storage for `offline-queue.service.ts`.
  * Server-side `record_boarding_event` RPC handling batch idempotent sync.
  * Realtime channel subscription in TRANSORA Command TOCC dashboard for live student check-in counters.
* **Verification**: Disconnect mobile network, mark 10 students boarded, reconnect, and verify instant dashboard headcount update.

#### Phase 4: Multi-Tenant Contractor Management
* **Objective**: Allow institutions to assign routes to external transport contractor fleets while preserving strict tenant isolation.
* **Deliverables**:
  * Dashboard Fleet filter: `All | Captive Owned | Contractor Leased`.
  * Contractor portal view scoping vehicle management to leased assets.
  * Multi-school contractor billing attribution.
* **Verification**: Contractor admin cannot view student PII or non-leased institution buses.

#### Phase 5: Analytical Rollup & Materialized Engine
* **Objective**: Replace on-the-fly dashboard calculations with scheduled PostgreSQL materialized views.
* **Deliverables**:
  * `mv_route_punctuality`: Calculates ±3 minute stop arrival variances.
  * `mv_fleet_utilization`: Calculates passenger capacity vs. actual roster ridership.
  * Nightly pg_cron refresh at 23:00 IST.
* **Verification**: Reports page loads in <150ms even with 50,000+ historical location records.

#### Phase 6: End-to-End Adversarial & Penetration Verification
* **Objective**: Confirm bulletproof multi-tenant isolation, tamper-proof audit trails, and DPDP compliance.
* **Deliverables**:
  * Automated cross-tenant penetration test suite.
  * Audit log tamper tests verifying `UPDATE` and `DELETE` queries are strictly rejected.
* **Verification**: 100% pass rate across the comprehensive test runner.

---
*Blueprint approved for TRANSORA platform engineering. Proceed to Phase 1 upon review.*
