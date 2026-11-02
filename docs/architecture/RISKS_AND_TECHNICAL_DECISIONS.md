# SchoolRide — Architectural Decision Records, Risks & Fallbacks

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Software Architect & Risk Analyst  
**Scope:** Formal Architectural Decision Records (ADRs), Verified vs. Unverified Assumptions, and Risk Mitigation Playbooks  

---

## 1. Formal Architectural Decision Records (ADRs)

### ADR-001: Supabase Edge + Realtime Broadcast vs. Dedicated Go/Redis Ingestion Gateway
* **Context:** A school bus transmits coordinates every 3 seconds. For 50 buses operating simultaneously, this generates ~1,000 HTTP ingestion requests/minute and thousands of fan-out WebSocket updates to parents and dispatchers.
* **Decision:** Adopt **Supabase Edge Functions + Supabase Realtime Broadcast** for Phase 1 MVP.
* **Rationale:**
  * Avoids deploying and maintaining custom container infrastructure (ECS / Kubernetes / Redis clusters) during initial validation.
  * Supabase Realtime Broadcast runs entirely in-memory over Phoenix PubSub channels; coordinates do NOT write to the PostgreSQL Write-Ahead Log (WAL), eliminating database disk I/O bottlenecks.
  * Clean REST interface (`POST /api/v1/telemetry`) ensures the client app does not care what sits behind the endpoint.
* **Re-evaluation Trigger:** When active simultaneous fleet exceeds 250 active buses, or if synthetic load benchmarking reveals Edge Function execution latency $>500\text{ms}$, swap the ingestion layer for a dedicated Go/Redis microservice on Fly.io or AWS ECS.

---

### ADR-002: Google Maps Native SDK (Mobile) + MapLibre GL (Web Admin)
* **Context:** Map rendering and routing APIs represent one of the highest variable operating cost drivers in fleet telematics. Google Maps JavaScript API charges \$7.00 per 1,000 map loads, which would bankrupt a low-margin school SaaS product.
* **Decision:** 
  1. On **Mobile Applications (React Native / Expo)**, use the **Google Maps Native SDK (Android/iOS)** via `react-native-maps`.
  2. On **Web Admin Dashboards (Next.js)**, use open-source **MapLibre GL** with vector tiles (Protomaps / OpenMapTiles).
* **Rationale:**
  * Google provides **unlimited mobile native map loads at zero charge** under standard mobile SDK terms.
  * MapLibre GL on the web provides high-performance WebGL rendering for 20+ simultaneous moving vehicle markers without incurring per-load commercial API bills.
  * Google Directions API is called strictly once during route definition to generate the polyline path; it is **never polled continuously** during live tracking.

---

### ADR-003: Encrypted Local SQLite FIFO Buffer for Offline Telemetry Resiliency
* **Context:** Cellular networks in India suffer frequent signal dropouts under flyovers, in tunnels, and along rural road corridors. Telemetry data lost during disconnects creates gaps in boarding audit logs and prevents dispute defense.
* **Decision:** Implement an encrypted, local **SQLite FIFO Buffer** (`expo-sqlite`) in the driver application.
* **Rationale:**
  * In-memory arrays vanish if the Android OS kills the process.
  * SQLite provides ACID persistence. Points are written synchronously with verified monotonic device timestamps and dequeued only when the server returns `HTTP 200/204`.

---

### ADR-004: Decoupled Telemetry Streaming vs. Discrete Boarding Event Stream
* **Context:** Continuous GPS coordinates are ephemeral, transient, and decay in value within minutes. In contrast, a student boarding or drop-off event is a legally sensitive, permanent audit record.
* **Decision:** Architecturally decouple GPS beaconing from the boarding event pipeline:
  * Coordinates stream via WebSocket broadcast and overwrite a single hot-state row (`trip_live_location`).
  * Boarding events trigger transactional database writes (`trip_students`), immutable audit logs, and priority push notifications.
* **Rationale:** Prevents high-frequency coordinate noise from locking transactional database tables or corrupting student attendance state.

---

### ADR-005: Headless Screen-Locked Driving Mode & Speed-Gated Touch Lockout
* **Context:** Expecting a driver to interact with a phone while steering a commercial bus through Indian peak-hour traffic violates fundamental safety principles and creates severe legal liability.
* **Decision:**
  1. The driver app functions as a **headless background service** with the screen locked once the trip starts.
  2. If the screen is on, a **speed-gated physical touch lockout** disables all interactive UI whenever speed exceeds $5\text{ km/h}$.
  3. Hands-free audio chimes provide turn and stop notifications.
* **Rationale:** Guarantees zero driver distraction while maintaining uninterrupted background GPS beaconing.

---

### ADR-006: Hybrid Authentication (SMS OTP Onboarding + Shift PIN Shift Login)
* **Context:** Commercial drivers frequently share school-owned Android smartphones across morning and afternoon shifts. Requiring SMS OTP for every single shift causes operational delays if the driver does not have their personal SIM card in the vehicle device.
* **Decision:** Use SMS OTP for initial account registration and administrative approval. For daily operations, issue an **Assigned 4-Digit Security PIN** tied to the driver’s profile.
* **Rationale:** Enables fast, 5-second check-in on any shared school device while maintaining strict audit traceability. PIN sessions are bound to a single trip and auto-expire upon trip completion.

---

## 2. Verified Technical Limits vs. Unverified Working Assumptions

```mermaid
flowchart TD
    subgraph Verified_Technical_Facts["Verified Technical & Hardware Facts"]
        V1["Google Maps Native Mobile SDK provides zero-cost map views"]
        V2["Android 14+ strictly requires FOREGROUND_SERVICE_LOCATION"]
        V3["Supabase PostgreSQL supports transactional ACID & RLS"]
        V4["FCM delivers high-priority background push on Android"]
    end

    subgraph Unverified_Assumptions["Unverified Working Assumptions (To Benchmark)"]
        U1["Supabase Realtime handles 50 simultaneous buses on $25 Pro tier"]
        U2["Budget Android device battery depletion remains < 10%/hr"]
        U3["Windshield mount temperature remains < 45°C under direct summer sun"]
        U4["Parent network connection maintains stable WebSocket for 30 mins"]
    end
```

### Benchmarking Protocol Prior to Pilot Launch
1. **Realtime Concurrency Benchmark:** Run k6 load test simulating 50 buses streaming telemetry at 3-second intervals for 60 minutes. Measure WebSocket message delivery delay and server CPU.
2. **Thermal & Battery Stress Test:** Mount test device (Redmi 9A, Android 11) in a vehicle windshield for 3 hours under ambient $38^\circ\text{C}$ temperature. Record battery percentage drop and internal battery temperature every 5 minutes.

---

## 3. Known Risks & Fallback Mitigation Playbooks

| Risk Scenario | Likelihood | Impact | Warning Indicator | Architectural Fallback Playbook |
| :--- | :---: | :---: | :--- | :--- |
| **Aggressive OEM Battery Killer (Xiaomi / Vivo / Oppo)** | **HIGH** | **CRITICAL** | GPS telemetry stops streaming after 15–20 minutes of screen-lock. | Implement persistent ongoing notification with `PRIORITY_HIGH`. During app onboarding, launch deep-link intent guiding user to OEM battery settings to whitelist SchoolRide from battery optimization. |
| **Device Windshield Overheating ($>46^\circ\text{C}$)** | **HIGH** | **HIGH** | BatteryManager emits high-temperature intent; Android threatens thermal shutdown. | App automatically throttles GPS polling interval from 3s to 10s. Emits audio chime instructing driver to move phone away from windshield glass (use air-vent mount clip). |
| **PostgreSQL Write Amplification Under Load** | **MEDIUM** | **CRITICAL** | Database CPU spikes $>80\%$; disk I/O alerts triggered in Supabase. | Verify that raw GPS points are NOT being written to database on every ping. Ephemeral fixes must route strictly through Realtime Broadcast; downsample historical log writes to 30-second intervals. |
| **Statutory AIS-140 Misunderstanding by Schools** | **HIGH** | **HIGH** | School administrator assumes smartphone app satisfies RTO annual fitness inspection. | Prominently display compliance disclaimer in all web admin footers: *"SchoolRide smartphone tracking is an operational fleet management tool, not an RTO-certified AIS-140 inspection device."* |
| **Parent Mobile Network Handover Dropouts** | **HIGH** | **LOW** | Parent app displays disconnected state while walking out of home Wi-Fi into cellular 4G. | Implement exponential backoff WebSocket auto-reconnect logic (reconnect attempts at 1s, 2s, 4s, 8s). Show graceful "Reconnecting..." status badge. |
