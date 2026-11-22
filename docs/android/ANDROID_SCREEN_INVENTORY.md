# SchoolRide Android Application — Complete Screen Inventory & UX Specification

**Document ID:** SR-AND-UI-004  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** UX Architect, Mobile Product Manager, Senior React Native Engineer  

---

## 1. Global Screen Topology Matrix

The application consists of **25 discrete screens** mapped across 4 functional domains:
1. **Shared & Authentication Screens (7)**
2. **Parent Experience Screens (7)**
3. **Driver Operational Screens (6)**
4. **Attendant Curbside Screens (5)**

```mermaid
graph TD
    subgraph Shared_Screens["Shared & Auth (7)"]
        S1["1. Splash Screen"]
        S2["2. Phone OTP Screen"]
        S3["3. Shift PIN Login Screen"]
        S4["4. Role Selection Screen"]
        S5["5. Pending Approval Screen"]
        S6["6. Profile & Security Screen"]
        S7["7. Notification Center Screen"]
    end

    subgraph Parent_Screens["Parent Experience (7)"]
        P1["8. Parent Home Dashboard"]
        P2["9. Live Bus Tracking Map"]
        P3["10. Student Detail Profile"]
        P4["11. Absence Management Screen"]
        P5["12. Temporary Stop Change Request"]
        P6["13. Authorized Guardians Screen"]
        P7["14. School Support & Helpdesk"]
    end

    subgraph Driver_Screens["Driver Operational (6)"]
        D1["15. Driver Home Dashboard"]
        D2["16. Pre-Trip Safety Checklist"]
        D3["17. Active Driving Screen (Speed-Locked)"]
        D4["18. Route Navigation & Stops HUD"]
        D5["19. Breakdown & Incident Modal"]
        D6["20. Trip Summary Closeout Screen"]
    end

    subgraph Attendant_Screens["Attendant Curbside (5)"]
        A1["21. Attendant Home Dashboard"]
        A2["22. Curbside Stop Roster Screen"]
        A3["23. Single-Use PIN Handover Modal"]
        A4["24. 90s No-Show Protocol Modal"]
        A5["25. Unresolved Attendance Exception Screen"]
    end
```

---

## 2. Detailed Screen Specifications

---

### 2.1 Shared & Authentication Screens

#### Screen 01: Splash Screen
* **Route Key:** `SPLASH`
* **Role:** Universal (Public)
* **Purpose:** Native app launch, KeyStore token validation, and SQLite database migration check.
* **Information Displayed:** High-contrast SchoolRide logo, animated spinner, build version badge.
* **User Actions:** None (automatic transition).
* **API Dependencies:** None.
* **Permissions Required:** None.
* **Loading State:** Native Android 12+ SplashScreen API keeps the branded vector icon centered until JavaScript runtime finishes initial hydration.
* **Empty State:** Not applicable.
* **Error State:** If local database fails to initialize, displays: *"Storage Error: Tap to Retry Initialization"*.
* **Offline Behavior:** Fully functional offline; proceeds directly to cached session if token exists in SecureStore.

---

#### Screen 02: Phone OTP Screen
* **Route Key:** `AUTH_PHONE_OTP`
* **Role:** Universal (Public)
* **Purpose:** Primary authentication entry point for parents, drivers, and attendants via Indian mobile number.
* **Information Displayed:** 
  * Mobile number input field with fixed `+91` prefix.
  * 6-digit OTP code entry boxes with automatic focus progression.
  * 60-second resend countdown timer.
  * Alternate action link: *"School Bus Staff? Use Shift PIN"*.
* **User Actions:**
  * Type 10-digit mobile number -> Tap "Send OTP".
  * Enter 6-digit OTP -> Automatic submission.
  * Tap "Resend Code" (enabled when timer hits 0).
  * Tap "Use Shift PIN" -> Navigates to `AUTH_SHIFT_PIN`.
* **API Dependencies:**
  * `POST /auth/otp/request`
  * `POST /auth/otp/verify`
* **Permissions Required:** Android `RECEIVE_SMS` / Google Play Services SMS Retriever API (automatic OTP fill).
* **Loading State:** Disabled button with spinner; input fields read-only during verification.
* **Empty State:** Clear input fields with active cursor focus on phone number.
* **Error State:** 
  * Invalid phone: Inline error *"Enter a valid 10-digit Indian mobile number"*.
  * Invalid OTP: Red shake animation with message *"Invalid code. 3 attempts remaining"*.
* **Offline Behavior:** Blocks submission with persistent banner: *"Internet required to sign in"*.

---

#### Screen 03: Shift PIN Login Screen (Shared Vehicle Device)
* **Route Key:** `AUTH_SHIFT_PIN`
* **Role:** `DRIVER`, `ATTENDANT`
* **Purpose:** Rapid 5-second shift check-in for drivers and attendants operating shared school smartphones.
* **Information Displayed:**
  * Registered driver mobile number input.
  * 4-digit numeric keypad PIN entry.
  * Vehicle license plate selector (dropdown of school buses).
  * Security warning: *"5 failed attempts will lock this account"*.
* **User Actions:**
  * Input phone + PIN -> Tap "Start Shift".
  * Tap "Back to Phone Login".
* **API Dependencies:** `POST /auth/driver/shift-login`.
* **Permissions Required:** None.
* **Loading State:** Keypad disabled, progress indicator on "Validating Credentials...".
* **Empty State:** Clean keypad with empty PIN circles.
* **Error State:**
  * Wrong PIN: *"Incorrect PIN. 2 attempts remaining before lock"*.
  * Account Locked: Modal instructing driver to contact School Transport Operations.
* **Offline Behavior:** Offline login permitted only if driver has a cached, unrevoked shift voucher in SQLite from the current calendar day.

---

#### Screen 04: Role Selection Screen (Multi-Role Accounts)
* **Route Key:** `ROLE_SELECT`
* **Role:** Multi-Role Users (e.g., School Driver who is also a Parent of an enrolled student)
* **Purpose:** Allows users with multiple approved roles to select their operational context safely.
* **Information Displayed:**
  * User full name and profile badge.
  * Large touch cards for each authorized role:
    * **Parent Portal:** *"Track 2 children (Aarav, Ananya)"*.
    * **Driver Portal:** *"Assigned to Bus 04 (Morning Shift)"*.
    * **Attendant Portal:** *"Assigned to Route 4A"*.
* **User Actions:** Tap any role card to mount the corresponding navigation stack.
* **API Dependencies:** Local session claims inspection (`useAuthStore`).
* **Permissions Required:** None.
* **Loading State:** Skeleton cards while claims are decoded.
* **Empty State:** Not applicable (screen only displayed if `roles.length > 1`).
* **Error State:** If selected role lacks active institutional assignment, displays warning dialog.
* **Offline Behavior:** Works completely offline using cached JWT claims.

---

#### Screen 05: Pending Approval Screen
* **Route Key:** `AUTH_PENDING_APPROVAL`
* **Role:** Unverified Driver / Attendant / Parent
* **Purpose:** Informational holding screen for users whose phone number is verified but whose institutional affiliation is pending administrative review.
* **Information Displayed:**
  * Status badge: 🟡 *"Pending Administrator Verification"*.
  * Institution Name & Campus Code.
  * Submitted verification details (License / Employee ID).
  * School Transport Office contact phone number.
* **User Actions:** Tap "Check Status" (triggers background profile refresh), Tap "Log Out".
* **API Dependencies:** `GET /profiles/me`.
* **Permissions Required:** None.
* **Loading State:** Shimmer animation on status card during manual refresh.
* **Empty State:** Standard informational layout.
* **Error State:** Toast alert if network fails during status refresh.
* **Offline Behavior:** Displays cached pending status with timestamp.

---

#### Screen 06: Profile & Security Screen
* **Route Key:** `SHARED_PROFILE`
* **Role:** Universal (Authenticated)
* **Purpose:** User personal settings, emergency contacts, session details, and app preferences.
* **Information Displayed:** Profile picture, name, verified mobile number, institution name, app version, language preference.
* **User Actions:** Edit full name, toggle dark/light theme, select vernacular language (English, Hindi, Telugu), tap "Sign Out".
* **API Dependencies:** `PUT /profiles/me`, `POST /auth/logout`.
* **Permissions Required:** None.
* **Loading State:** Disabled form fields with subtle spinner on save.
* **Empty State:** Default placeholder avatar with user initials.
* **Error State:** Inline error if name is empty or invalid.
* **Offline Behavior:** Edits queued locally in SQLite for cloud sync.

---

#### Screen 07: Notification Center Screen
* **Route Key:** `SHARED_NOTIFICATIONS`
* **Role:** Universal (Authenticated)
* **Purpose:** Searchable chronological history of all received push alerts, announcements, and safety notifications.
* **Information Displayed:** Grouped list (Today, Yesterday, Older) showing notification title, body, timestamp, category icon, and read status.
* **User Actions:** Tap notification to navigate via deep link; swipe to dismiss; tap "Mark All as Read".
* **API Dependencies:** `GET /notifications`, `PUT /notifications/{id}/read`.
* **Permissions Required:** None.
* **Loading State:** 4 shimmer skeleton notification cards.
* **Empty State:** Illustrated empty mailbox with text: *"No notifications yet. You're all caught up!"*.
* **Error State:** Error banner with "Tap to retry loading notifications".
* **Offline Behavior:** Displays all notifications previously cached in local SQLite.

---

### 2.2 Parent Experience Screens

#### Screen 08: Parent Home Dashboard
* **Route Key:** `PARENT_HOME`
* **Role:** `PRIMARY_PARENT`, `SECONDARY_GUARDIAN`
* **Purpose:** Central hub providing immediate situational awareness for all enrolled children.
* **Information Displayed:**
  * Multi-child carousel with profile photo, name, grade, section.
  * Today's active trip card (Status: `NOT_STARTED`, `IN_TRANSIT`, `COMPLETED`, `ABSENT`).
  * Assigned bus plate number and route name.
  * Quick-action buttons: *"Live Bus Map"*, *"Report Absence"*, *"Generate Handover PIN"*.
  * School announcement banner.
* **User Actions:**
  * Swipe child carousel to switch active student view.
  * Tap "Live Bus Map" -> Navigates to `PARENT_LIVE_MAP`.
  * Tap "Report Absence" -> Opens `PARENT_ABSENCE_MODAL`.
  * Tap "Handover PIN" -> Opens `PARENT_HANDOVER_MODAL`.
* **API Dependencies:** `GET /students/my-children`, `GET /trips/active-for-student`.
* **Permissions Required:** `POST_NOTIFICATIONS` (Android 13+).
* **Loading State:** Shimmering child card and dashboard skeletons.
* **Empty State:** Illustrated state: *"No students linked. Tap 'Claim Child' using your school registration token."*
* **Error State:** Cached offline data displayed with warning: *"Showing cached status from 07:15 AM"*.
* **Offline Behavior:** Displays last synced trip and student state from SQLite.

---

#### Screen 09: Live Bus Tracking Map
* **Route Key:** `PARENT_LIVE_MAP`
* **Role:** `PRIMARY_PARENT`, `SECONDARY_GUARDIAN`
* **Purpose:** Full-screen hardware-accelerated interactive map tracking the live vehicle carrying the parent's child.
* **Information Displayed:**
  * Vector road map (Google Maps Native SDK).
  * Color-coded route polyline and ordered stop markers.
  * Smooth rotating bus marker (interpolated at 60 FPS).
  * Student's assigned stop pin with special highlight.
  * Floating ETA HUD: Vehicle speed ($32\text{ km/h}$), Distance ($1.8\text{ km}$), ETA ($6\text{ mins}$).
  * GPS Health Status Badge: 🟢 Live / 🟡 Delay / ⚪ Stale / 🔴 Lost.
* **User Actions:**
  * Pinch to zoom, pan map.
  * Tap "Center on Bus" or "Center on My Stop".
  * Tap "Call Bus Attendant" (triggers masked PBX proxy call).
* **API Dependencies:**
  * Initial: `GET /routes/{route_id}/geometry`.
  * Realtime: Supabase Realtime WebSocket `topic: trip:{trip_id}`.
  * Fallback: `GET /trips/{trip_id}/live-location` (10s polling).
* **Permissions Required:** Optional `ACCESS_COARSE_LOCATION` (to display parent's current location relative to stop).
* **Loading State:** Localized geographic bounding box with loading indicator while polyline renders.
* **Empty State:** If trip has not started: Displays static route path with message: *"Bus has not departed school yet. Scheduled departure: 02:30 PM"*.
* **Error State:** If GPS drops for $>60\text{s}$, HUD switches to ⚪ Grey badge: *"GPS signal interrupted near Botanical Garden 2m ago"*.
* **Offline Behavior:** Displays static route with offline warning; disables real-time marker updates.

---

#### Screen 10: Student Detail Profile
* **Route Key:** `PARENT_STUDENT_PROFILE`
* **Role:** `PRIMARY_PARENT`
* **Purpose:** Detailed view of child's institutional enrollment, transport assignments, and emergency medical info.
* **Information Displayed:** Full name, admission number, grade/section, blood group, morning route/stop, afternoon route/stop, primary guardian contact.
* **User Actions:** Tap "Request Route Change", Tap "Edit Medical Notes".
* **API Dependencies:** `GET /students/{id}`.
* **Permissions Required:** None.
* **Loading State:** Profile shimmer skeleton.
* **Empty State:** Not applicable.
* **Error State:** Error banner with retry button.
* **Offline Behavior:** Reads from local SQLite cache.

---

#### Screen 11: Absence Management Screen
* **Route Key:** `PARENT_ABSENCE`
* **Role:** `PRIMARY_PARENT`
* **Purpose:** Self-service reporting of student absences with automated attendant manifest sync.
* **Information Displayed:**
  * Student selector.
  * Calendar date picker.
  * Session selector: `MORNING_PICKUP`, `AFTERNOON_DROP`, `FULL_DAY`.
  * Reason dropdown (Sick, Family Function, Doctor Appointment, Other).
  * Cutoff policy notice: *"Absence must be submitted $>30$ mins before trip departure"*.
  * Absence history list with status badges (`CONFIRMED`, `CANCELLED`).
* **User Actions:** Select date & session -> Input reason -> Tap "Submit Absence".
* **API Dependencies:** `POST /students/{id}/absences`, `DELETE /students/{id}/absences/{absence_id}`.
* **Permissions Required:** None.
* **Loading State:** Disabled button with spinner.
* **Empty State:** History list shows: *"No absences reported in the last 30 days"*.
* **Error State:** If submitted within 30 minutes of departure: Modal alert: *"Submission deadline passed. Please call school dispatch directly"*.
* **Offline Behavior:** Offline submission allowed; queued in SQLite with immediate optimistic UI update.

---

#### Screen 12: Temporary Stop Change Request
* **Route Key:** `PARENT_TEMP_STOP_CHANGE`
* **Role:** `PRIMARY_PARENT`
* **Purpose:** Single-day request to pick up or drop off child at an alternative pre-approved stop on the same route.
* **Information Displayed:** Effective date picker, dropdown of approved stops along the authorized route, status badge (`PENDING_APPROVAL`, `APPROVED`, `REJECTED`).
* **User Actions:** Select alternative stop -> Tap "Submit Change Request".
* **API Dependencies:** `POST /students/{id}/temp-stop-changes`.
* **Permissions Required:** None.
* **Loading State:** Submitting state with activity indicator.
* **Empty State:** Dropdown populated from route definition.
* **Error State:** Inline error if parent attempts to choose a stop outside the authorized route.
* **Offline Behavior:** Requires online connection for administrative approval verification.

---

#### Screen 13: Authorized Guardians Screen
* **Route Key:** `PARENT_GUARDIANS`
* **Role:** `PRIMARY_PARENT`
* **Purpose:** Manage pre-registered adults cleared for child custody handover, including photo verification and ID proofs.
* **Information Displayed:**
  * Cards for each registered guardian (Photo, Full Name, Relation, Phone, ID Type).
  * Visual separation between **Custody Guardians** and **Emergency Contacts Only**.
  * Expiry dates and authorization status.
* **User Actions:** Tap "Add Authorized Person", Tap "Revoke Authorization".
* **API Dependencies:** `GET /students/{id}/authorized-pickup`, `POST /students/{id}/authorized-pickup`.
* **Permissions Required:** `CAMERA` / `READ_MEDIA_IMAGES` (for uploading guardian photograph).
* **Loading State:** Shimmer guardian cards.
* **Empty State:** *"No additional guardians registered. Only primary parents can collect this child."*
* **Error State:** Error banner on image upload failure.
* **Offline Behavior:** Cached directory available offline for reference.

---

#### Screen 14: School Support & Helpdesk
* **Route Key:** `PARENT_SUPPORT`
* **Role:** Universal Parent
* **Purpose:** Direct communication channel to School Transport Operations Control Centre.
* **Information Displayed:** TOCC emergency hotline, school transport manager name, bus contractor contact, FAQs.
* **User Actions:** Tap "Call Transport Office" (launches native phone dialer), Tap "Report Service Complaint".
* **API Dependencies:** `GET /schools/{id}/contact-info`.
* **Permissions Required:** None.
* **Loading State:** Spinner on contact card.
* **Empty State:** Standard contact layout.
* **Error State:** Displays default fallback telephone number embedded in app build.
* **Offline Behavior:** Fully functional offline (fallback numbers cached locally).

---

### 2.3 Driver Operational Screens

#### Screen 15: Driver Home Dashboard
* **Route Key:** `DRIVER_HOME`
* **Role:** `DRIVER`
* **Purpose:** Pre-trip staging hub displaying shift assignment, vehicle health, and duty status.
* **Information Displayed:**
  * Driver profile photo and commercial license number.
  * Assigned vehicle: Plate number (`TS09UA1234`), bus capacity (42 Seats).
  * Today's scheduled route: Route name, shift (`MORNING_PICKUP`), scheduled departure (`06:45 AM`).
  * Safety inspection badge: 🔴 *"Checklist Pending"* / 🟢 *"Checklist Complete"*.
  * Big high-contrast primary button: *"START PRE-TRIP CHECKLIST"* or *"BEGIN TRIP"*.
* **User Actions:**
  * Tap "Start Pre-Trip Checklist" -> Navigates to `DRIVER_PRE_TRIP`.
  * Tap "Begin Trip" (enabled only when checklist is verified) -> Navigates to `DRIVER_ACTIVE_TRIP`.
  * Tap "Log Out Shift".
* **API Dependencies:** `GET /drivers/me/active-shift`.
* **Permissions Required:** `ACCESS_FINE_LOCATION`, `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`.
* **Loading State:** High-contrast skeleton cards.
* **Empty State:** If no trip scheduled: *"No active trips assigned for today. Contact dispatch."*
* **Error State:** Toast warning if GPS hardware is turned off.
* **Offline Behavior:** Reads assigned route and student list from SQLite cache.

---

#### Screen 16: Pre-Trip Safety Checklist Screen
* **Route Key:** `DRIVER_PRE_TRIP`
* **Role:** `DRIVER`
* **Purpose:** Mandatory 4-point digital safety verification required before starting any passenger run.
* **Information Displayed:**
  * Vehicle license plate and current odometer reading input.
  * 4 mandatory verification cards:
    1. 🛡️ **Brakes & Tyres:** Tested and air pressure verified.
    2. 🚪 **Emergency Exit:** Unlocked, unblocked, and operational.
    3. 🩹 **First Aid Kit:** Fully stocked with sterile dressings.
    4. 🧯 **Fire Extinguisher:** Pressure gauge verified in green zone.
* **User Actions:** Tap each checkbox (haptic click feedback) -> Input odometer reading -> Tap "Confirm & Authorize Trip".
* **API Dependencies:** `POST /trips/{id}/pre-trip-inspection`.
* **Permissions Required:** None.
* **Loading State:** Disabled button with spinner.
* **Empty State:** All checkboxes unchecked by default.
* **Error State:** If any checkbox is missed: High-contrast modal *"All 4 safety items must be physically verified"*.
* **Offline Behavior:** Saves inspection timestamp and values directly to SQLite; queues for sync.

---

#### Screen 17: Active Driving Screen (Speed-Gated Safety Lockout)
* **Route Key:** `DRIVER_ACTIVE_TRIP`
* **Role:** `DRIVER`
* **Purpose:** Operational in-transit HUD engineered with an automatic touch blackout guard when the vehicle is in motion.
* **Information Displayed:**
  * **Stationary Mode ($\le 5\text{ km/h}$):** Route progress HUD, next scheduled stop name, onboard student count ($28/34$), GPS health indicator, "Report Breakdown" button, and "End Trip" button.
  * **Motion Locked Mode ($> 5\text{ km/h}$):** Solid blackout screen displaying ONLY:
    * Current vehicle speed in massive typography ($38\text{ km/h}$).
    * Next Stop: *"Stop 4: Botanical Garden Gate"*.
    * High-visibility warning: *"TOUCH LOCKED WHILE VEHICLE IS IN MOTION"*.
    * Persistent SOS emergency trigger.
* **User Actions:**
  * **In Motion:** Zero interactive buttons active (prevents driver distraction).
  * **Stationary:** Tap "Report Breakdown", Tap "End Trip" (at campus gate).
* **API Dependencies:** Background streaming via `location.service.ts` -> `POST /api/v1/telemetry`.
* **Permissions Required:** `ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`, `WAKE_LOCK`.
* **Loading State:** Black background with initial GPS lock spinner.
* **Empty State:** Not applicable.
* **Error State:** If GPS fix lost for $>15$s: Emits audio chime and flashes: *"GPS LOST — KEEP PHONE NEAR WINDSHIELD"*.
* **Offline Behavior:** Buffers every coordinate fix into local SQLite FIFO table without UI interruption.

---

#### Screen 18: Route Navigation & Stops HUD
* **Route Key:** `DRIVER_ROUTE_HUD`
* **Role:** `DRIVER`
* **Purpose:** High-contrast list of remaining route stops with sequence numbers and planned arrival times.
* **Information Displayed:** Ordered stop cards showing stop name, sequence number, student pickup count, and skipped status (if all students absent).
* **User Actions:** View only (touch disabled while moving).
* **API Dependencies:** `GET /routes/{id}/stops`.
* **Permissions Required:** None.
* **Loading State:** List skeleton.
* **Empty State:** Clean list.
* **Error State:** Cached offline list displayed.
* **Offline Behavior:** Fully functional offline using SQLite route tables.

---

#### Screen 19: Breakdown & Incident Modal
* **Route Key:** `DRIVER_INCIDENT_MODAL`
* **Role:** `DRIVER`
* **Purpose:** Rapid single-tap emergency and mechanical breakdown dispatch to School TOCC.
* **Information Displayed:**
  * 4 large category buttons:
    * 🛑 **Mechanical Breakdown** (Flat tyre, engine overheat).
    * 🚦 **Heavy Traffic Delay** ($>15$ minutes delay).
    * 🚑 **Medical Emergency** (Student illness, accident).
    * ⚠️ **Emergency SOS Alert**.
* **User Actions:** Tap incident category -> Instant one-tap transmission with current GPS coordinates.
* **API Dependencies:** `POST /trips/{id}/incidents`.
* **Permissions Required:** `ACCESS_FINE_LOCATION`.
* **Loading State:** Confirmation indicator.
* **Empty State:** Category selector grid.
* **Error State:** If offline, queues incident in SQLite with highest sync priority (attempts immediate SMS fallback).
* **Offline Behavior:** Saves to SQLite and continues retry loop every 5 seconds.

---

#### Screen 20: Trip Summary Closeout Screen
* **Route Key:** `DRIVER_TRIP_SUMMARY`
* **Role:** `DRIVER`
* **Purpose:** Trip completion verification, total distance summary, and duty handoff.
* **Information Displayed:**
  * Total duration ($48\text{ mins}$), Total distance ($18.4\text{ km}$).
  * Students safely dropped at school ($32/32$).
  * Zero unresolved attendance records confirmation.
  * Final odometer input box.
* **User Actions:** Input closing odometer -> Tap "Complete Shift & Log Out".
* **API Dependencies:** `POST /trips/{id}/complete`.
* **Permissions Required:** None.
* **Loading State:** Closing shift spinner.
* **Empty State:** Summary statistics card.
* **Error State:** If unresolved students remain on roster: Blocks completion with crimson alert dialog: *"Attendant must mark 2 pending students before ending trip"*.
* **Offline Behavior:** Queues completion packet in SQLite. Foreground service terminates safely.

---

### 2.4 Attendant Curbside Screens

#### Screen 21: Attendant Home Dashboard
* **Route Key:** `ATTENDANT_HOME`
* **Role:** `ATTENDANT`
* **Purpose:** Attendant shift preparation, assigned bus route verification, and roster initialization.
* **Information Displayed:** Attendant name, assigned bus number, route name, total students on roster ($38$), morning/afternoon shift badge.
* **User Actions:** Tap "Open Student Manifest" -> Navigates to `ATTENDANT_STOP_ROSTER`, Tap "Log Out".
* **API Dependencies:** `GET /attendants/me/active-trip`.
* **Permissions Required:** None.
* **Loading State:** Shimmer dashboard card.
* **Empty State:** *"No route assigned for current shift"*.
* **Error State:** Offline cached roster badge.
* **Offline Behavior:** Loads cached manifest from SQLite.

---

#### Screen 22: Curbside Stop Roster Screen
* **Route Key:** `ATTENDANT_STOP_ROSTER`
* **Role:** `ATTENDANT`
* **Purpose:** Primary operational screen for rapid one-handed curbside student boarding and drop-off verification.
* **Information Displayed:**
  * Active stop banner: *"Stop 3: Sunrise Apartments (4 Students)"*.
  * Ordered list of students assigned to this stop:
    * Student photo, full name, grade/section.
    * Status badge: ⚪ `PENDING`, 🟢 `BOARDED`, 🔴 `ABSENT`, 🔵 `DROPPED`.
  * Action buttons per student:
    * **"BOARD"** (Large emerald 56px button).
    * **"ABSENT / NO-SHOW"** (Amber outline button).
    * **"HANDOVER"** (Appears during afternoon drop-off for PIN verification).
* **User Actions:**
  * Single tap "BOARD" -> Marks student boarded in $<50\text{ms}$; triggers light haptic buzz.
  * Tap "ABSENT" -> Launches 90-second countdown or marks excused.
  * Tap "HANDOVER" -> Opens `ATTENDANT_HANDOVER_MODAL`.
  * Tap "Next Stop" -> Advances roster sequence.
* **API Dependencies:** `POST /trips/{id}/students/{student_id}/status`.
* **Permissions Required:** `VIBRATE` (tactile confirmation feedback).
* **Loading State:** Optimistic instant UI update; background sync indicator.
* **Empty State:** *"No students assigned to this stop"*.
* **Error State:** Red border if duplicate tap detected.
* **Offline Behavior:** 100% operational offline. Every tap appends a cryptographically signed row to local SQLite.

---

#### Screen 23: Single-Use PIN Handover Modal
* **Route Key:** `ATTENDANT_HANDOVER_MODAL`
* **Role:** `ATTENDANT`
* **Purpose:** Verifying the 4-digit security PIN presented by an authorized relative or guardian during afternoon drop-off.
* **Information Displayed:**
  * Child photograph and full name.
  * Expected recipient name and mobile number.
  * 4-digit numeric keypad entry.
* **User Actions:**
  * Type 4-digit PIN provided by collecting adult.
  * Tap "Verify & Release Child".
  * Tap "Verification Failed / Deny Custody".
* **API Dependencies:** `POST /students/{id}/verify-handover-pin`.
* **Permissions Required:** None.
* **Loading State:** Validating PIN spinner.
* **Empty State:** Clean numeric keypad.
* **Error State:** 
  * Wrong PIN: Crimson alert *"INVALID PIN. DO NOT RELEASE CHILD. Contact parent immediately"*.
* **Offline Behavior:** Validates against pre-synced SHA-256 PIN hash stored securely in SQLite for today's trip.

---

#### Screen 24: 90-Second No-Show Protocol Modal
* **Route Key:** `ATTENDANT_NO_SHOW_MODAL`
* **Role:** `ATTENDANT`
* **Purpose:** Standardized operational protocol when a child is not present at their morning pickup stop.
* **Information Displayed:**
  * Child name and assigned stop.
  * Massive digital countdown timer (starts at `01:30`).
  * Action button: *"Call Primary Parent"* (launches masked virtual PBX proxy call).
* **User Actions:**
  * Tap "Call Parent".
  * Tap "Student Arrived" (cancels timer, marks boarded).
  * Tap "Confirm No-Show & Depart" (enabled when timer hits 0).
* **API Dependencies:** `POST /trips/{id}/students/{student_id}/no-show`.
* **Permissions Required:** None.
* **Loading State:** Active 1-second countdown tick.
* **Empty State:** Timer ticking.
* **Error State:** Logs GPS fix and timestamp to prove bus was physically present at the curb.
* **Offline Behavior:** Timer runs locally; no-show event buffered in SQLite.

---

#### Screen 25: Unresolved Attendance Exception Screen
* **Route Key:** `ATTENDANT_EXCEPTION_SCREEN`
* **Role:** `ATTENDANT`
* **Purpose:** End-of-trip reconciliation screen displaying any student whose attendance status was not resolved.
* **Information Displayed:**
  * Warning header: *"2 Students Unresolved"*.
  * List of students still marked `PENDING`.
  * Mandatory resolution buttons: *"Mark Absent"* or *"Confirm Boarded Earlier"*.
* **User Actions:** Resolve every student -> Tap "Submit Reconciled Roster".
* **API Dependencies:** `POST /trips/{id}/reconcile-attendance`.
* **Permissions Required:** None.
* **Loading State:** Submitting reconciled roster spinner.
* **Empty State:** Green checkmark: *"All students accounted for. Ready to close trip."*
* **Error State:** Cannot proceed until unresolved count is 0.
* **Offline Behavior:** Writes reconciliation to SQLite and syncs when bus connects to school Wi-Fi.
