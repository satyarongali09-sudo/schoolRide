# SchoolRide — Detailed Operational Workflows & Exception Playbooks

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Software Architect & Operations Specialist  
**Scope:** Core Transit Workflows, Operational Exceptions, Failure Modes, and Actor Responsibilities  

---

## 1. Happy-Path Core Transit Lifecycle (Step-by-Step)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as School Admin
    actor Parent as Parent
    actor Driver as Driver
    actor Attendant as Attendant
    participant Sys as SchoolRide Backend
    participant RT as Realtime / Push Service

    Note over Admin,Sys: Phase 1: Onboarding & Assignment
    Admin->>Sys: 1. Create Student & generate SRT Token
    Parent->>Sys: 2. Claim Student using SRT Token + SMS OTP
    Admin->>Sys: 3. Assign Student to Route 4A (Stop 3: Sunrise Apts)

    Note over Driver,Sys: Phase 2: Trip Initiation
    Driver->>Sys: 4. Daily Pre-Trip Safety Check & PIN Login
    Driver->>Sys: 5. Tap "START TRIP"
    Sys->>RT: 6. Broadcast TRIP_STARTED -> Push alert to parents
    Sys->>Sys: 7. Android Foreground GPS Beaconing begins

    Note over Attendant,Parent: Phase 3: Transit & Boarding
    Sys->>RT: 8. Approaching Geofence (500m) -> Alert Parent
    Attendant->>Sys: 9. Mark Student "BOARDED" at Stop 3
    Sys->>RT: 10. Instant Push Alert: "Aarav has boarded Bus 04"

    Note over Driver,Admin: Phase 4: Arrival & Closeout
    Driver->>Sys: 11. Bus reaches School campus geofence
    Attendant->>Sys: 12. Mark all students "DROPPED AT SCHOOL"
    Driver->>Sys: 13. Tap "END TRIP"
    Sys->>RT: 14. Terminate GPS streaming; Session invalidated
    Sys->>Admin: 15. Attendance reconciled on TOCC Dashboard
```

### Detailed Operational Breakdown

#### Step 1: Student Creation
* **Initiator:** School Administrator.
* **System Action:** System inserts record into `students` table, generates an unguessable 6-character alphanumeric **Student Registration Token (SRT)** (e.g., `SRT-882-991`), hashes the token using SHA-256, and stores it with a 72-hour expiry window.
* **Notifications:** SMS containing the token is dispatched to the parent's mobile number on school record.

#### Step 2: Parent Claim & Verification Handshake
* **Initiator:** Primary Parent via Mobile App.
* **System Action:** Parent enters Admission Number and SRT Token. System validates token hash and matches parent's authenticated mobile number against school records. Creates permanent linkage in `student_guardians` with `is_primary = TRUE`.
* **Failure Handling:** If token is expired or phone number does not match, user is directed to contact the school administration office.

#### Step 3: Route & Stop Assignment
* **Initiator:** School Administrator.
* **System Action:** Admin binds student to a morning pickup stop and afternoon drop stop in `student_route_assignments`.
* **Data State:** Active assignments are cached; parent app map updates to display the assigned bus route and stop marker.

#### Step 4: Driver Shift Check-In & Pre-Trip Checklist
* **Initiator:** Commercial Driver.
* **System Action:** Driver inputs Mobile Number + 4-Digit Security PIN on shared vehicle phone. Completes 4 digital safety checkboxes (Fire extinguisher, First-aid kit, Emergency doors, Physical fitness). Backend validates credentials and issues an 8-hour scoped JWT.

#### Step 5–7: Trip Start & Headless GPS Telemetry
* **Initiator:** Driver taps "START TRIP".
* **System Action:** `trips.status` transitions from `SCHEDULED` to `IN_PROGRESS`. Android foreground service initiates GPS beaconing. Parent push alerts fire. Speed-gated lockout activates whenever vehicle moves $>5\text{ km/h}$.

#### Step 8–10: Approaching Geofence & Boarding Verification
* **Initiator:** System & Attendant.
* **System Action:** When vehicle enters a 500m radius of Stop 3, system pushes *"Bus Approaching Stop in ~5 mins"*. At the stop, attendant taps **"BOARDED"** next to the student's name. A tamper-evident log row is created in `trip_students` capturing coordinates and timestamp. Instant push alert delivered to parents.

#### Step 11–15: School Arrival & Reconciliation
* **Initiator:** Driver & Attendant.
* **System Action:** Bus arrives at campus. Attendant confirms all onboard students have exited into campus gates (`DROPPED`). Driver taps "END TRIP". Backend verifies zero unresolved student records, calculates trip summary statistics, and closes the trip.

---

## 2. Operational Exception Playbooks

```mermaid
flowchart TD
    subgraph Exception_Scenarios["12 Critical Operational Exceptions"]
        X1["1. Student Absence (Parent Initiated)"]
        X2["2. Student No-Show (90s Countdown)"]
        X3["3. Temporary Same-Route Stop Change"]
        X4["4. Driver Sickness & Relief Shift Login"]
        X5["5. Vehicle Swap Before Departure"]
        X6["6. Mid-Route Breakdown & Relief Bus Transfer"]
        X7["7. Cellular Dead Zone & Signal Loss"]
        X8["8. Total Network Disconnection"]
        X9["9. Emergency School Closure (Monsoon Alert)"]
        X10["10. Unauthorized Pickup Person at Stop"]
        X11["11. Unresolved Boarding at Closeout"]
        X12["12. Driver Change Mid-Trip"]
    end
```

### Exception 1: Parent-Initiated Absence Notification
* **Initiator:** Primary Parent.
* **Workflow:** Parent marks absence $>30\text{ minutes}$ before trip start. `student_absences` row created.
* **Data Changes:** In active `trip_students` roster, student status transitions to `EXCUSED_ABSENCE`.
* **Impact:** Attendant checklist displays child with strike-through. If all students at Stop 4 are absent, driver receives audio prompt: *"Stop 4 skipped — all students absent."* Bus bypasses stop.

### Exception 2: Student No-Show at Pickup Point (90-Second Protocol)
* **Initiator:** Bus arrives at designated stop; child is absent.
* **Workflow:** Attendant app starts a **90-second digital countdown timer**. Attendant initiates in-app masked call to primary guardian.
* **Outcome:** If child does not arrive after 90 seconds, attendant taps **"NO-SHOW / ABSENT"**.
* **Audit Defense:** System captures exact vehicle GPS fix, timestamp, and distance delta to prove the bus waited at the authorized curb. Parent receives alert: *"Bus 04 departed Stop 3. Aarav was marked absent at the stop."*

### Exception 3: Temporary Same-Route Stop Change
* **Initiator:** Primary Parent.
* **Constraint:** Parent can only pick an existing, pre-approved stop on the same route.
* **Workflow:** Parent submits request $>2\text{ hours}$ before shift. System updates `trip_students.route_stop_id` for that specific trip date only.
* **Impact:** Child appears on the alternate stop checklist. System reverts to default assignment automatically for next trip.

### Exception 4: Driver Sickness & Relief Driver Assignment
* **Initiator:** School Dispatcher.
* **Workflow:** Dispatcher reassigns Trip 4A to Standby Driver B.
* **System Action:** Driver B inputs their Mobile Number + PIN on the vehicle phone. System re-binds the active trip session to Driver B. Audit log records the substitution.

### Exception 5: Vehicle Substitution Before Departure
* **Initiator:** School Dispatcher.
* **Workflow:** Bus 04 has a flat tyre at 06:30 AM. Dispatcher clicks **"Swap Vehicle"** on TOCC console, selecting Spare Van 12.
* **Notification:** Push broadcast sent to all route parents: *"Notice: Today's morning trip will be operated by Vehicle TS09UB5678 (Van 12) instead of Bus 04."*

### Exception 6: Mid-Route Mechanical Breakdown & Relief Bus Transfer
* **Initiator:** Driver taps "REPORT BREAKDOWN".
* **System Action:**
  1. Incident ticket created with severity `CRITICAL`.
  2. Dispatcher sends Relief Bus 18 to the breakdown coordinates.
  3. Dispatcher clicks **"Transfer Active Roster"** on TOCC console.
  4. System moves all already-boarded and pending students to Relief Bus 18's roster.
  5. Parents receive instant notification: *"Bus 04 experienced a mechanical breakdown. Relief Bus 18 dispatched to take over. Track updated live location here."*

### Exception 7: Cellular Dead Zone & Stale-Location Warning
* **Condition:** Bus enters an underpass or hill shadow without cellular reception.
* **System Action:** Driver app buffers points in local SQLite. When backend misses updates for $>60\text{ seconds}$, parent app updates badge from 🟢 Green to ⚪ Grey: *"GPS Signal Interrupted — Last seen at Botanical Garden 2m ago"*. Prevents parents from assuming the bus has vanished.

### Exception 8: Total Internet Disconnection on Driver Phone
* **Condition:** Driver phone SIM card runs out of data or carrier experiences major outage.
* **System Action:** Driver app continues collecting points into local SQLite. Attendant checklist continues operating in offline mode. When bus reaches school Wi-Fi at end of trip, entire queue flushes automatically.

### Exception 9: Emergency School Closure (Monsoon / Smog Alert)
* **Initiator:** School Principal / Admin.
* **Workflow:** Admin clicks **"Emergency Campus Closure"** at 06:15 AM due to District Collector Red Alert.
* **System Action:** All 22 scheduled trips transition to `CANCELLED`. Telemetry ingestion locks out for the day. High-priority push notification and SMS alert broadcast to 100% of parents and drivers within 15 seconds.

### Exception 10: Unauthorized Pickup Person at Afternoon Stop
* **Initiator:** Attendant encounters an unfamiliar adult at drop-off stop.
* **Rule:** If person is not listed under `authorized_pickup_persons`, attendant **must not release the child**.
* **Protocol:** Attendant requests the **4-Digit Single-Use Handover PIN**. Parent generates this PIN in their mobile app and reads it over the phone to the recipient. Attendant enters PIN into app; system verifies hash and authorizes release.

### Exception 11: Unresolved Boarding Record at Trip Closeout
* **Condition:** Trip reaches school gate, but 2 students remain in `PENDING` status (neither marked boarded nor absent).
* **System Action:** Driver app blocks "END TRIP" with a prominent alert: *"2 Unresolved Students on Roster"*. Attendant must explicitly mark their status (`ABSENT` or `BOARDED`) before trip completion is accepted.

### Exception 12: Driver Substitution During an Active Trip
* **Condition:** Driver experiences acute medical emergency mid-route.
* **Workflow:** Attendant or conductor parks vehicle safely, calls dispatch. Dispatch dispatches emergency relief driver.
* **System Action:** Admin terminates Driver A's session remotely. Relief Driver logs in with PIN on the same phone. Trip resumes under the new driver's audit identity.
