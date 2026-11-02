# SchoolRide — Authorization, Security & Privacy Architecture

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Security Engineer & Database Architect  
**Scope:** Multi-Tenancy Isolation, Role-Based Access Control (RBAC), Row Level Security (RLS), Cryptographic Safeguards, and DPDP Compliance  

---

## 1. Multi-Tenant Isolation Hierarchy

SchoolRide enforces multi-tenancy at the kernel level using PostgreSQL Row Level Security (RLS) driven by custom claims embedded within Supabase JWT tokens.

```mermaid
flowchart TD
    subgraph Multi_Tenancy_Tree["Multi-Tenancy Isolation Hierarchy"]
        Super_Tenant["SUPER_ADMIN: Global Platform Boundary"]
        Org_Tenant["ORGANIZATION: Educational Society / Transport Fleet Boundary"]
        School_Tenant["SCHOOL CAMPUS: Physical School Campus Boundary"]
        Operational_Group["OPERATIONAL ROLES: Dispatcher, Driver, Attendant"]
        Family_Group["FAMILY PRIVACY PERIMETER: Primary Parent, Secondary Guardian"]
        
        Super_Tenant --> Org_Tenant
        Org_Tenant --> School_Tenant
        School_Tenant --> Operational_Group
        School_Tenant --> Family_Group
    end
```

### JWT Custom Claims Payload Shape
Every authenticated request carries an authorization token containing the caller's organizational context:
```json
{
  "sub": "usr_991a-882b",
  "org_id": "org_7712-aa",
  "school_id": "sch_1122-33",
  "user_roles": ["DRIVER"],
  "active_trip_id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
  "exp": 1793700000
}
```

---

## 2. Comprehensive Role-Based Permission Matrix

| Capability / Resource | `SUPER_ADMIN` | `ORG_ADMIN` | `SCHOOL_ADMIN` | `DISPATCHER` | `DRIVER` | `ATTENDANT` | `PRIMARY_PARENT` | `SECONDARY_GUARDIAN` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Manage Organizations & Billing** | **FULL** | READ | NONE | NONE | NONE | NONE | NONE | NONE |
| **Manage School Campuses** | **FULL** | **FULL** | READ | NONE | NONE | NONE | NONE | NONE |
| **Manage Vehicles & Documents** | **FULL** | **FULL** | **FULL** | READ | READ (Assigned) | NONE | NONE | NONE |
| **Manage Routes & Stops** | **FULL** | **FULL** | **FULL** | READ | READ (Assigned) | READ (Assigned) | NONE | NONE |
| **View Students Master Roster** | **FULL** | **FULL** | **FULL** | **FULL** | NONE | NONE | NONE | NONE |
| **View Student Personal Details** | **FULL** | **FULL** | **FULL** | **FULL** | Roster Name Only | Stop Name & Photo | Linked Child Only | Linked Child Only |
| **Manage Authorized Pickups & Handover** | **FULL** | NONE | NONE | NONE | NONE | Verify PIN Only | **FULL** | READ |
| **Start / End Scheduled Trips** | **FULL** | **FULL** | **FULL** | **FULL** | **FULL (Assigned)** | NONE | NONE | NONE |
| **Transmit Telemetry Coordinates** | **FULL** | NONE | NONE | NONE | **WRITE (Active)** | NONE | NONE | NONE |
| **Mark Boarding / Drop-off Status** | **FULL** | **FULL** | **FULL** | **FULL** | WRITE (Stationary) | **WRITE** | NONE | NONE |
| **Access Live Bus Tracking** | **FULL** | **FULL** | **FULL** | **FULL** | Active Trip Only | Active Trip Only | Linked Bus Only | Linked Bus Only |
| **Trigger Emergency Closure** | **FULL** | **FULL** | **FULL** | NONE | NONE | NONE | NONE | NONE |
| **Submit Student Absence** | NONE | NONE | NONE | NONE | NONE | NONE | **WRITE** | READ |
| **Inspect System Audit Logs** | **FULL** | Org Scope | School Scope | NONE | NONE | NONE | NONE | NONE |

---

## 3. PostgreSQL Row Level Security (RLS) Policy Specifications

### 3.1 Tenant Isolation Helper Functions
```sql
-- Helper function extracting caller's active organization ID from JWT
CREATE OR REPLACE FUNCTION auth.get_org_id() RETURNS UUID AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true)::jsonb->>'org_id', '')::UUID;
$$ LANGUAGE SQL STABLE;

-- Helper function extracting caller's active school ID from JWT
CREATE OR REPLACE FUNCTION auth.get_school_id() RETURNS UUID AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true)::jsonb->>'school_id', '')::UUID;
$$ LANGUAGE SQL STABLE;
```

### 3.2 Student Isolation Policies
```sql
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

-- 1. School Administrators: Full access within their own school campus
CREATE POLICY school_admin_student_isolation ON students
FOR ALL TO authenticated
USING (
  school_id = auth.get_school_id() AND
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE profile_id = auth.uid() 
      AND role IN ('SCHOOL_ADMIN', 'ORG_ADMIN', 'DISPATCHER')
  )
);

-- 2. Parents: Access restricted strictly to verified linked children
CREATE POLICY parent_student_isolation ON students
FOR SELECT TO authenticated
USING (
  id IN (
    SELECT sg.student_id FROM student_guardians sg
    JOIN guardians g ON g.id = sg.guardian_id
    WHERE g.profile_id = auth.uid()
  )
);

-- 3. Attendants: Access restricted to students assigned to active trips
CREATE POLICY attendant_student_trip_roster ON students
FOR SELECT TO authenticated
USING (
  id IN (
    SELECT ts.student_id FROM trip_students ts
    JOIN trips t ON t.id = ts.trip_id
    WHERE t.attendant_id IN (SELECT id FROM attendants WHERE profile_id = auth.uid())
      AND t.status = 'IN_PROGRESS'
  )
);
```

### 3.3 Live Telemetry Privacy Policies
```sql
ALTER TABLE trip_live_location ENABLE ROW LEVEL SECURITY;

-- 1. Parents can ONLY see live bus location during an active trip carrying their child
CREATE POLICY parent_live_tracking_shield ON trip_live_location
FOR SELECT TO authenticated
USING (
  trip_id IN (
    SELECT t.id FROM trips t
    JOIN student_route_assignments sra ON (sra.morning_route_id = t.route_id OR sra.afternoon_route_id = t.route_id)
    JOIN student_guardians sg ON sg.student_id = sra.student_id
    JOIN guardians g ON g.id = sg.guardian_id
    WHERE g.profile_id = auth.uid()
      AND t.status = 'IN_PROGRESS'
  )
);

-- 2. School Administrators can view all live vehicles belonging to their school
CREATE POLICY admin_live_fleet_view ON trip_live_location
FOR SELECT TO authenticated
USING (
  trip_id IN (
    SELECT id FROM trips 
    WHERE school_id = auth.get_school_id() 
      AND status = 'IN_PROGRESS'
  )
);
```

---

## 4. Child Data Privacy & DPDP Act 2023 Enforcement

1. **Anti-Profiling Architecture:**
   * Personal identifiers of minors are decoupled from telemetry.
   * Telemetry packets store only `{ trip_id, lat, lng, speed, timestamp }`. They contain **zero student references**.
   * Student home addresses are never published to public map endpoints.
2. **Contact Number Masking (Anti-Harassment):**
   * Driver mobile apps **never display parent phone numbers**.
   * If an attendant or driver needs to reach a parent, calls are initiated via an in-app button routed through an external virtual PBX proxy (Exotel / Twilio masked call bridging).
3. **Verifiable Parental Consent (VPC) Handshake:**
   * Initial binding requires the parent to enter an administrative **Student Registration Token (SRT)**.
   * System verifies that the claiming parent's authenticated mobile number matches the mobile number registered in school ERP records.
   * A cryptographic consent record `{ parent_id, student_id, consent_timestamp, ip_address, legal_guardian_declaration }` is permanently archived.

---

## 5. Device Authentication, Shift PIN Security & Tamper Resistance

```mermaid
flowchart LR
    subgraph Shift_Auth_Engine["Shift Authentication & Brute-Force Shield"]
        P1["Driver Inputs Phone + 4-Digit PIN"] --> P2["Argon2id Hash Verification"]
        P2 --> P3{"Match?"}
        P3 -->|Yes| P4["Reset Failure Counter -> Issue 8-Hour Scoped Shift JWT"]
        P3 -->|No| P5["Increment consecutive_pin_failures"]
        P5 --> P6{"Failures >= 5?"}
        P6 -->|Yes| P7["Lock Driver Account (Requires Admin / SMS OTP Unlock)"]
        P6 -->|No| P8["Return Invalid Credentials Error"]
    end
```

### Security Safeguards
* **Cryptographic Hashing:** Driver PINs are stored as salted hashes using `argon2id` (Memory: 64MB, Iterations: 3, Parallelism: 4).
* **Trip-Bound Lifespan:** Shift JWT tokens contain an explicit `active_trip_id`. When the driver taps "END TRIP", the backend marks the trip `COMPLETED` and revokes the JWT session.
* **Device Fingerprinting:** Every telemetry packet includes a `device_id` computed from Android KeyStore-backed UUIDs. If a device ID mismatch occurs during an active trip, the packet is flagged for review.

---

## 6. Audit Log Integrity & Tamper-Proofing

* The `audit_logs` table stores an immutable log of administrative actions, data exports, student claims, and emergency overrides.
* **PostgreSQL Kernel-Level Trigger:**
  ```sql
  CREATE OR REPLACE FUNCTION enforce_audit_immutability()
  RETURNS TRIGGER AS $$
  BEGIN
    RAISE EXCEPTION 'Audit logs are strictly immutable. UPDATE and DELETE operations are forbidden.';
  END;
  $$ LANGUAGE plpgsql;

  CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION enforce_audit_immutability();
  ```
