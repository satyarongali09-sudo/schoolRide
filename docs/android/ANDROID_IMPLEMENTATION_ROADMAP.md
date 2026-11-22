# SchoolRide Android Application — Phased Implementation Roadmap

**Document ID:** SR-AND-PLAN-012  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Principal Technical Program Manager, Principal Android Architect, Lead Release Engineer  

---

## 1. Phased Execution Sequence & Topological Dependencies

Implementation follows a strict dependency order: foundational native build configurations, local storage, and authentication must be validated before operational and consumer interfaces are constructed.

```mermaid
gantt
    title SchoolRide Android Phased Implementation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Foundations & Auth
    Native Build & Config Plugins     :a1, 2026-11-24, 4d
    Design Tokens & Navigation Stacks :a2, after a1, 3d
    Phone OTP & Shift PIN Auth        :a3, after a2, 4d
    section Phase 2: Driver GPS Engine
    Foreground Location TaskManager   :b1, after a3, 5d
    Speed Lockout & Pre-Trip HUD      :b2, after b1, 4d
    Thermal Watchdog & Anti-Spoofing  :b3, after b2, 3d
    section Phase 3: Attendant & Offline
    SQLite WAL FIFO Queue             :c1, after b1, 4d
    Curbside Boarding & Handover PIN  :c2, after c1, 4d
    Offline Auto-Sync Worker          :c3, after c2, 3d
    section Phase 4: Parent Portal
    Google Maps Native & Polyline     :d1, after b3, 4d
    Slerp 60 FPS Interpolation        :d2, after d1, 3d
    Absence Form & FCM Push Handlers  :d3, after d2, 4d
    section Phase 5: Reliability & OEM
    Xiaomi / Vivo Battery Whitelisting:e1, after d3, 4d
    Network Disconnect & Field Drives :e2, after e1, 5d
    section Phase 6: Pilot Release
    Production AAB & Play Store Ready :f1, after e2, 4d
    Single-School Field Pilot (3 Buses):f2, after f1, 10d
```

---

## 2. Phase-by-Phase Technical Breakdown

---

### Phase 1: Native Mobile Foundations, Navigation & Secure Authentication
* **Primary Objective:** Upgrade `apps/mobile` with native Android dependencies, configure Expo config plugins, establish design tokens, and deliver verified Phone OTP and Shift PIN authentication.
* **Dependencies:** Existing monorepo packages (`@schoolride/types`, `@schoolride/validators`).
* **Key Deliverables:**
  * Configure `apps/mobile/app.json` with Android plugins (`expo-location`, `expo-notifications`, `expo-secure-store`, `react-native-maps`).
  * Install dependencies: `@react-navigation/native`, `@react-navigation/native-stack`, `zustand`, `@tanstack/react-query`, `expo-sqlite`, `expo-secure-store`.
  * Deliver `theme/` design token system (Neutral slate palette, 10% semantic accents, concentric radii).
  * Implement `AuthNavigator`: `PhoneOtpScreen.tsx`, `ShiftPinLoginScreen.tsx`, and `RoleSelectScreen.tsx`.
  * Hydrate `useAuthStore` using hardware-backed KeyStore tokens via `expo-secure-store`.
* **Testing Gates:**
  * Unit tests verifying Indian phone regex (`+91...`) and 4-digit PIN validator.
  * Successful OTP verification issuing valid JWT with custom claims.
  * Shared device shift login verifies `argon2id` hash; 5 failures locks account.
* **Definition of Done (DoD):** Monorepo builds cleanly; `npx expo prebuild` generates valid Android Studio project; users can authenticate and resolve roles on real Android devices.

---

### Phase 2: Driver Safety & Headless Background GPS Engine
* **Primary Objective:** Deliver the headless Android foreground service for continuous background location streaming, speed-gated touch lockout, and pre-trip inspections.
* **Dependencies:** Phase 1 (Authenticated driver session).
* **Key Deliverables:**
  * Implement `services/location/foregroundService.ts` via `expo-task-manager` and `expo-location`.
  * Declare `android:foregroundServiceType="location"` in manifest with sticky notification channel.
  * Implement `services/location/locationFilter.ts` (Adaptive sampling: cruising 3s, congested 6s, stationary 30s).
  * Build `DrivingLockoutOverlay.tsx` (Activates within 1.0s of speed $>5\text{ km/h}$).
  * Implement `PreTripChecklistScreen.tsx` (Mandatory 4-point safety verification).
  * Implement `services/location/thermalWatchdog.ts` (Throttles polling if battery temp $>44^\circ\text{C}$).
* **Testing Gates:**
  * 30-minute vehicle drive with screen locked: verify coordinates continue streaming without Android OS killing the background task.
  * Verification that touch screen is 100% disabled while moving $>5\text{ km/h}$.
  * Anti-spoofing test: Mock locations rejected immediately.
* **Definition of Done (DoD):** Driver app successfully tracks vehicle in background with display off; speed lockout engages seamlessly; telemetry batch posts to `/api/v1/telemetry`.

---

### Phase 3: Attendant Curbside Operations & Offline Persistence
* **Primary Objective:** Deliver the curbside student boarding checklist, single-use handover PIN verification, and the local SQLite FIFO queue for complete offline operation.
* **Dependencies:** Phase 1 (Attendant auth) and Phase 2 (Local SQLite setup).
* **Key Deliverables:**
  * Initialize `expo-sqlite` in WAL mode (`offline_telemetry_queue`, `offline_attendance_queue`, `cached_student_roster`).
  * Implement `StopRosterScreen.tsx` with high-contrast, one-tap curbside buttons.
  * Implement `TemporaryHandoverModal.tsx` for 4-digit PIN custody validation.
  * Implement `NoShowTimerModal.tsx` (90-second digital countdown protocol).
  * Build `services/db/syncEngine.ts` (NetInfo reachability listener + FIFO batch dequeuer).
* **Testing Gates:**
  * Curbside tap latency benchmark: UI updates in $<50\text{ms}$.
  * Network disconnect test: Turn on Airplane mode, mark 5 students boarded, turn off Airplane mode; verify all 5 events flush in chronological order without duplicates.
* **Definition of Done (DoD):** Attendant can check in students curbside with zero network connection; data auto-syncs with zero loss upon network recovery.

---

### Phase 4: Parent Real-Time Tracking & Family Experience
* **Primary Objective:** Deliver the parent consumer experience: native live bus tracking with smooth marker interpolation, multi-child switcher, advance absence reporting, and FCM push notifications.
* **Dependencies:** Phase 2 (Active vehicle telemetry stream) and Phase 3 (Boarding events).
* **Key Deliverables:**
  * Implement `LiveTrackingScreen.tsx` with native Google Maps SDK (`react-native-maps`).
  * Implement `utils/slerp.ts` for smooth 60 FPS marker interpolation and heading rotation.
  * Implement `components/parent/TelemetryStatusPill.tsx` (🟢 Live, 🟡 Delay, ⚪ Stale, 🔴 Lost).
  * Build `ChildCarousel.tsx` for instant switching between enrolled siblings.
  * Implement `AbsenceManagementScreen.tsx` (30-minute cutoff policy enforcement).
  * Configure `expo-notifications` with Android notification channels (`schoolride_student_transit`, `schoolride_emergencies`).
* **Testing Gates:**
  * Smooth interpolation benchmark: Vehicle marker glides without jumping or stuttering.
  * Staleness test: Disconnect driver phone; verify parent map transitions badge to ⚪ Grey Stale within 60 seconds.
  * Absence cutoff test: Submitting absence within 30 minutes of departure rejected with clear error.
* **Definition of Done (DoD):** Parents can track their child's bus smoothly in real time, receive instant push notifications on boarding, and report absences effortlessly.

---

### Phase 5: Reliability Hardening & OEM Battery Optimization
* **Primary Objective:** Optimize the application to survive aggressive OEM battery killers (Xiaomi HyperOS, Vivo Funtouch, Oppo ColorOS, Samsung One UI) and harsh real-world conditions.
* **Dependencies:** All functional screens complete (Phases 1-4).
* **Key Deliverables:**
  * Implement OEM battery optimization detection intent (`Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`).
  * Add custom visual onboarding cards tailored to Xiaomi, Vivo, Oppo, and Samsung settings.
  * Implement exponential backoff and circuit breaker for API retries.
  * Run thermal stress test: 2 hours in windshield mount under midday sun.
* **Testing Gates:**
  * Zero background task kills over 60 minutes of driving on Redmi 9A and Vivo Y16.
  * Memory footprint remains below $140\text{ MB}$ under prolonged usage.
* **Definition of Done (DoD):** App certified stable across budget Android device matrix with zero unhandled crashes.

---

### Phase 6: Production Build & Single-School Field Pilot
* **Primary Objective:** Generate signed release Android Application Bundles (AAB), perform synthetic telemetry load tests, and execute a live pilot with 1 school, 3 buses, and 50 parents.
* **Dependencies:** Phase 5 certification.
* **Execution Gates:**
  1. **Synthetic Telemetry Load Test:** 50 simulated buses transmitting telemetry every 3 seconds for 1 hour. Verify P95 edge latency $<300\text{ms}$ and zero database lockups.
  2. **Release Build Generation:** `eas build --platform android --profile production` generating signed AAB with ProGuard / R8 code shrinking and resource optimization.
  3. **Dry-Run Week:** 3 buses operate empty routes; drivers verify background GPS, wake locks, and battery drain.
  4. **Live 10-Day Student Pilot:** Real morning and afternoon runs with active parent tracking and curbside attendant check-in.
* **Definition of Done (DoD):** Pilot successfully completed with $>95\%$ parent satisfaction, zero safety exceptions, and signed User Acceptance Criteria.
