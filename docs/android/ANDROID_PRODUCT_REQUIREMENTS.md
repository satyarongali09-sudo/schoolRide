# SchoolRide Android Application — Product Requirements Document (PRD)

**Document ID:** SR-AND-PRD-001  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Principal Android Architect, Senior React Native Engineer, Mobile Product Manager, Application Security Engineer  

---

## 1. Executive Summary & Market Context

SchoolRide is a unified **School Transportation Management and Intelligence Platform (STMIP)** engineered specifically for the Indian school ecosystem. 

In India, over 150,000 educational institutions operate private bus fleets transporting more than 100 million students daily. The operational reality of this ecosystem presents unique engineering challenges:
1. **Hostile Cellular Environments:** Suburban routes routinely pass through 4G dead zones, cellular carrier handovers, and flyover/underpass GPS shadow zones.
2. **Aggressive OEM Battery Management:** Over 82% of Android smartphones in the Indian commercial driver market are manufactured by Xiaomi (MIUI/HyperOS), Vivo (Funtouch OS), Oppo/Realme (ColorOS), or Samsung (One UI). These operating systems employ aggressive, non-standard background task terminators that kill standard background services within 5 to 15 minutes.
3. **Shared Fleet Hardware:** Transport contractors and schools frequently provide shared, budget Android smartphones ($₹6,000 - ₹9,000$ price tier, typically 2GB–3GB RAM, MediaTek Helio A22 or Unisoc processors) mounted on the bus dashboard, used by multiple drivers across morning and afternoon shifts.
4. **Student Safety & Child Custody Accountability:** In urban India, student safety and verifiable guardian custody during afternoon drop-offs are paramount concerns. Verbal handovers or unverified releases create immense institutional liability.
5. **Regulatory Standards:** Fleet tracking must align with Ministry of Road Transport and Highways (MoRTH) standards, including future compatibility with AIS-140 certified telematics hardware.

The SchoolRide Android Application is engineered as a **Single Universal Binary with Dynamic Role Resolution**, seamlessly serving three primary user groups:
* **Parents & Legal Guardians:** Real-time visibility of their child's transit, ETA countdowns, verifiable custody handovers, advance absence submissions, and safety push notifications.
* **School Bus Drivers:** Zero-distraction, headless background GPS telemetry transmission, hands-free turn/stop audio cues, speed-gated touch lockouts, pre-trip vehicle inspections, and single-tap breakdown reporting.
* **Bus Attendants (Aayahs / Conductors):** Fast curbside student manifest checklist, one-tap boarding/drop-off verification, offline-first attendance recording, and secure single-use handover PIN validation.

---

## 2. Target Personas & Core Problem Statements

```mermaid
mindmap
  root((SchoolRide Android))
    Parent / Guardian
      Need: Anxious about child's whereabouts
      Need: Dislikes waiting in monsoon heat at bus stop
      Need: Needs secure handover to grandparents / neighbors
      Need: Requires instant alert if bus breaks down
    Bus Driver
      Need: Cannot touch phone while steering through traffic
      Need: Shares phone with evening shift driver
      Need: Low digital literacy; requires large touch targets & vernacular audio
      Need: Needs clear shift start and end boundaries
    Bus Attendant
      Need: Must check in 40+ kids in 60 seconds per stop
      Need: Works in rainy / curbside conditions with one hand
      Need: Needs offline operation when cell tower drops
      Need: Must defend against unverified strangers claiming a child
    School Transport Office
      Need: Real-time fleet synchronization with web TOCC
      Need: Immediate alert on route deviations or speeding
      Need: Comprehensive audit trail for parental disputes
```

### 2.1 Persona 1: Sunita (Primary Parent / Mother)
* **Demographics:** Working mother, Bengaluru, 34 years old.
* **Pain Points:** 
  * "School bus timing is unpredictable. If I reach the stop 3 minutes late, the bus is gone. If I reach 10 minutes early, I stand in the scorching sun or pouring rain."
  * "Sometimes I am stuck at work and my mother-in-law must collect my daughter. The conductor doesn't know her and refuses to release my child, or worse, releases her without checking ID."
* **Success Criteria:** Glides effortlessly through a clean, battery-friendly map tracking the bus with an accurate ETA; receives instant push notification the second her daughter boards or steps off; can authorize a neighbor in 15 seconds with a single-use PIN.

### 2.2 Persona 2: Ramesh (School Bus Driver)
* **Demographics:** Commercial heavy vehicle driver, Hyderabad, 48 years old. Uses a shared school-provided Redmi 9A mounted on the dashboard.
* **Pain Points:**
  * "I cannot look at a phone screen while driving a 40-seater bus on Indian roads. Police fine me if they see a phone in my hand."
  * "The morning driver leaves the phone with 20% battery and logs out. I have to log in quickly without remembering complicated passwords."
* **Success Criteria:** Checks in with his 4-digit PIN in 5 seconds; phone screen locks out completely once vehicle moves above $5\text{ km/h}$; GPS transmits continuously in the background even if the screen turns off; clear audio prompts announce approaching stops.

### 2.3 Persona 3: Lakshmi (Bus Attendant / Conductor)
* **Demographics:** School transport assistant, Pune, 38 years old. Operates standing near the bus door.
* **Pain Points:**
  * "Morning stops are chaotic. 5 students board at once while traffic honks behind us. I cannot type names or navigate slow dropdowns."
  * "Under the flyover near Stop 4, there is zero internet. The app must not freeze or lose student records."
* **Success Criteria:** Massive high-contrast buttons; one tap to mark "Boarded"; offline buffer instantly saves data; prompts for emergency PIN if an unfamiliar guardian arrives.

---

## 3. High-Level System Architecture & Scope Boundaries

```mermaid
flowchart TB
    subgraph Android_Device["SchoolRide Android Application (Expo SDK 52 Managed)"]
        direction TB
        AppShell["App Shell & Navigation Router"]
        
        subgraph Sub_Auth["Authentication & Role Gate"]
            AuthModule["Phone OTP / Shift PIN Authenticator"]
            RoleResolver["Institution & Role Permission Matrix"]
        end
        
        subgraph Sub_Parent["Parent Domain Module"]
            ParentHome["Parent Dashboard"]
            LiveMap["Smooth Slerp Interpolated Map (react-native-maps)"]
            AbsenceMgr["Absence & Stop Change Requestor"]
            HandoverMgr["Authorized Pickup & PIN Generator"]
        end
        
        subgraph Sub_Driver["Driver Domain Module"]
            DriverHome["Duty & Trip Readiness"]
            PreTrip["Digital Vehicle Inspection"]
            HeadlessGPS["Foreground Service GPS Engine (expo-location)"]
            SpeedLockout["Speed-Gated Safety Blackout Guard"]
            EmergencyModule["Breakdown & SOS Transmitter"]
        end
        
        subgraph Sub_Attendant["Attendant Domain Module"]
            ManifestRoster["Curbside Student Boarding Roster"]
            CustodyHandover["PIN Verification Modal"]
            ExceptionLogger["No-Show / Dispute Logger"]
        end
        
        subgraph Sub_Core["Platform Core Infrastructure"]
            ZustandStore["Reactive State Stores (Auth, Trip, Parent)"]
            SQLiteQueue["Encrypted SQLite FIFO Queue (expo-sqlite)"]
            SyncEngine["Idempotent Delta Sync Worker"]
            ThermalWatchdog["Battery & Thermal Protection Listener"]
        end
    end

    subgraph Backend_Cloud["SchoolRide Supabase Cloud & Edge Services"]
        EdgeAuth["Supabase Auth & Custom JWT Minting"]
        EdgeTelemetry["Telemetry Ingestion Edge Function (/api/v1/telemetry)"]
        RealtimePubSub["Supabase Realtime Broadcast (trip:{id})"]
        PostgreSQL[("PostgreSQL 16 Engine + Kernel RLS")]
        FCMGateway["Firebase Cloud Messaging (FCM) Pipeline"]
    end

    AppShell --> Sub_Auth
    Sub_Auth --> RoleResolver
    RoleResolver --> Sub_Parent
    RoleResolver --> Sub_Driver
    RoleResolver --> Sub_Attendant

    HeadlessGPS --> SQLiteQueue
    ManifestRoster --> SQLiteQueue
    SQLiteQueue --> SyncEngine

    SyncEngine -->|HTTPS Batch POST| EdgeTelemetry
    EdgeTelemetry --> PostgreSQL
    EdgeTelemetry --> RealtimePubSub
    RealtimePubSub -->|WebSocket In-Memory| LiveMap
    PostgreSQL -->|Database Webhooks| FCMGateway
    FCMGateway -->|Push Notification| Android_Device
```

---

## 4. Detailed Feature Breakdown & Acceptance Criteria

### 4.1 Module A: Universal Authentication & Role Resolution
| ID | Feature Name | Description | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **AUTH-01** | E.164 Phone OTP Login | Universal entry point for all users via verified Indian mobile number (`+91`). | • OTP delivered within 15 seconds.<br>• Resend throttled to 60-second cooldown.<br>• Automatic Android SMS Retriever API autofill. |
| **AUTH-02** | Role & Institution Resolution | Server inspects `user_roles` linked to authenticated profile; dynamically mounts appropriate role shell. | • If user has 1 role, immediately navigate to role home.<br>• If multi-role (e.g. Driver who is also a Parent), display Role Switcher selector.<br>• If unassigned, display Pending Institutional Approval screen. |
| **AUTH-03** | Shared Device Shift PIN Login | Fast 4-digit PIN authentication for pre-verified drivers on shared school hardware. | • Driver inputs phone + 4-digit PIN.<br>• Validated against `argon2id` hash on backend.<br>• 5 consecutive failures triggers account lockout.<br>• Issues scoped 8-hour shift JWT. |
| **AUTH-04** | Role Switching Guardrail | Secure in-app switching between authorized roles without re-authenticating. | • Only displays roles present in verified JWT claims.<br>• Drivers cannot switch to Parent mode while an active trip is running. |

### 4.2 Module B: Parent Experience (Trust, Visibility & Control)
| ID | Feature Name | Description | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **PAR-01** | Multi-Child Header Switcher | Smooth horizontal child carousel allowing parents with multiple enrolled kids to toggle views instantly. | • Displays student photo, grade, section, and bus assignment.<br>• Switching updates all trip, route, and stop data in $<100\text{ms}$. |
| **PAR-02** | Live Tracking with Smooth Slerp | Interactive native map displaying bus position, assigned stop, and route polyline. | • Marker position smoothly glides between 3-second fixes using Spherical Linear Interpolation.<br>• Bus heading rotates smoothly to match travel vector.<br>• Zero map API cost (Google Maps Native SDK). |
| **PAR-03** | Multi-Tier Staleness Watchdog | Clear visual badge indicating GPS connection health. | • 0-15s: 🟢 **Live**.<br>• 16-60s: 🟡 **Connecting (Minor Delay)**.<br>• 61-300s: ⚪ **GPS Interrupted (Last Seen at [Landmark] 2m ago)**.<br>• $>5$m: 🔴 **Signal Lost (Dispatch Alerted)**. Never display stale GPS as live. |
| **PAR-04** | Predictive Stop ETA Engine | Real-time arrival countdown based on live vehicle speed, route remaining distance, and traffic delay. | • Updates dynamically every telemetry fix.<br>• Inverts to "Arriving Now" when bus enters 200m stop geofence. |
| **PAR-05** | Advance Student Absence | Parent submits absence for morning, afternoon, or full day. | • Rejects requests submitted within 30 minutes of scheduled start (`CUTOFF_EXCEEDED`).<br>• Instantly marks child as `EXCUSED_ABSENCE` on attendant roster.<br>• Displays confirmation card with cancellation option. |
| **PAR-06** | Single-Use Handover PIN Generator | Secure 4-digit PIN generated by parent for ad-hoc custody handover to authorized relatives or neighbors. | • Valid only for the specified calendar date and student.<br>• Displays recipient name, phone, and 4-digit PIN.<br>• Invalidator button to revoke PIN immediately. |
| **PAR-07** | Authorized Guardians Directory | List of pre-approved adults cleared for recurring child collection with verified ID proof and photo. | • Displays full name, relation, photo, and ID hash.<br>• Emergency contacts visually segregated from custody-authorized adults. |

### 4.3 Module C: Driver Experience (Safety First, Headless Operation)
| ID | Feature Name | Description | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **DRV-01** | Pre-Trip Safety Inspection | Mandatory 4-point digital checklist required before "START TRIP" button activates. | • Must verify: Brakes & Tyres, Emergency Exit unlocked, First Aid kit stocked, Fire Extinguisher inspected.<br>• Timestamped audit record committed to backend. |
| **DRV-02** | Headless Android Foreground Service | Continuous GPS beaconing with non-dismissible persistent ongoing notification. | • Service declared with `foregroundServiceType="location"`.<br>• Survives screen lock, screen timeout, and backgrounding.<br>• Holds partial CPU wake lock during active trip.<br>• Automatically shuts down when driver taps "END TRIP". |
| **DRV-03** | Speed-Gated Touch Lockout Guard | Full-screen blackout overlay disabling all touch interaction whenever vehicle exceeds $5\text{ km/h}$. | • Activates within 1.0 second of GPS speed exceeding $5\text{ km/h}$.<br>• Deactivates only after speed remains $0\text{ km/h}$ for $>5$ continuous seconds.<br>• Displays only large speed readout and SOS trigger. |
| **DRV-04** | Hands-Free Vernacular Audio Chimes | Spoken audio prompts announcing upcoming stops and skipped stops. | • Uses native TTS / pre-cached audio prompts in English, Hindi, and regional languages.<br>• Chimes 400m before stop: *"Approaching Stop 4: Botanical Garden"*. |
| **DRV-05** | Single-Tap Emergency / Breakdown | High-visibility emergency menu for mechanical breakdowns, traffic delays, or medical emergencies. | • Single tap triggers critical incident ticket to TOCC.<br>• Transmits current coordinates and allows quick dispatch of relief bus. |
| **DRV-06** | Trip Closeout Reconciliation Guard | Safety check preventing trip termination if any student remains in `PENDING` status. | • "END TRIP" blocked if onboard roster has unverified students.<br>• Forces attendant to confirm all students have stepped off inside school gates. |

### 4.4 Module D: Attendant Experience (Fast Curbside Roster Operations)
| ID | Feature Name | Description | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **ATT-01** | Ordered Route Manifest | Student list grouped chronologically by stop sequence. | • Next scheduled stop automatically expanded.<br>• Displays student name, grade, section, stop name, and photo.<br>• Excused absences displayed with distinct strike-through styling. |
| **ATT-02** | High-Speed Curbside Boarding | Ergonomic one-tap boarding action optimized for rapid single-handed thumb operation. | • Tap "BOARD" transitions state to `BOARDED` in $<50\text{ms}$ locally.<br>• Captures attendant profile ID, timestamp, and GPS fix.<br>• Prevents double-tap duplicate events. |
| **ATT-03** | 90-Second No-Show Countdown Protocol | Guided workflow when student is missing from assigned morning pickup stop. | • Attendant initiates 90s countdown timer.<br>• Button to trigger masked phone call to parent.<br>• After expiry, attendant taps "NO SHOW" with GPS-verified proof of curb arrival. |
| **ATT-04** | Secure Custody Handover Verification | Modal requiring input of the 4-digit Single-Use PIN before afternoon child handover. | • Attendant enters PIN provided by collecting adult.<br>• Client verifies against encrypted local hash or remote endpoint.<br>• Success logs attendant identity and release timestamp. Failure alerts dispatch. |
| **ATT-05** | Offline Attendance Queue | Full functionality during cellular dropouts. | • All boarding, drop-off, and handover actions write to local SQLite.<br>• UI displays amber status badge: *"Operating Offline (3 actions queued)"*.<br>• Auto-syncs without data loss upon network reconnection. |

---

## 5. Non-Functional Requirements & Performance Benchmarks

```mermaid
graph LR
    subgraph Reliability["P99 Reliability"]
        R1["Zero Lost Boarding Events"]
        R2["Automatic SQLite Flush on 4G recovery"]
        R3["App Crash Rate < 0.1%"]
    end
    
    subgraph Latency["Latency Targets"]
        L1["Curbside Tap Response: < 50ms"]
        L2["Telemetry Ingest to Parent: < 1.5s"]
        L3["FCM Push Delivery: P90 < 5s"]
    end
    
    subgraph Hardware["Hardware Guardrails"]
        H1["Battery Drain < 8% / hour"]
        H2["Thermal Throttle at 44°C"]
        H3["Memory Footprint < 140MB"]
    end
```

### 5.1 Battery Consumption & Thermal Limits
* **Maximum Battery Depletion:** The driver application must consume less than **$8\%$ battery per hour** of active GPS tracking on a standard 4,000 mAh Android device.
* **Thermal Step-Down:** Continuous sampling must step down automatically if internal battery temperature exceeds $44^\circ\text{C}$ to protect hardware mounted behind windshields.

### 5.2 Network Bandwidth & Optimization
* **Payload Footprint:** Telemetry batch uploads must be compressed JSON payloads under **$1.2\text{ KB}$ per 10-point batch**.
* **Monthly Data Cap:** An active bus transmitting for 6 hours daily must consume less than **$150\text{ MB}$ of cellular data per month**.

### 5.3 Storage & Retention
* **Local Offline Buffer:** The SQLite queue must store up to **3,600 telemetry points (~3 hours of driving)** and **500 attendance events** with an on-disk footprint under **$15\text{ MB}$**.
* **Cache Expiry:** Finished trip rosters and historical breadcrumbs older than 24 hours must be pruned automatically from the mobile SQLite store.

---

## 6. Regulatory & Compliance Standards

1. **Digital Personal Data Protection Act (DPDP Act 2023, India):**
   * Verifiable Parental Consent (VPC) required before processing student personal data.
   * Telemetry packets decouple student identities from location pings.
   * Phone number masking for all driver-parent interactions (no direct mobile number exposure).
2. **MoRTH & AIS-140 Compatibility:**
   * Telemetry schema matches standard AIS-140 fields (`latitude`, `longitude`, `speed_kmh`, `heading`, `ignition_status`, `panic_button_active`, `timestamp_utc`).
   * Ready for hybrid operation where an external AIS-140 OBD-II tracker feeds the same ingestion pipeline.
3. **Google Play Store Policy Compliance:**
   * Android Location Permissibility: `ACCESS_BACKGROUND_LOCATION` strictly justified for commercial driver safety and student tracking.
   * Prominent In-App Disclosure displayed prior to requesting background location permissions.
   * Dynamic permission isolation: Parents are never prompted for background GPS permissions.
