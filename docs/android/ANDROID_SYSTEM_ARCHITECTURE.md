# SchoolRide Android Application — System Architecture Blueprint

**Document ID:** SR-AND-ARCH-002  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Principal Android Architect, Senior React Native Engineer, Application Security Engineer  

---

## 1. System Context & Architectural Boundaries

The SchoolRide Android Application operates as the native edge client of the School Transportation Management and Intelligence Platform (STMIP). It interfaces directly with device hardware sensors, persistent local databases, real-time edge streaming gateways, and the Supabase relational core.

```mermaid
flowchart TB
    subgraph Edge_Hardware["Android Device Boundary (Physical Edge)"]
        Sensors["GPS / GLONASS / FusedLocationProvider"]
        PowerSensors["BatteryManager & Thermal Sensors"]
        WakeLockMgr["Android PowerManager (Partial WakeLock)"]
        LocalFS["Android Internal Storage (Sandbox)"]
    end

    subgraph Client_App["SchoolRide Android Application (Expo SDK 52)"]
        subgraph Native_Layer["Native Platform Layer (C++ / Java / JNI)"]
            FGS["Foreground Service & Notification Engine"]
            TaskMgr["Expo TaskManager Headless Runner"]
            SQLiteDriver["Native SQLite Driver (libsqlite3)"]
            NativeMapEngine["Google Maps Native SDK Engine"]
        end

        subgraph JS_Runtime["JavaScript / Hermes Engine Layer"]
            ZustandStores["Zustand In-Memory Reactive Stores"]
            QueryClient["TanStack React Query Cache"]
            SyncWorker["Offline-to-Cloud Sync Worker"]
            InterpolationEngine["Slerp & Dead-Reckoning Engine"]
            UIComponents["Role-Gated Presentation Screens"]
        end
    end

    subgraph Cloud_Infrastructure["SchoolRide Backend Cloud Tier"]
        SupabaseEdge["Supabase Edge Gateway (Deno Runtime)"]
        RealtimeBroker["Supabase Realtime (Phoenix Channels)"]
        PostgresCore[("PostgreSQL 16 + PostGIS + Kernel RLS")]
        FCMBackend["Firebase Cloud Messaging (FCM) HTTP v1"]
    end

    Sensors --> TaskMgr
    PowerSensors --> SyncWorker
    WakeLockMgr <--> FGS
    TaskMgr --> SQLiteDriver
    SQLiteDriver <--> LocalFS
    SQLiteDriver <--> SyncWorker

    TaskMgr -.->|Headless Bridge| ZustandStores
    SyncWorker -->|HTTPS TLS 1.3 Batch POST| SupabaseEdge
    SupabaseEdge --> PostgresCore
    SupabaseEdge --> RealtimeBroker
    RealtimeBroker -->|WSS / WebSocket| JS_Runtime
    PostgresCore -->|Database Webhooks| FCMBackend
    FCMBackend -->|Push Delivery| FGS
    NativeMapEngine <--> UIComponents
```

---

## 2. Multi-Tier Layered Architecture

The application is engineered into 5 strictly decoupled layers, enforcing unidirectional data flow and isolating platform-specific native capabilities from reusable business logic:

```mermaid
flowchart TD
    subgraph Layer5["1. Presentation & Interaction Tier"]
        ParentScreens["Parent Views: LiveMap, AbsenceModal, Roster"]
        DriverScreens["Driver Views: PreTrip, SpeedLockout, Breakdown"]
        AttendantScreens["Attendant Views: StopChecklist, HandoverPIN"]
        DesignSystem["Design Tokens, Atomic UI, Theme Provider"]
    end

    subgraph Layer4["2. Application State & Domain Logic Tier"]
        useAuthStore["useAuthStore (JWT, Roles, Active Session)"]
        useTripStore["useTripStore (Active Trip, Roster, Exceptions)"]
        useParentStore["useParentStore (Selected Child, Vehicle Telemetry)"]
        TanStackQuery["TanStack React Query (Server Mutation & Cache)"]
    end

    subgraph Layer3["3. Service & Orchestration Tier"]
        LocationOrchestrator["Location Service & Sampling Adapter"]
        BoardingOrchestrator["Student Boarding & Custody Manager"]
        OfflineSyncOrchestrator["FIFO SQLite Queue Manager"]
        NotificationOrchestrator["Push Channel & Deep Link Router"]
    end

    subgraph Layer2["4. Local Persistence & Native Bridge Tier"]
        SQLiteDB["expo-sqlite (Encrypted WAL Mode DB)"]
        SecureStore["expo-secure-store (Android KeyStore JWT Vault)"]
        TaskManagerNative["expo-task-manager (Headless Android Service)"]
        NativeMapsWrapper["react-native-maps (Google Maps Android SDK)"]
    end

    subgraph Layer1["5. Remote Transport & Edge Ingestion Tier"]
        SupabaseClient["@supabase/supabase-js (PostgREST Client)"]
        TelemetryHTTPClient["Axios Telemetry Engine (Custom Retry & Circuit Breaker)"]
        RealtimeSocket["Phoenix Realtime Socket (trip:{id})"]
    end

    Layer5 --> Layer4
    Layer4 --> Layer3
    Layer3 --> Layer2
    Layer3 --> Layer1
```

---

## 3. Technology Stack & Evaluation Matrix

| Category | Recommended Technology | Evaluated Alternatives | Rationale & Android-Specific Technical Justification |
| :--- | :--- | :--- | :--- |
| **Framework & Runtime** | **React Native 0.76.6 + Expo SDK 52** (Hermes JS Engine) | Flutter, Pure Native Android (Kotlin), Expo Go | Enables **100% code sharing** of `@schoolride/types` and `@schoolride/validators` across web and mobile. Custom config plugins enable native foreground services without leaving the managed workflow. |
| **Navigation** | **React Navigation 7 / Native Stack** | Expo Router (File-based), React Native Navigation (Wix) | File-based routing creates unnecessary overhead for dynamic runtime role transitions (`DRIVER` to `PARENT`). Native Stack provides hardware-accelerated Android fragment transitions and zero-memory overhead. |
| **Native Maps** | **`react-native-maps` with Google Maps SDK for Android** | MapLibre Native, Mapbox SDK, Webview Leaflet | **Zero API Cost:** Google provides **unlimited native mobile map loads** under Google Play Services terms. Hardware-accelerated marker rendering; built-in vector tile caching. |
| **Location Engine** | **`expo-location` + `expo-task-manager`** | Custom Android Service Module, `react-native-background-geolocation` (TransistorSoft) | Official Expo ecosystem support with full Android 14+ `FOREGROUND_SERVICE_LOCATION` compliance, partial wake lock management, and persistent notification channel bindings. |
| **Local Persistence** | **`expo-sqlite` (next) in WAL mode** | WatermelonDB, Realm, MMKV, AsyncStorage | SQLite provides robust ACID guarantees required for legal attendance audit records. WAL (Write-Ahead Logging) enables concurrent non-blocking reads and writes between the GPS background thread and the UI thread. |
| **Secure Storage** | **`expo-secure-store`** | React Native Keychain, MMKV Encrypted | Direct integration with **Android KeyStore** (AES-256 GCM encryption hardware-backed by TEE/StrongBox). Stores JWT shift tokens and biometric keys. |
| **State Management** | **Zustand 5.0** | Redux Toolkit, MobX, Recoil | Tiny bundle footprint ($<1.2\text{ KB}$), zero boilerplate, unopinionated selector-based re-rendering, and seamless updates from headless background tasks without React Context tree dependencies. |
| **Server State & Cache**| **TanStack React Query 5** | SWR, Apollo Client, Custom Fetchers | Built-in offline mutation staging, automatic window refetching, query invalidation on Realtime WebSocket triggers, and fine-grained stale-time controls. |
| **Push Notifications** | **`expo-notifications` via Firebase Cloud Messaging (FCM)** | OneSignal, Pusher Beams | Direct FCM v1 HTTP integration. Full support for Android Notification Channels, priority overrides (`PRIORITY_MAX` for breakdowns), and background data message handling. |

---

## 4. Hardware Integration & Android Lifecycle Strategy

### 4.1 Android 14+ Foreground Service Architecture
Under Android 14 (API 34) and Android 15, background location access is subject to severe platform restrictions. The driver tracking module is configured with:
1. **Manifest Service Declaration:**
   ```xml
   <service
       android:name="expo.modules.location.services.LocationTaskService"
       android:foregroundServiceType="location"
       android:exported="false" />
   ```
2. **Sticky Ongoing Notification:**
   A non-dismissible notification anchored to notification channel `schoolride_driver_tracking` with priority `IMPORTANCE_HIGH`.
3. **PowerManager Partial WakeLock:**
   Acquired immediately upon `trips.start` and held until `trips.end`. Guarantees CPU clock execution even when the driver turns off the phone display to conserve battery.
4. **OEM Battery Optimization Whitelisting:**
   During first driver check-in, the application detects device manufacturer (`Xiaomi`, `Vivo`, `Oppo`, `Samsung`) and triggers an explicit system intent:
   ```kotlin
   Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
       data = Uri.parse("package:$packageName")
   }
   ```

```mermaid
stateDiagram-v2
    [*] --> Idle: Application Launched
    Idle --> PreTripValid: Driver Auth & PIN Verified
    PreTripValid --> ActiveTracking: Tap "START TRIP"
    
    state ActiveTracking {
        [*] --> FGS_Acquire: Start Foreground Service
        FGS_Acquire --> WakeLock_Hold: Acquire PowerManager.PARTIAL_WAKE_LOCK
        WakeLock_Hold --> FusedLocation_Poll: Listen FusedLocationProvider (3s interval)
        FusedLocation_Poll --> ScreenLock_Survival: Screen Display Off / Locked
        ScreenLock_Survival --> FusedLocation_Poll: Uninterrupted GPS Sampling
    }

    ActiveTracking --> CloseoutGuard: Bus Arrives at School Gate
    CloseoutGuard --> Terminated: Tap "END TRIP" (Roster 100% Reconciled)
    
    state Terminated {
        [*] --> Release_WakeLock: Release PowerManager WakeLock
        Release_WakeLock --> FGS_Stop: StopForeground(STOP_FOREGROUND_REMOVE)
        FGS_Stop --> Idle_Reset: Reset GPS Status to Inactive
    }
```

---

## 5. Threading Model & Concurrency

The application architecture isolates high-frequency operations onto native and worker threads to guarantee that the React Native JavaScript thread maintains **60 FPS touch responsiveness**:

```mermaid
flowchart LR
    subgraph Native_Thread["1. Android Native Threads (Java / C++)"]
        GPS_Worker["FusedLocation Hardware Listener"]
        SQLite_Worker["Native SQLite WAL Worker"]
        FCM_Receiver["Native FCM BroadcastReceiver"]
    end

    subgraph Background_JS["2. Headless JS Background Task (TaskManager)"]
        DeadReckon_Task["Speed & Accuracy Filter Engine"]
        Queue_Append["Append Point to SQLite Queue"]
    end

    subgraph Main_JS["3. Main JS Thread (Hermes Engine)"]
        UI_Render["React Component Tree & Animation"]
        Zustand_Sub["Store State Changes"]
        Realtime_WS["Realtime WebSocket Parser"]
    end

    GPS_Worker -->|JNI Event| DeadReckon_Task
    DeadReckon_Task --> SQLite_Worker
    FCM_Receiver -->|Intent| Main_JS
    Realtime_WS --> Zustand_Sub
    Zustand_Sub --> UI_Render
    SQLite_Worker -.->|Non-blocking Query| Main_JS
```

---

## 6. Realtime Communication Protocol (Supabase Realtime)

Live tracking relies on **Phoenix Channel WebSocket connections** established directly between the parent/dispatcher clients and Supabase Realtime:
* **Topic Convention:** `trip:{trip_id}`
* **Event Type:** `broadcast` (Payload: `telemetry_fix`)
* **Transport:** In-Memory WebSocket distribution (bypasses database WAL to eliminate disk I/O bottlenecks).
* **Payload Structure:**
  ```json
  {
    "event": "telemetry_fix",
    "topic": "trip:c1f7a08b-4a58-4c91-9c12-32a76f62e841",
    "payload": {
      "lat": 17.448291,
      "lng": 78.375821,
      "speed": 34.2,
      "heading": 182.5,
      "accuracy": 4.2,
      "ts": "2026-11-22T22:45:10.120Z"
    }
  }
  ```
* **Fallback on Disconnect:** If WebSocket drops for $>15$ seconds, parent client switches to HTTP polling against `trip_live_location` (10s interval) until WebSocket connection recovers.

---

## 7. Architectural Status & Risk Classification

| Architectural Element | Status Classification | Evidence in Codebase / System | Action Required in Plan |
| :--- | :--- | :--- | :--- |
| **Monorepo Structure** | **Verified Existing** | `package.json`, `turbo.json`, `apps/mobile`, `packages/types` | Reuse existing monorepo build and linting pipelines. |
| **Database & RLS Core** | **Verified Existing** | `supabase/migrations/` (Tables, Constraints, Triggers, RLS) | Map mobile queries directly to existing schemas. |
| **Driver & Attendant UI Stubs** | **Verified Existing** | `apps/mobile/src/screens/` (Basic screens with mock state) | Replace mock services with native modules. |
| **Parent UI Screens** | **Missing Implementation** | Absent from `apps/mobile/src/screens/parent` | Architect and build full parent tracking & absence stack. |
| **Native Background GPS Engine** | **Missing Implementation** | `location.service.ts` uses simulated `setInterval` | Implement real `expo-location` + `expo-task-manager` foreground runner. |
| **Local SQLite Buffer** | **Missing Implementation** | `offline-queue.service.ts` uses in-memory array | Implement persistent `expo-sqlite` WAL table and sync engine. |
| **Google Maps Native Integration**| **Missing Implementation** | `react-native-maps` not configured in `app.json` | Configure native Google Maps API keys and config plugins. |
| **Supabase Live Client** | **Missing Implementation** | `@supabase/supabase-js` missing from `apps/mobile/package.json` | Install and configure authenticated client with SecureStore. |
| **50-Bus Realtime Load Limit** | **Unverified Assumption** | ADR-001 in `RISKS_AND_TECHNICAL_DECISIONS.md` | Execute k6 load test prior to field pilot release. |
| **Thermal Windshield Survival** | **Unverified Assumption** | Indian summer sun temperature strain ($>44^\circ\text{C}$) | Test thermal throttling logic on real physical hardware. |
