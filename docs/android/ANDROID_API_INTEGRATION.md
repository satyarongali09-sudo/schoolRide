# SchoolRide Android Application — API Integration & Backend Contracts

**Document ID:** SR-AND-API-008  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Senior Backend Lead, Principal API Architect, Mobile Systems Engineer  

---

## 1. Global API Standards & Integration Topology

All mobile communication with the SchoolRide cloud infrastructure adheres to strict enterprise REST and Realtime standards:
* **Base URL:** `https://api.schoolride.in/v1`
* **Transport:** HTTPS / TLS 1.3 mandatory.
* **Authentication:** Bearer JWT token issued via Supabase Auth: `Authorization: Bearer <JWT>`.
* **Tenant Scoping:** Caller context extracted dynamically from JWT custom claims (`org_id`, `school_id`, `active_role`).
* **Idempotency:** Mutating endpoints (`POST`, `PUT`, `DELETE`) require an `Idempotency-Key: <UUIDv4>` header.

```mermaid
flowchart LR
    subgraph Mobile_Client["Android Client Modules"]
        AuthServ["Auth Service"]
        TelemServ["Telemetry Service"]
        AttServ["Attendance Service"]
        ParentServ["Parent Service"]
    end

    subgraph Supabase_Ingress["Supabase Cloud Infrastructure"]
        AuthGateway["Supabase Auth (/auth/v1)"]
        EdgeTelemetry["Edge Function: /telemetry"]
        PostgREST["PostgREST API Engine (/rest/v1)"]
        RealtimePubSub["Supabase Realtime (Phoenix Channels)"]
        StorageEngine["Supabase Storage (S3 S3-Compatible)"]
    end

    AuthServ -->|OTP / PIN| AuthGateway
    TelemServ -->|Batch Telemetry| EdgeTelemetry
    AttServ -->|Boarding Mutations| PostgREST
    ParentServ -->|Absence / Handover| PostgREST
    EdgeTelemetry --> RealtimePubSub
    ParentServ <-->|WSS Live Marker| RealtimePubSub
```

---

## 2. Comprehensive Endpoint Inventory for Android

---

### 2.1 Authentication & Shift Session Endpoints

#### 1. Request Phone OTP
* **Method & Path:** `POST /auth/otp/request`
* **Role:** Public (Unauthenticated)
* **Request Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "phone_number": "+919876543210"
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "session_id": "sess_otp_99a8b7c6",
    "retry_after_seconds": 60
  }
  ```
* **Error Responses:**
  * `400 Bad Request`: `{ "error": { "code": "INVALID_PHONE_FORMAT", "message": "Phone number must adhere to Indian E.164 (+91...)" } }`
  * `429 Too Many Requests`: `{ "error": { "code": "RATE_LIMIT_EXCEEDED", "retry_after": 300 } }`

#### 2. Verify Phone OTP
* **Method & Path:** `POST /auth/otp/verify`
* **Role:** Public
* **Request Body:**
  ```json
  {
    "phone_number": "+919876543210",
    "otp_code": "482910",
    "device_fingerprint": "dfp_a8910bc72ef891"
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "access_token": "eyJhbGciOi...",
    "refresh_token": "rf_991823...",
    "expires_in": 3600,
    "user": {
      "id": "usr_991a-882b",
      "full_name": "Ramesh Kumar",
      "roles": ["DRIVER", "PARENT"],
      "primary_role": "DRIVER"
    }
  }
  ```

#### 3. Driver Shift PIN Check-In (Shared Vehicle Mode)
* **Method & Path:** `POST /auth/driver/shift-login`
* **Role:** `DRIVER` (Pre-registered)
* **Request Body:**
  ```json
  {
    "phone_number": "+919876543210",
    "pin": "4821",
    "vehicle_plate_number": "TS09UA1234",
    "device_fingerprint": "dfp_a8910bc72ef891"
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "shift_session_token": "shf_jwt_...",
    "driver_id": "drv_8812-a1",
    "assigned_trip": {
      "id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
      "route_name": "Route 4A - Kondapur Morning",
      "session": "MORNING",
      "scheduled_start": "2026-11-23T06:45:00Z"
    }
  }
  ```
* **Error Responses:**
  * `401 Unauthorized`: `{ "error": { "code": "INVALID_PIN", "attempts_remaining": 3 } }`
  * `403 Forbidden`: `{ "error": { "code": "DRIVER_LOCKED", "message": "Account locked due to 5 consecutive PIN failures." } }`

---

### 2.2 Telemetry Ingestion Endpoint

#### 4. Batch Telemetry Transmission
* **Method & Path:** `POST /api/v1/telemetry`
* **Role:** `DRIVER` (Active trip authorization required)
* **Headers:** `Authorization: Bearer <shift_jwt>`, `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "trip_id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
    "device_id": "dfp_a8910bc72ef891",
    "battery_pct": 84,
    "is_charging": false,
    "battery_temp_c": 36.5,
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
* **Success Response (`202 Accepted`):**
  ```json
  {
    "status": "ACCEPTED",
    "processed_count": 1,
    "server_timestamp": "2026-11-22T22:45:10.340Z"
  }
  ```
* **Error Responses:**
  * `422 Unprocessable Entity`: `{ "error": { "code": "SPEED_LIMIT_EXCEEDED", "message": "Fix rejected: speed 138 km/h exceeds 110 km/h ceiling" } }`

---

### 2.3 Trip Lifecycle & Inspection Endpoints

#### 5. Submit Pre-Trip Safety Inspection
* **Method & Path:** `POST /trips/{trip_id}/pre-trip-inspection`
* **Role:** `DRIVER`
* **Request Body:**
  ```json
  {
    "odometer_reading_km": 42180.5,
    "checklist": {
      "brakes_and_tyres_verified": true,
      "emergency_exit_unlocked": true,
      "first_aid_kit_stocked": true,
      "fire_extinguisher_verified": true
    }
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "inspection_id": "insp_9912",
    "authorized_to_start": true
  }
  ```

#### 6. Start Active Trip
* **Method & Path:** `POST /trips/{trip_id}/start`
* **Role:** `DRIVER`
* **Success Response (`200 OK`):**
  ```json
  {
    "status": "IN_PROGRESS",
    "actual_start": "2026-11-23T06:48:12Z",
    "websocket_channel": "trip:c1f7a08b-4a58-4c91-9c12-32a76f62e841"
  }
  ```

#### 7. Complete Trip & Reconcile
* **Method & Path:** `POST /trips/{trip_id}/complete`
* **Role:** `DRIVER`
* **Request Body:**
  ```json
  {
    "closing_odometer_km": 42198.9
  }
  ```
* **Error Response if Roster Unresolved:**
  * `409 Conflict`: `{ "error": { "code": "UNRESOLVED_STUDENTS", "pending_count": 2, "message": "All students must be marked BOARDED or ABSENT before completing trip." } }`

---

### 2.4 Attendance, Boarding & Handover Endpoints

#### 8. Batch Synchronize Attendance Events (Offline Flush)
* **Method & Path:** `POST /api/v1/attendance/batch-sync`
* **Role:** `ATTENDANT`, `DRIVER`
* **Headers:** `Idempotency-Key: <UUID>`
* **Request Body:**
  ```json
  {
    "trip_id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
    "events": [
      {
        "id": "e5b12854-8c82-4f3b-8215-9a8b1c2d3e4f",
        "student_id": "stu_8829-1a",
        "route_stop_id": "stp_9912-aa",
        "action": "BOARDED",
        "handover_pin": null,
        "latitude": 17.468215,
        "longitude": 78.354122,
        "device_recorded_at": "2026-11-23T07:16:22Z"
      }
    ]
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "processed_ids": ["e5b12854-8c82-4f3b-8215-9a8b1c2d3e4f"],
    "synced_at": "2026-11-23T07:16:25Z"
  }
  ```

#### 9. Verify Single-Use Handover PIN
* **Method & Path:** `POST /students/{student_id}/verify-handover-pin`
* **Role:** `ATTENDANT`
* **Request Body:**
  ```json
  {
    "trip_id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
    "entered_pin": "6284"
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "verified": true,
    "recipient_name": "Rajesh Kumar",
    "custody_released_at": "2026-11-23T14:45:10Z"
  }
  ```

---

### 2.5 Parent Experience Endpoints

#### 10. Claim Student with SRT Token
* **Method & Path:** `POST /students/claim`
* **Role:** `PARENT`
* **Request Body:**
  ```json
  {
    "admission_number": "DPS-2024-4821",
    "registration_token": "SRT-882-991",
    "relationship_type": "MOTHER"
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "student": {
      "id": "stu_8829-1a",
      "first_name": "Aarav",
      "last_name": "Sharma",
      "grade": "4",
      "section": "B",
      "school_name": "Delhi Public School, Gachibowli"
    }
  }
  ```

#### 11. Submit Advance Student Absence
* **Method & Path:** `POST /students/{student_id}/absences`
* **Role:** `PRIMARY_PARENT`
* **Request Body:**
  ```json
  {
    "absence_date": "2026-11-23",
    "session": "MORNING",
    "reason": "Doctor appointment / Viral fever"
  }
  ```
* **Success Response (`201 Created`):**
  ```json
  {
    "absence_id": "abs_9912-bb",
    "status": "CONFIRMED"
  }
  ```
* **Error Response if $<30$ mins to departure:**
  * `422 Unprocessable Entity`: `{ "error": { "code": "CUTOFF_EXCEEDED", "message": "Absences must be reported at least 30 minutes before route start." } }`

#### 12. Generate Single-Use Handover PIN
* **Method & Path:** `POST /students/{student_id}/handover-pin`
* **Role:** `PRIMARY_PARENT`
* **Request Body:**
  ```json
  {
    "authorized_date": "2026-11-23",
    "recipient_name": "Kamala Devi",
    "recipient_phone": "+919811223344"
  }
  ```
* **Success Response (`201 Created`):**
  ```json
  {
    "handover_id": "hnd_4481-22",
    "single_use_pin": "6284",
    "expires_at": "2026-11-23T18:00:00Z"
  }
  ```

---

## 3. Realtime WebSocket Subscriptions (Phoenix Channels)

Parents and dispatchers subscribe directly to Supabase Realtime topics over WebSocket:
* **Connection URL:** `wss://api.schoolride.in/realtime/v1/websocket?apikey=<SUPABASE_ANON_KEY>&vsn=1.0.0`
* **Channel Topic:** `trip:{trip_id}`
* **Inbound Message Shape:**
  ```json
  {
    "topic": "trip:c1f7a08b-4a58-4c91-9c12-32a76f62e841",
    "event": "telemetry_fix",
    "payload": {
      "latitude": 17.448291,
      "longitude": 78.375821,
      "speed_kmh": 32.4,
      "heading": 184.2,
      "accuracy_m": 4.8,
      "timestamp": "2026-11-22T22:45:10.120Z"
    }
  }
  ```
