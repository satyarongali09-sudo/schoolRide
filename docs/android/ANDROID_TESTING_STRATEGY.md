# SchoolRide Android Application — Quality Assurance & Testing Strategy

**Document ID:** SR-AND-TEST-011  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Senior QA Lead, Principal Android Architect, Mobile Reliability Engineer  

---

## 1. Testing Philosophy & Quality Guardrails

Testing a school transportation application requires standards beyond conventional consumer mobile apps. An unexpected background crash does not merely produce a poor user review—it can leave parents in distress and prevent a vehicle breakdown from reaching emergency dispatch.

```mermaid
flowchart TD
    subgraph Testing_Pyramid["SchoolRide Verification Pyramid"]
        E2E["1. Real-World Field Pilot & Physical Device Tests (Top Tier)"]
        Instrumented["2. Instrumented UI & Workflow Tests (Maestro / Detox)"]
        Integration["3. Integration Tests: SQLite WAL Queue & Network Interruption"]
        Unit["4. Unit Tests: Zustand Stores, Slerp Interpolation, Zod Validation (Base Tier)"]
        
        E2E --> Instrumented
        Instrumented --> Integration
        Integration --> Unit
    end
```

### Core Rule:
> **Emulator testing is completely insufficient for background GPS, battery drain, and thermal throttling. Physical Android hardware testing under real vehicle driving conditions is mandatory before pilot release.**

---

## 2. Test Hardware Matrix (Indian Commercial Realities)

Testing must execute on the actual budget hardware used by Indian commercial transport contractors:

| Device Model | Android Version | Chipset & RAM | OEM OS Fork | Target Test Focus |
| :--- | :---: | :---: | :---: | :--- |
| **Xiaomi Redmi 9A / 10A** | Android 10 / 11 | MediaTek Helio G25 (2GB RAM) | MIUI 12.5 / HyperOS | Aggressive memory killer, low-RAM background task survival. |
| **Vivo Y16 / Y02** | Android 12 | MediaTek Helio P35 (3GB RAM) | Funtouch OS 12 | Background location permission throttling, auto-start kill. |
| **Samsung Galaxy M13** | Android 13 | Exynos 850 (4GB RAM) | One UI Core 5.0 | Deep sleep (Doze mode) transition during screen-lock. |
| **Google Pixel 7a** | Android 14 / 15 | Google Tensor G2 (8GB RAM) | Pure Android (AOSP) | Android 14+ `FOREGROUND_SERVICE_LOCATION` compliance baseline. |

---

## 3. Four-Tier Testing Methodology

### Tier 1: Unit & Domain Logic Testing (Jest)
* **Scope:** Pure functions, state mutations, and data validators.
* **Test Suites:**
  1. `slerp.test.ts`: Verifies smooth spherical linear coordinate interpolation between two arbitrary GPS waypoints.
  2. `locationFilter.test.ts`: Verifies rejection of mock locations, impossible speed spikes ($>110\text{ km/h}$), and acceleration anomalies ($>8\text{ m/s}^2$).
  3. `validators.test.ts`: Validates Indian phone numbers (`^\+91[6-9]\d{9}$`), 4-digit numeric PINs, and license plate strings.
  4. `useTripStore.test.ts`: Verifies student status state machine transitions (`PENDING` -> `BOARDED` -> `DROPPED`).

### Tier 2: Local Persistence & Queue Integration Testing
* **Scope:** `expo-sqlite` WAL transactions and FIFO queue dequeue logic.
* **Test Suites:**
  1. **ACID Transaction Test:** Simulate sudden process termination during batch write; verify SQLite WAL rolls back cleanly without database corruption.
  2. **FIFO Dequeue Order:** Insert 50 timestamped coordinates; verify sync worker extracts them in strict chronological sequence (`ORDER BY device_recorded_at ASC`).
  3. **Idempotent Duplicate Rejection:** Attempt to insert the same boarding event twice; verify SQLite primary key constraint ignores duplicate without throwing unhandled exceptions.

### Tier 3: Instrumented End-to-End Workflow Testing (Maestro)
* **Scope:** Full user journeys executing inside the Android runtime.
* **Maestro Flows:**
  1. `driver_shift_flow.yaml`: Login with 4-digit PIN -> Complete 4-point checklist -> Start Trip -> Verify screen lockout overlay activates at simulated speed $>5\text{ km/h}$ -> End Trip.
  2. `attendant_boarding_flow.yaml`: Open Route 4A manifest -> Tap "BOARD" on Student 1 -> Verify haptic buzz -> Tap "ABSENT" on Student 2 -> Verify 90s countdown modal.
  3. `parent_tracking_flow.yaml`: Open Parent Home -> Toggle between Aarav and Ananya -> Open Live Map -> Verify bus marker smoothly tracks along route polyline.

### Tier 4: Real-World Physical Stress & Field Testing
* **Protocol 1: 30-Minute Screen-Locked Vehicle Drive**
  * Mount Redmi 9A on bus dashboard. Tap "START TRIP". Turn off screen display.
  * Drive vehicle for 30 minutes through city traffic.
  * **Pass Criteria:** Telemetry continues streaming to cloud; zero OS process termination; $<4\%$ battery depletion over 30 minutes.
* **Protocol 2: Cellular Dead Zone & Airplane Mode Recovery**
  * Start trip. Turn on Airplane Mode for 15 minutes while vehicle continues driving (simulating underpass/flyover shadow).
  * Mark 3 students as "BOARDED" on attendant phone while offline.
  * Disable Airplane Mode.
  * **Pass Criteria:** Local queue buffers 150 points and 3 attendance records; entire queue flushes to Supabase within 10 seconds of reconnect; zero data loss.
* **Protocol 3: Windshield Sunlight Thermal Stress Test**
  * Mount phone behind vehicle windshield under direct midday sun ($38^\circ\text{C}-42^\circ\text{C}$).
  * Run continuous tracking for 2 hours with phone plugged into 12V charger.
  * **Pass Criteria:** Thermal watchdog detects temperature $>44^\circ\text{C}$, safely throttles sampling to 10s, emits audio warning, and prevents device thermal shutdown.

---

## 4. Latency & Performance Acceptance Benchmarks

| Metric | Target Threshold | Measuring Tool / Benchmark |
| :--- | :---: | :--- |
| **Curbside Boarding Tap Latency** | **$< 50\text{ms}$** | React Native Performance Monitor (JS Frame Time) |
| **Telemetry Ingestion-to-Parent Map Latency** | **$< 1.5\text{s}$ (P95)** | End-to-end timestamp delta comparison |
| **FCM Push Notification Delivery** | **$< 5.0\text{s}$ (P90)** | FCM delivery latency monitor |
| **Active GPS Battery Depletion** | **$< 8.0\% \text{ / hour}$** | Android `BatteryManager` hardware metrics |
| **App Cold Launch Time** | **$< 1.8\text{s}$** | Android `am start -W` cold launch benchmark |
| **App Memory Footprint** | **$< 140\text{ MB}$** | Android Studio Memory Profiler |
