# SchoolRide Android Application — GPS & Background Tracking Engine

**Document ID:** SR-AND-GPS-006  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Principal Mobile Architect, Realtime Systems Engineer, Senior Android Engineer  

---

## 1. End-to-End GPS Telemetry Lifecycle

Continuous vehicle location streaming is the lifeblood of SchoolRide. It connects the physical bus with the School TOCC dispatchers, parent tracking maps, and automated boarding geofences.

```mermaid
flowchart TD
    subgraph Driver_Device["Android Driver Device (Physical Hardware)"]
        TripStart["Driver Taps 'START TRIP'"] --> StartFGS["Start Foreground Service (FOREGROUND_SERVICE_LOCATION)"]
        StartFGS --> StickyNotification["Display Persistent High-Priority Notification"]
        StickyNotification --> AcquireWakeLock["Acquire PowerManager.PARTIAL_WAKE_LOCK"]
        AcquireWakeLock --> HardwareSensors["FusedLocationProvider (GPS + GLONASS + Cell Triangulation)"]
        
        HardwareSensors --> FilterEngine["Filter Engine: Anti-Spoofing & Adaptive Sampling"]
        
        FilterEngine --> ThermalCheck{"Battery Temp > 44°C?"}
        ThermalCheck -->|Yes| ThrottleInterval["Step Down Sampling to 10s"]
        ThermalCheck -->|No| NormalSampling["Execute Adaptive Sampling"]

        ThrottleInterval --> NetworkCheck{"Network Available?"}
        NormalSampling --> NetworkCheck

        NetworkCheck -->|Yes| BatchUpload["POST /api/v1/telemetry (Batch of 10 fixes)"]
        NetworkCheck -->|No| AppendSQLite["Append to Local SQLite FIFO Buffer"]
        AppendSQLite -.->|On Network Reconnect| BatchUpload
    end

    subgraph Edge_Gateway["Supabase Telemetry Ingress Gateway"]
        BatchUpload --> ValidatePayload["Validate JWT, Speed (<110 km/h) & Heading"]
        ValidatePayload --> ForkStream{"Valid Packet?"}
        
        ForkStream -->|Yes| HotCacheUpsert["UPSERT trip_live_location (Single Row Hot Cache)"]
        ForkStream -->|Yes| RealtimePubSub["Broadcast to Realtime Channel trip:{id}"]
        ForkStream -->|Downsampled| LocationLogs["INSERT trip_location_logs (Every 30s)"]
    end

    subgraph Subscribers["Realtime Egress Clients"]
        RealtimePubSub --> ParentMap["Parent Live Map (60 FPS Interpolation)"]
        RealtimePubSub --> AdminTOCC["Admin TOCC Dashboard (MapLibre GL)"]
    end
```

---

## 2. Android 14+ Foreground Service Architecture

Under Android 14 (API Level 34) and Android 15, background location access is heavily restricted. Any application tracking location without an active foreground service and user-visible notification is terminated by the OS within minutes.

### 2.1 Manifest Configuration (`AndroidManifest.xml`)
```xml
<!-- Mandatory Location & Hardware Permissions -->
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />

<application>
    <!-- Foreground Service Declaration with explicit location type -->
    <service
        android:name="expo.modules.location.services.LocationTaskService"
        android:foregroundServiceType="location"
        android:exported="false" />
</application>
```

### 2.2 Persistent Sticky Notification
When active tracking starts, the service displays a non-dismissible, ongoing notification anchored to an Android Notification Channel:
* **Channel ID:** `schoolride_tracking_channel`
* **Channel Name:** `Bus Tracking Service`
* **Importance:** `NotificationManager.IMPORTANCE_HIGH`
* **Title:** `🚌 SchoolRide Active: Route 4A`
* **Body:** `Transmitting live vehicle coordinates to School Operations Control Centre.`
* **Flags:** `Notification.FLAG_ONGOING_EVENT | Notification.FLAG_NO_CLEAR`

### 2.3 CPU Partial WakeLock Management
When the driver turns off the phone screen or locks the device, the Android OS transitions the application processor into deep sleep (Doze mode). To prevent telemetry interruptions, SchoolRide acquires a `PowerManager.PARTIAL_WAKE_LOCK`:
```kotlin
val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
val wakeLock = powerManager.newWakeLock(
    PowerManager.PARTIAL_WAKE_LOCK,
    "SchoolRide::DriverTripWakeLock"
)
// Held during active trip; released immediately upon trip completion
wakeLock.acquire(4 * 60 * 60 * 1000L) // 4-hour safety timeout
```

---

## 3. Adaptive Speed-Based Sampling Engine

Continuous 1-second GPS polling drains a 4,000 mAh battery within 2.5 hours and causes severe device overheating. SchoolRide implements an **Adaptive Sampling Algorithm** that adjusts sensor frequency based on vehicle kinematics:

$$\text{Telemetry Mode} = \begin{cases} 
\mathbf{Cruising} & (\text{Speed} \ge 15\text{ km/h}) \longrightarrow \text{Sample every } 3\text{ seconds or } 15\text{ meters} \\
\mathbf{Congested} & (3\text{ km/h} \le \text{Speed} < 15\text{ km/h}) \longrightarrow \text{Sample every } 6\text{ seconds or } 10\text{ meters} \\
\mathbf{Stationary} & (\text{Speed} < 3\text{ km/h for } > 45\text{ seconds}) \longrightarrow \text{Sample every } 30\text{ seconds (Heartbeat)}
\end{cases}$$

### Kinematic State Machine

```mermaid
stateDiagram-v2
    [*] --> Stationary: Trip Started (At Depot / Stop)
    
    Stationary --> Congested: Speed >= 3 km/h
    Congested --> Cruising: Speed >= 15 km/h
    Cruising --> Congested: Speed < 15 km/h
    Congested --> Stationary: Speed < 3 km/h for > 45 continuous seconds
    
    state Cruising {
        [*] --> HighRateSampling: Poll Interval = 3s / Distance = 15m
    }
    
    state Congested {
        [*] --> MediumRateSampling: Poll Interval = 6s / Distance = 10m
    }
    
    state Stationary {
        [*] --> HeartbeatSampling: Poll Interval = 30s (Battery Conservation)
    }
```

---

## 4. Thermal Watchdog & Hardware Protection

In India, dashboard-mounted smartphones behind vehicle windshields endure ambient summer temperatures between $38^\circ\text{C}$ and $46^\circ\text{C}$. Combined with continuous charging and GPS radio operation, battery temperature can exceed hazardous limits ($>50^\circ\text{C}$), triggering thermal throttling or permanent battery damage.

The application registers a continuous broadcast listener for `Intent.ACTION_BATTERY_CHANGED`:
1. **Normal Operational Range ($\le 43^\circ\text{C}$):** Full adaptive sampling active.
2. **Thermal Warning Stage ($44^\circ\text{C} - 47^\circ\text{C}$):**
   * Polling rate stepped down to **$10\text{ seconds}$**.
   * Batch size increased to 15 points to reduce cellular radio transmission cycles.
3. **Critical Thermal Alert ($\ge 48^\circ\text{C}$):**
   * Emits an audible synthesized vernacular alert: *"Device overheating. Move phone away from direct sunlight."*
   * Displays high-visibility prompt advising driver to clip phone to the AC vent.
   * Polling stepped down to **$20\text{ seconds}$** until temperature drops below $42^\circ\text{C}$.

---

## 5. OEM Battery Killer Survival Guide (Indian Smartphone Market)

Over 80% of driver smartphones run proprietary Android forks with non-standard battery killers. SchoolRide embeds manufacturer-specific detection and whitelist guidance:

```mermaid
flowchart TD
    DetectOEM["Detect Build.MANUFACTURER"] --> SwitchOEM{Manufacturer?}
    
    SwitchOEM -->|Xiaomi / Poco| MIUI["Xiaomi MIUI / HyperOS"]
    SwitchOEM -->|Vivo / iQOO| Funtouch["Vivo Funtouch OS"]
    SwitchOEM -->|Oppo / Realme| ColorOS["Oppo / Realme ColorOS"]
    SwitchOEM -->|Samsung| OneUI["Samsung One UI"]

    MIUI --> IntentMIUI["1. Battery Saver -> No Restrictions<br>2. Enable Autostart Permission"]
    Funtouch --> IntentVivo["1. High Background Power Consumption -> Allow<br>2. Autostart Management -> Enable"]
    ColorOS --> IntentOppo["1. App Battery Management -> Allow Background Activity<br>2. Allow Auto-launch"]
    OneUI --> IntentSamsung["1. Device Care -> Battery -> Never Sleeping Apps<br>2. Background Usage Limits -> Add SchoolRide"]
```

During driver onboarding, the application verifies `PowerManager.isIgnoringBatteryOptimizations()`. If false, the app displays a step-by-step visual guide tailored to the specific device model before permitting trip start.

---

## 6. Anti-Spoofing, Mock Location Detection & Data Validation

To prevent fraudulent telemetry transmission (e.g., driver faking GPS coordinates to bypass pre-trip checks or conceal unauthorized detours), the client and edge gateway enforce 4 layers of validation:

| Defense Layer | Location of Check | Validation Rule | Action on Failure |
| :--- | :--- | :--- | :--- |
| **Mock Provider Check** | Client App (Native Android) | Inspect `Location.isFromMockProvider()` (Android 11) or `Location.isMock()` (Android 12+). | Instantly halts tracking; logs security incident; alerts School TOCC. |
| **Max Speed Gate** | Edge Gateway (`/api/v1/telemetry`) | Reject any packet where `speed_kmh > 110.0` (unrealistic for commercial school buses). | Discards fix; returns `HTTP 422 Unprocessable Entity`. |
| **Acceleration Sanity Check** | Edge Gateway (`/api/v1/telemetry`) | Calculate velocity delta between successive fixes. Reject if implied acceleration exceeds $8.0\text{ m/s}^2$ ($>0.82\text{G}$). | Identifies impossible GPS teleportation jumps; rejects anomalous fix. |
| **Monotonic Timestamp Check**| Edge Gateway (`/api/v1/telemetry`) | Verify that `device_recorded_at` is within $\pm 5\text{ minutes}$ of current UTC server time. | Rejects replayed or time-manipulated telemetry packets. |

---

## 7. Telemetry Transmission API Contract (`POST /api/v1/telemetry`)

Batched fixes are transmitted over HTTPS TLS 1.3:

```json
{
  "trip_id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
  "device_id": "dfp_a8910bc72ef891",
  "battery_pct": 78,
  "is_charging": true,
  "battery_temp_c": 38.2,
  "points": [
    {
      "idempotency_key": "e5b12854-8c82-4f3b-8215-9a8b1c2d3e4f",
      "latitude": 17.4482910,
      "longitude": 78.3758210,
      "speed_kmh": 32.4,
      "heading": 184.2,
      "accuracy_m": 4.8,
      "device_recorded_at": "2026-11-22T22:45:10.120Z"
    }
  ]
}
```

### Side Effects at Edge Gateway:
1. **Hot Cache Upsert:** The latest fix overwrites `trip_live_location` in PostgreSQL.
2. **Realtime WebSocket Broadcast:** Dispatched immediately to topic `trip:{trip_id}` in Supabase Realtime (Phoenix PubSub) for parent map consumption.
3. **Downsampled Historical Breadcrumb:** Every 10th point (or distance delta $>50\text{m}$) is appended to the partitioned table `trip_location_logs`.
