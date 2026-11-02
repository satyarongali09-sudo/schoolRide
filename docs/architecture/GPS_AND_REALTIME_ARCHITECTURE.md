# SchoolRide — GPS Telemetry & Realtime Streaming Architecture

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Mobile Architect & Realtime Systems Engineer  
**Scope:** Android Foreground Telemetry, Adaptive Sampling, WebSocket PubSub, Battery Optimization, and Offline Recovery  

---

## 1. End-to-End GPS Telemetry Lifecycle

```mermaid
flowchart TD
    subgraph Mobile_Driver_App["Driver Smartphone (React Native / Expo)"]
        Init["Trip Initialized & Permissions Verified"] --> FG_Start["Start Android Foreground Service (Sticky Notification)"]
        FG_Start --> Screen_Lock["Screen Locked & Placed on Dashboard"]
        Screen_Lock --> Sensor_Read["Read FusedLocationProvider (GPS + GLONASS)"]
        Sensor_Read --> Filter_Engine["Adaptive Speed & Accuracy Filter"]
        Filter_Engine --> Buffer_Check{"Network Available?"}
        Buffer_Check -->|Yes| HTTP_Batch["POST /api/v1/telemetry (JSON Batch)"]
        Buffer_Check -->|No| SQLite_Queue["Append to Local SQLite FIFO Buffer"]
        SQLite_Queue -.->|On Network Reconnect| HTTP_Batch
    end

    subgraph Edge_Gateway["Ingress Tier (Supabase Edge)"]
        HTTP_Batch --> Validate["Validate JWT, Speed (<110 km/h) & Heading"]
        Validate --> Ingest_Split{"Valid Packet?"}
        Ingest_Split -->|Yes| Fanout_Broadcast["Broadcast to WebSocket Channel trip:{id}"]
        Ingest_Split -->|Yes| Upsert_Hot["UPSERT trip_live_location (Single Row)"]
        Ingest_Split -->|Downsampled| Log_History["INSERT trip_location_logs (Every 30s)"]
    end

    subgraph Egress_Clients["Realtime Egress Tier"]
        Fanout_Broadcast --> Parent_Map["Parent Mobile Map (Interpolated Marker)"]
        Fanout_Broadcast --> Admin_TOCC["TOCC Fleet Live Map (MapLibre GL)"]
    end
```

---

## 2. Mobile Telemetry Ingestion & Sampling Strategy

### 2.1 Android Background Service & Permission Configuration
To survive aggressive OEM battery killers (Xiaomi HyperOS, Vivo Funtouch, Oppo ColorOS, Samsung OneUI), the driver application configures:
1. **Foreground Service Declaration (`AndroidManifest.xml`):**
   * Service Type: `android:foregroundServiceType="location"` (Mandatory under Android 14+).
   * Permissions: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`, `WAKE_LOCK`.
2. **Sticky Persistent Notification:**
   * A non-dismissible Ongoing Notification with channel priority `PRIORITY_HIGH` and text: *"SchoolRide Active: Transmitting bus location for Route 4A"*.
3. **Partial WakeLock Management:**
   * The app holds an explicit `PowerManager.PARTIAL_WAKE_LOCK` preventing the CPU from entering deep sleep during active trips.

### 2.2 Adaptive Speed-Based Sampling Engine
Continuous 1-second GPS polling drains battery within 2 hours and overheats hardware. SchoolRide employs an **adaptive sampling algorithm**:

$$\text{Telemetry Mode} = \begin{cases} 
\mathbf{Cruising} & (\text{Speed} \ge 15\text{ km/h}) \longrightarrow \text{Sample every } 3\text{ seconds or } 15\text{ meters} \\
\mathbf{Congested} & (3\text{ km/h} \le \text{Speed} < 15\text{ km/h}) \longrightarrow \text{Sample every } 6\text{ seconds or } 10\text{ meters} \\
\mathbf{Stationary} & (\text{Speed} < 3\text{ km/h for } > 45\text{ seconds}) \longrightarrow \text{Sample every } 30\text{ seconds (Heartbeat)}
\end{cases}$$

### 2.3 Thermal Management & Hardware Protection
* Devices mounted behind windshields under direct Indian summer temperatures ($38^\circ\text{C} - 45^\circ\text{C}$) experience severe thermal strain.
* **Thermal Listener:** App monitors `BatteryManager.EXTRA_TEMPERATURE`:
  * If battery temperature exceeds **$44^\circ\text{C}$**: Automatically steps down GPS polling to 10 seconds.
  * If battery temperature exceeds **$48^\circ\text{C}$**: Emits low-frequency audio alert advising driver to move phone away from direct sunlight.

---

## 3. Network Transmission, Offline Queuing & Idempotency

```mermaid
sequenceDiagram
    autonumber
    participant Sensor as GPS Hardware
    participant SQLite as Local SQLite Queue
    participant Net as Network Monitor (NetInfo)
    participant Edge as Telemetry Ingestion Edge
    participant PG as PostgreSQL

    Sensor->>SQLite: Write Point { uuid, lat, lng, speed, ts }
    Net-->>SQLite: Network Status: CONNECTED
    
    SQLite->>Edge: POST /api/v1/telemetry (Batch of 10 points)
    Note over Edge: Validates Points & Idempotency
    
    Edge->>PG: INSERT INTO trip_location_logs ... ON CONFLICT (idempotency_key) DO NOTHING
    Edge-->>SQLite: HTTP 200 OK { processed_count: 10 }
    
    SQLite->>SQLite: DELETE FROM local_queue WHERE id IN (synced_ids)
```

### Resiliency Guarantees
1. **Local SQLite FIFO Buffer:** If 4G signal is lost, points are written to an encrypted local SQLite table (`offline_telemetry_queue`). The queue holds up to 3,600 points (~3 hours of driving data).
2. **Burst Synchronization:** Upon signal recovery, points are dequeued in chronological batches of 15 points per HTTP request.
3. **Monotonic Device Timestamps:** Every telemetry point carries a verified `device_recorded_at` UTC timestamp. Network lag or out-of-order burst delivery never overwrites newer location fixes on the parent map.

---

## 4. Realtime Distribution & Client Rendering

```mermaid
flowchart LR
    subgraph Realtime_PubSub["Supabase Realtime (Phoenix Channels)"]
        Topic["Topic: trip:{trip_id}"]
    end

    subgraph Parent_Client["Parent Mobile App"]
        WS_Listener["WebSocket Listener"] --> Dead_Reckon["Dead-Reckoning & Interpolation Engine"]
        Dead_Reckon --> Animated_Marker["React Native Map Animated.Marker (60 FPS)"]
        WS_Listener --> Heartbeat_Watchdog["Staleness Watchdog Timer"]
        Heartbeat_Watchdog --> Status_Pill["Status: Live / Amber / Grey Stale"]
    end

    Topic --> WS_Listener
```

### 4.1 Client-Side Dead-Reckoning & Smooth Interpolation
* Rather than jumping abruptly every 3 seconds, the parent mobile client applies a **spherical linear interpolation (Slerp) and dead-reckoning filter**:
  * Vehicle marker smoothly glides along the road vector based on the latest verified `speed_kmh` and `heading`.
  * New incoming WebSocket fixes gently nudge the marker position into alignment over a 1.2-second smoothing window.

### 4.2 Multi-Tier Staleness Detection Engine
The parent application runs an internal 5-second watchdog timer measuring the elapsed time since the last verified coordinate packet was received:

| Elapsed Duration | Visual State Badge | Parent UI Description | Operational Interpretation |
| :--- | :---: | :--- | :--- |
| **0 – 15 seconds** | 🟢 **Green** | *"Live — Tracking active"* | Normal real-time streaming under healthy 4G connectivity. |
| **16 – 60 seconds** | 🟡 **Amber** | *"Connecting — Minor signal delay"* | Network handover or brief packet jitter. |
| **61 – 300 seconds** | ⚪ **Grey** | *"GPS Interrupted — Last seen at [Landmark] 2m ago"* | Vehicle entered an underpass, flyover shadow, or carrier dead zone. |
| **$> 5$ minutes** | 🔴 **Red** | *"Signal Lost — School dispatch notified"* | Flagged on School TOCC dashboard as an active communication exception. |

---

## 5. Speed-Gated Safety Lockout & Zero-Distraction Protection

```mermaid
stateDiagram-v2
    [*] --> Stationary_Unlocked: Speed == 0 km/h
    Stationary_Unlocked --> Motion_Locked: Speed > 5 km/h
    Motion_Locked --> Stationary_Unlocked: Speed == 0 km/h for > 5 seconds
    
    state Stationary_Unlocked {
        [*] --> Full_Interaction: One-Tap Checklist Active
    }
    
    state Motion_Locked {
        [*] --> Blackout_Screen: Touch Screen Disabled
        [*] --> Audio_Only: Hands-Free Voice Prompts
    }
```

* **Physical Safety Gate:** Whenever vehicle speed exceeds **$5\text{ km/h}$**, all touch interactions on the driver app are disabled.
* **Audio Cues:** The driver receives distinct synthesized voice prompts:
  * *"Approaching Stop 4: Botanical Garden Gate in 400 meters."*
  * *"Stop 5 skipped — all students marked absent."*
* The driver is never required or permitted to touch the device while the vehicle is in motion.

---

## 6. AIS-140 Hardware Pluggability Contract (Post-MVP Ready)

To support future integration with certified commercial telematics hardware, the backend ingestion pipeline exposes a normalized REST webhook:

```json
{
  "protocol": "AIS_140",
  "imei": "862910048192810",
  "vehicle_plate": "TS09UA1234",
  "latitude": 17.448291,
  "longitude": 78.375821,
  "speed_kmh": 38.2,
  "heading": 180.0,
  "ignition_status": true,
  "panic_button_active": false,
  "timestamp_utc": "2026-11-03T07:25:10Z"
}
```
This architecture ensures that when certified hardware is adopted in Phase 2, downstream parent maps, TOCC dashboards, and boarding alerts function without modifying a single line of client application code.
