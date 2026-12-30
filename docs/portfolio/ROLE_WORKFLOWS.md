# SchoolRide — Role Workflows

SchoolRide enforces strict role separation across **seven implemented operational roles**. No Teacher role is implemented or invented.

```mermaid
flowchart LR
  SA["1. Super Admin\nApproves Institution"] --> OA["2. Organization Admin\nMulti-Campus Oversight"]
  OA --> SCH["3. School Admin\nImports Students, Fleet & Crew"]
  SCH --> DISP["4. Dispatcher\nBuilds Routes & Dispatches Trips"]
  DISP --> DRV["5. Driver\nPre-Trip Check & Live GPS"]
  DRV --> ATT["6. Attendant\nBoarding Roster & Handover PIN"]
  DRV --> PAR["7. Parent\nLive Map & ETA"]
  ATT --> PAR
```

---

## 1. Super Admin (`SUPER_ADMIN`)
- **Surface:** Web (`/admin/review-queue`)
- **Workflow:**
  1. Authenticates via Supabase Auth; `/api/v1/admin/registrations` verifies `SUPER_ADMIN` role.
  2. Reviews pending school/college registration applications (`PENDING_APPROVAL`).
  3. Approves (transitions organization to `ACTIVE`, unlocking admin portals) or rejects with a documented reason.

## 2. Organization Admin (`ORG_ADMIN`)
- **Surface:** Web (`/institution/*`)
- **Workflow:**
  1. Oversees all school branches under an educational trust or organization.
  2. Monitors cross-branch compliance, fleet grounding status, and administrative readiness.

## 3. School Admin (`SCHOOL_ADMIN`)
- **Surface:** Web (`/institution/dashboard`, `/data-center`, `/students`, `/fleet`, `/drivers`, `/settings`)
- **Workflow:**
  1. Logs into the School Transport Operations Control Centre (TOCC).
  2. Uploads or edits institutional data in the **6-in-1 Sheet Data Hub** (Students & Guardians, Fleet & Compliance, Drivers & Crew, Routes & Stops, Route Assignments, Custody & Handover PINs).
  3. Generates **Student Registration Tokens (`SRT-*`)** for parents to claim their children securely in the mobile app.
  4. Monitors statutory compliance (vehicles with expired Fitness Certificates or Insurance are automatically grounded).

## 4. Dispatcher (`DISPATCHER` / `TRANSPORT_MANAGER`)
- **Surface:** Web (`/institution/routes`, `/institution/routes/assign`, `/institution/dashboard`)
- **Workflow:**
  1. Designs bus routes and sequenced stops with circular geofences on the **GIS Route & Stop Builder** (with 1-click morning/afternoon mirror reversal).
  2. Assigns students to morning/afternoon stops and pairs authorized (non-grounded) buses with approved drivers.
  3. Dispatches trips and monitors live trip progress, boarding headcounts, and driver SOS incidents.

## 5. Driver (`DRIVER`)
- **Surface:** Android (`in.schoolride.app` — `DriverNavigator`)
- **Workflow:**
  1. Logs in via Phone OTP, Email/Password, or 4-digit Shift PIN (`verify_driver_shift_pin` with 5-attempt lockout).
  2. Completes the **Pre-Trip Safety Checklist** (`PreTripChecklistScreen`) and views assigned route & manifest (`DriverHomeScreen`).
  3. Grants foreground + background location permission and starts the trip (`ActiveTripScreen`).
  4. Hardware GPS Foreground Service acquires a `LOCKED` fix and streams real-time coordinates; if speed exceeds `15 km/h`, `DrivingLockoutOverlay` blocks distracting touch interactions.
  5. If device GPS or Location Accuracy is disabled, an actionable **GPS Recovery Card** guides the driver to Android Location Settings without ever fabricating coordinates.

## 6. Attendant (`ATTENDANT`)
- **Surface:** Android (`in.schoolride.app` — `AttendantNavigator`)
- **Workflow:**
  1. Logs in and opens the assigned trip's **Curbside Boarding Roster** (`AttendantHomeScreen` / `StopRosterScreen`).
  2. Marks students as `BOARDED` at pickup stops (guardian phone numbers are masked cleanly, e.g. `Primary Parent (Protected)`).
  3. Handles `NO_SHOW` timers (`NoShowTimerModal`), temporary custody handovers (`TemporaryHandoverModal`), or incident reports (`IncidentReportModal`).
  4. Releases custody at drop-off (`DROPPED`) using 4-digit **Handover PIN** verification (locked after 3 failed attempts).

## 7. Parent (`PRIMARY_PARENT` / `GUARDIAN`)
- **Surface:** Android (`in.schoolride.app` — `ParentNavigator`)
- **Workflow:**
  1. Logs in and claims linked children using an admin-issued `SRT-*` token (`claim_student_with_token`).
  2. Views child transit status (`PENDING`, `BOARDED`, `DROPPED`) on `ParentHomeScreen`, plus digital pickup QR pass and local AQI.
  3. Opens **Live Bus Map** (`ParentLiveMapScreen`) to watch real-time bus movement, speed, and ETA updates without refreshing.
  4. Receives stop-arrival and custody notifications (`NotificationCenterScreen`), submits absence notices (`ParentAbsenceScreen`), and manages authorized handover PINs (`ParentHandoverPinScreen`).
  5. Strictly isolated via RLS: cannot view any unrelated student or bus outside their linked children's active routes.
