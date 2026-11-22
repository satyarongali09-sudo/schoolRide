# SchoolRide Android Application — Offline Sync & Local Persistence Architecture

**Document ID:** SR-AND-DATA-007  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Senior Backend Engineer, Principal Mobile Architect, Database Specialist  

---

## 1. The Offline-First Imperative in Indian School Transit

School buses routinely travel through cellular dead zones: rural corridors, tree canopies, underpasses, and elevated flyover shadows. Additionally, carrier SIM cards on shared fleet hardware may temporarily run out of data balance or encounter network congestion.

**Core Architectural Rule:**  
> **A network disconnection must NEVER prevent an attendant from checking in a student, a driver from tracking vehicle kinematics, or a parent from viewing their child's pre-downloaded route details.**

Every mission-critical operational state modification must be **committed to local ACID storage FIRST**, and asynchronously replicated to the cloud over an idempotent synchronization pipeline.

```mermaid
flowchart TD
    subgraph Action_Triggers["Operational Mutation Triggers"]
        GPS_Fix["1. GPS Telemetry Coordinate"]
        Board_Tap["2. Curbside Boarding / Drop-off Tap"]
        Handover_PIN["3. Custody Handover PIN Verification"]
        Incident_SOS["4. Mechanical Breakdown / SOS Incident"]
    end

    subgraph Local_Storage_Core["Local Persistence Engine (expo-sqlite WAL Mode)"]
        AppendQueue["Write to Local SQLite FIFO Buffer (Transaction Locked)"]
        LocalUpdate["Optimistic Local UI State Mutation (<50ms)"]
        QueueTables[("SQLite Tables:<br>• offline_telemetry_queue<br>• offline_attendance_queue<br>• cached_student_roster")]
    end

    subgraph Sync_Engine_Worker["Background Synchronization Engine"]
        NetListener["NetInfo Network Reachability Monitor"]
        BatchWorker["Chronological FIFO Dequeue Worker"]
        RetryManager["Exponential Backoff & Jitter Controller"]
    end

    subgraph Cloud_Ingestion["SchoolRide Cloud Gateway"]
        SupabaseEdge["Supabase Telemetry Edge & PostgREST API"]
        PostgresCore[("PostgreSQL 16 Engine<br>(ON CONFLICT DO NOTHING)")]
    end

    GPS_Fix --> AppendQueue
    Board_Tap --> AppendQueue
    Handover_PIN --> AppendQueue
    Incident_SOS --> AppendQueue

    AppendQueue --> LocalUpdate
    AppendQueue --> QueueTables

    QueueTables <--> BatchWorker
    NetListener -->|Network Status: CONNECTED| BatchWorker
    BatchWorker -->|HTTPS TLS 1.3 Batch POST| SupabaseEdge
    SupabaseEdge --> PostgresCore
    SupabaseEdge -->>|HTTP 200 OK + Synced IDs| BatchWorker
    BatchWorker -->|DELETE FROM local_queue WHERE id IN (synced_ids)| QueueTables
    BatchWorker -.->|On HTTP Error| RetryManager
    RetryManager -.->|Backoff Retry| BatchWorker
```

---

## 2. Local SQLite Database Schema Design

Local storage uses **`expo-sqlite` configured with Write-Ahead Logging (WAL mode)**. WAL mode allows concurrent read queries from the React Native UI thread without blocking synchronous writes from the background GPS task.

### 2.1 Initialization Script & PRAGMA Flags
```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA temp_store = MEMORY;
PRAGMA foreign_keys = ON;
```

### 2.2 Table Definitions

```sql
-- 1. High-Frequency Telemetry Queue (FIFO Buffer)
CREATE TABLE IF NOT EXISTS offline_telemetry_queue (
    id TEXT PRIMARY KEY,                       -- UUIDv4 client-generated idempotency key
    trip_id TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    speed_kmh REAL NOT NULL,
    heading REAL NOT NULL,
    accuracy_m REAL NOT NULL,
    battery_pct INTEGER NOT NULL,
    device_recorded_at TEXT NOT NULL,         -- Monotonic ISO-8601 UTC timestamp
    retry_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_telemetry_queue_fifo ON offline_telemetry_queue (device_recorded_at ASC);

-- 2. Transactional Attendance & Custody Queue
CREATE TABLE IF NOT EXISTS offline_attendance_queue (
    id TEXT PRIMARY KEY,                       -- UUIDv4 client-generated idempotency key
    trip_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    route_stop_id TEXT NOT NULL,
    action_type TEXT NOT NULL,                -- 'BOARDED', 'DROPPED', 'NO_SHOW', 'HANDOVER'
    handover_pin TEXT,                         -- Verified 4-digit PIN (if applicable)
    attendant_profile_id TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    device_recorded_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'PENDING',        -- 'PENDING', 'SYNCING', 'FAILED'
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_attendance_queue_status ON offline_attendance_queue (sync_status, device_recorded_at ASC);

-- 3. Cached Roster Master (Read Replica for Curbside Operations)
CREATE TABLE IF NOT EXISTS cached_student_roster (
    student_id TEXT PRIMARY KEY,
    admission_number TEXT NOT NULL,
    full_name TEXT NOT NULL,
    grade TEXT NOT NULL,
    section TEXT NOT NULL,
    stop_id TEXT NOT NULL,
    stop_name TEXT NOT NULL,
    stop_sequence INTEGER NOT NULL,
    photo_url TEXT,
    current_status TEXT DEFAULT 'PENDING',    -- 'PENDING', 'BOARDED', 'DROPPED', 'ABSENT'
    handover_pin_hash TEXT,                    -- SHA-256 hash for offline custody verification
    primary_guardian_name TEXT,
    primary_guardian_phone TEXT,
    cached_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_roster_stop_seq ON cached_student_roster (stop_sequence ASC);
```

---

## 3. Synchronization Pipeline & Dequeue Protocol

### 3.1 FIFO Batch Synchronization Workflow
1. **Network Detection:** The `NetInfo` module listens for connectivity changes. When `isConnected === true` and `isInternetReachable === true`, the sync engine wakes up.
2. **Attendance Event Priority:** Attendance and incident records are synchronized **before** telemetry breadcrumbs because legal custody events take precedence over vehicle coordinate logs.
3. **Chunking & Batching:**
   * Attendance events are processed in batches of **$10\text{ records}$**.
   * Telemetry coordinates are processed in batches of **$15\text{ points}$**.
4. **Idempotent Insertion on Server:** Every payload carries the client's `idempotency_key` (UUIDv4). The PostgreSQL backend executes:
   ```sql
   INSERT INTO trip_students (id, trip_id, student_id, status, marked_at)
   VALUES ($1, $2, $3, $4, $5)
   ON CONFLICT (id) DO NOTHING;
   ```
5. **Local Deletion on Acknowledgement:** Only upon receiving an explicit `HTTP 200 OK` containing the array of processed IDs does the client execute:
   ```sql
   DELETE FROM offline_telemetry_queue WHERE id IN ('id1', 'id2', ...);
   ```

```mermaid
sequenceDiagram
    autonumber
    participant App as Android Sync Worker
    participant DB as Local SQLite DB
    participant Net as NetInfo Monitor
    participant Edge as Supabase Ingress Gateway
    participant PG as PostgreSQL Core

    Net-->>App: Event: Connectivity Recovered (4G Online)
    App->>DB: SELECT * FROM offline_attendance_queue ORDER BY device_recorded_at ASC LIMIT 10
    DB-->>App: Return 10 pending attendance events
    
    App->>Edge: POST /api/v1/attendance/batch-sync { events: [...] }
    Edge->>PG: Batch Upsert with ON CONFLICT DO NOTHING
    PG-->>Edge: 10 Records Committed
    Edge-->>App: HTTP 200 OK { processed_ids: [1, 2, ... 10] }
    
    App->>DB: DELETE FROM offline_attendance_queue WHERE id IN (processed_ids)
    App->>App: Update SyncStatus UI Indicator (All Synced)
```

---

## 4. Idempotency & Conflict Resolution Matrix

| Scenario / Conflict | Conflict Cause | Resolution Policy | Data Integrity Defense |
| :--- | :--- | :--- | :--- |
| **Duplicate Boarding Taps** | Attendant double-taps "BOARD" rapidly during curbside rush. | Client-side debouncing (500ms) + SQLite unique constraint on `(trip_id, student_id, action_type)`. | Exactly one boarding record is recorded; subsequent taps are ignored. |
| **Out-of-Order Burst Delivery** | Network drop causes 45 minutes of telemetry to arrive in one burst after newer pings. | Monotonic timestamp sorting (`ORDER BY device_recorded_at ASC`). | Edge gateway updates Hot Cache `trip_live_location` ONLY if `packet.device_recorded_at > current.device_timestamp`. |
| **Parent Absence vs. Curbside Boarding** | Parent marked absence online, but student unexpectedly arrives at stop and boards bus. | **Physical Boarding Overrides Absence.** If attendant taps "BOARD", status updates from `EXCUSED_ABSENCE` to `BOARDED`. | Physical presence at the vehicle takes precedence. Immediate push alert sent to parent: *"Aarav has boarded Bus 04 at Stop 3"*. |
| **App Killed by Android OS** | Low-memory killer terminates process while queue has 50 un-synced points. | SQLite WAL mode flushes transactions immediately to disk before OS kill. | On next app launch, SQLite automatically recovers from WAL journal without data corruption. |

---

## 5. UI Status Indicators for Data States

To eliminate operational ambiguity, every recorded event reflects its exact lifecycle state in the UI:

| Data Lifecycle State | Visual Indicator | Attendant UI Description | Parent UI Description |
| :--- | :---: | :--- | :--- |
| **Saved Locally** | ⚪ Grey Checkmark | *"Saved on device — offline"* | N/A (Not yet received by server) |
| **Waiting to Sync** | 🟡 Amber Clock | *"Sync queued (waiting for network)"* | N/A |
| **Successfully Synced** | 🟢 Double Checkmark | *"Confirmed & synced with school"* | *"Boarded at Stop 3 (Verified)"* |
| **Sync Failed / Error** | 🔴 Red Warning Icon | *"Sync error — tap to retry"* | N/A |

### Global Network Banner
If internet connectivity is interrupted, a persistent high-contrast banner mounts below the app header:
```text
⚠️ Operating Offline — 8 attendance records buffered locally. Will auto-sync on reconnect.
```
