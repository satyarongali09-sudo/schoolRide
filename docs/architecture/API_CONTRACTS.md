# SchoolRide — API Architecture & Interface Contracts

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Software Architect & API Designer  
**Scope:** REST Endpoints, Telemetry Ingestion Contracts, Webhooks, Error Handling, and Validation Schemas  

---

## 1. Global API Standards & Conventions

* **Base URL:** `https://api.schoolride.in/v1`
* **Transport:** HTTPS / TLS 1.3 mandatory.
* **Authentication:** Standard Bearer Token (`Authorization: Bearer <JWT>`) issued via Supabase Auth.
* **Content Negotiation:** `Content-Type: application/json`, `Accept: application/json`.
* **Idempotency:** All state-modifying mutating endpoints (`POST`, `PUT`, `DELETE`) accept an optional header `Idempotency-Key: <UUIDv4>`.
* **Pagination:** Cursor-based pagination for temporal lists (`?limit=50&cursor=<base64_encoded_id_timestamp>`).

### Standard Error Response Shape
```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The provided telemetry packet exceeded maximum speed thresholds.",
    "details": [
      {
        "field": "speed_kmh",
        "issue": "Speed 145.2 km/h exceeds maximum permissible commercial bus speed of 120.0 km/h."
      }
    ],
    "request_id": "req_01HPX7Z9B4M56YTRV892"
  }
}
```

---

## 2. Authentication & Shift Session Contracts

### 2.1 Request Mobile Phone OTP
* **Endpoint:** `POST /auth/otp/request`
* **Role:** Public (Unauthenticated)
* **Input Schema:**
  ```json
  {
    "phone_number": "+919876543210"
  }
  ```
* **Output Schema:**
  ```json
  {
    "success": true,
    "session_id": "sess_otp_99a8b7c6",
    "retry_after_seconds": 60
  }
  ```
* **Validation:** Phone number must adhere to Indian E.164 format (`^\+91[6-9]\d{9}$`). Rate limited to 3 requests per 15 minutes per IP/Phone.

### 2.2 Verify Mobile Phone OTP
* **Endpoint:** `POST /auth/otp/verify`
* **Role:** Public
* **Input Schema:**
  ```json
  {
    "phone_number": "+919876543210",
    "otp_code": "482910",
    "device_fingerprint": "dfp_a8910bc72ef891"
  }
  ```
* **Output Schema:**
  ```json
  {
    "access_token": "eyJhbGciOi...",
    "refresh_token": "rf_991823...",
    "expires_in": 3600,
    "user": {
      "id": "usr_991a-882b",
      "roles": ["DRIVER"],
      "full_name": "Ramesh Kumar"
    }
  }
  ```

### 2.3 Driver Shift PIN Check-In (Shared Device Mode)
* **Endpoint:** `POST /auth/driver/shift-login`
* **Role:** `DRIVER` (Pre-registered & Approved)
* **Input Schema:**
  ```json
  {
    "phone_number": "+919876543210",
    "pin": "4821",
    "vehicle_plate_number": "TS09UA1234",
    "device_fingerprint": "dfp_a8910bc72ef891"
  }
  ```
* **Output Schema:**
  ```json
  {
    "shift_session_token": "shf_jwt_...",
    "driver_id": "drv_8812-a1",
    "assigned_trip": {
      "id": "trip_9921-b3",
      "route_name": "Green Glen Route 4",
      "session": "MORNING",
      "scheduled_start": "2026-11-03T07:15:00Z"
    }
  }
  ```
* **Side Effects:** Binds driver session to the specific trip and vehicle. Fails if driver has $>5$ consecutive failed attempts (`DRIVER_LOCKED`).

---

## 3. Telemetry Ingestion Contract

### 3.1 Batch Telemetry Transmission
* **Endpoint:** `POST /api/v1/telemetry`
* **Role:** `DRIVER` (Active trip authorization required)
* **Headers:** `Authorization: Bearer <shift_jwt>`
* **Input Schema:**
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
        "device_recorded_at": "2026-11-03T07:22:15.120Z"
      }
    ]
  }
  ```
* **Output Schema:**
  ```json
  {
    "status": "ACCEPTED",
    "processed_count": 1,
    "server_timestamp": "2026-11-03T07:22:15.340Z"
  }
  ```
* **Validation & Sanity Checks:**
  1. `speed_kmh` must not exceed $110\text{ km/h}$.
  2. Consecutive point speed delta must not imply acceleration $>8\text{ m/s}^2$ (anti-spoofing).
  3. `trip_id` must match an active trip with `status = 'IN_PROGRESS'`.
* **Side Effects:**
  * Latest point written to `trip_live_location` (Hot Cache).
  * In-memory broadcast dispatched to Supabase Realtime topic `trip:{trip_id}` and `org:{org_id}:fleet`.
  * Every 10th point (or distance delta $>50\text{m}$) logged to `trip_location_logs`.

---

## 4. Student & Guardian Management Contracts

### 4.1 Claim Student via Student Registration Token (SRT)
* **Endpoint:** `POST /students/claim`
* **Role:** `PARENT`
* **Input Schema:**
  ```json
  {
    "admission_number": "DPS-2024-4821",
    "registration_token": "SRT-882-991",
    "relationship_type": "MOTHER"
  }
  ```
* **Output Schema:**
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
* **Validation:** Token must match the unexpired hash generated by school administration. Creates `student_guardians` record binding the authenticated parent.

### 4.2 Register Authorized Pickup Person
* **Endpoint:** `POST /students/{student_id}/authorized-pickup`
* **Role:** `PRIMARY_PARENT`
* **Input Schema:**
  ```json
  {
    "full_name": "Kamala Devi",
    "phone_number": "+919811223344",
    "relationship_description": "Maternal Grandmother",
    "photograph_storage_path": "guardian-photos/stu_8829_kamala.jpg",
    "id_proof_type": "AADHAAR_LAST4",
    "id_proof_number": "8921"
  }
  ```
* **Output Schema:**
  ```json
  {
    "id": "app_9912-bc",
    "full_name": "Kamala Devi",
    "is_active": true,
    "created_at": "2026-11-03T10:00:00Z"
  }
  ```

### 4.3 Generate Single-Use Handover PIN
* **Endpoint:** `POST /students/{student_id}/handover-pin`
* **Role:** `PRIMARY_PARENT`
* **Input Schema:**
  ```json
  {
    "authorized_date": "2026-11-03",
    "recipient_name": "Rajesh Kumar",
    "recipient_phone": "+919877665544"
  }
  ```
* **Output Schema:**
  ```json
  {
    "handover_id": "hnd_4481-22",
    "single_use_pin": "6284",
    "expires_at": "2026-11-03T18:00:00Z"
  }
  ```

---

## 5. Route & Stop Ingestion Contracts

### 5.1 Interactive Route Creation
* **Endpoint:** `POST /routes`
* **Role:** `SCHOOL_ADMIN`, `ORG_ADMIN`
* **Input Schema:**
  ```json
  {
    "school_id": "sch_1122-33",
    "name": "Route 4A - Kondapur Morning",
    "route_type": "MORNING_PICKUP",
    "estimated_duration_minutes": 45,
    "stops": [
      {
        "sequence_index": 1,
        "stop_name": "My Home Mangala Gate",
        "latitude": 17.468210,
        "longitude": 78.354120,
        "geofence_radius_meters": 50,
        "planned_arrival_time": "07:15:00"
      },
      {
        "sequence_index": 2,
        "stop_name": "Botanical Garden Main Gate",
        "latitude": 17.459110,
        "longitude": 78.361420,
        "geofence_radius_meters": 50,
        "planned_arrival_time": "07:22:00"
      }
    ]
  }
  ```
* **Output Schema:** `HTTP 201 Created` with route ID and total calculated distance.

### 5.2 Validate Bulk CSV Student Upload
* **Endpoint:** `POST /students/bulk-import/validate`
* **Role:** `SCHOOL_ADMIN`
* **Input (multipart/form-data):** File: `students_roster.csv`
* **Output Schema:**
  ```json
  {
    "total_rows": 250,
    "valid_rows_count": 242,
    "invalid_rows_count": 8,
    "error_report_download_url": "https://api.schoolride.in/v1/reports/err_8829.csv",
    "validation_summary": [
      { "row": 14, "column": "parent_phone", "error": "Invalid Indian mobile number format" },
      { "row": 89, "column": "admission_no", "error": "Duplicate admission number within school" }
    ]
  }
  ```

---

## 6. Daily Trip & Boarding Verification Contracts

### 6.1 Start Trip
* **Endpoint:** `POST /trips/{trip_id}/start`
* **Role:** `DRIVER`
* **Input Schema:**
  ```json
  {
    "device_fingerprint": "dfp_a8910bc72ef891",
    "odometer_reading_km": 42180.5,
    "pre_trip_safety_check": {
      "first_aid_verified": true,
      "fire_extinguisher_verified": true,
      "emergency_exit_unlocked": true,
      "driver_fitness_confirmed": true
    }
  }
  ```
* **Output Schema:**
  ```json
  {
    "status": "IN_PROGRESS",
    "actual_start": "2026-11-03T07:12:05Z",
    "websocket_channel": "trip:c1f7a08b-4a58-4c91-9c12-32a76f62e841"
  }
  ```
* **Side Effects:** Publishes `TRIP_STARTED` event to parent notification queue.

### 6.2 Record Student Boarding / Drop-off
* **Endpoint:** `POST /trips/{trip_id}/students/{student_id}/status`
* **Role:** `ATTENDANT`, `DRIVER` (Stationary mode only)
* **Input Schema:**
  ```json
  {
    "status": "BOARDED",
    "route_stop_id": "stp_9912-aa",
    "latitude": 17.468215,
    "longitude": 78.354122,
    "handover_pin": null,
    "device_recorded_at": "2026-11-03T07:16:22Z"
  }
  ```
* **Output Schema:**
  ```json
  {
    "success": true,
    "recorded_status": "BOARDED",
    "push_notification_dispatched": true
  }
  ```
* **Side Effects:** Database trigger dispatches instant FCM push notification to the verified primary and secondary guardians.

---

## 7. Operational Exceptions & Control Center Contracts

### 7.1 Report Student Absence (Parent Initiated)
* **Endpoint:** `POST /students/{student_id}/absences`
* **Role:** `PRIMARY_PARENT`
* **Input Schema:**
  ```json
  {
    "absence_date": "2026-11-03",
    "session": "MORNING",
    "reason": "High fever / Doctor visit"
  }
  ```
* **Output Schema:** `HTTP 201 Created` with confirmation ID.
* **Validation:** Rejects if submitted within 30 minutes of scheduled route departure (`CUTOFF_EXCEEDED`).

### 7.2 Trigger Emergency Campus Closure
* **Endpoint:** `POST /schools/{school_id}/emergency-closure`
* **Role:** `SCHOOL_ADMIN`, `ORG_ADMIN`
* **Input Schema:**
  ```json
  {
    "closure_date": "2026-11-03",
    "reason_category": "MONSOON_RED_ALERT",
    "official_announcement_text": "District Collector has declared a holiday due to heavy rain. School transport cancelled.",
    "cancel_active_trips": true
  }
  ```
* **Output Schema:**
  ```json
  {
    "cancelled_trips_count": 18,
    "notifications_dispatched": 684,
    "status": "EXECUTED"
  }
  ```
* **Side Effects:** Cancels all scheduled trips for the day. Sends top-priority push and SMS alerts to 100% of affected guardians.

### 7.3 TOCC Live Fleet Status Query
* **Endpoint:** `GET /tocc/fleet-status?school_id=sch_1122-33`
* **Role:** `SCHOOL_ADMIN`, `DISPATCHER`
* **Output Schema:**
  ```json
  {
    "summary": {
      "total_scheduled": 20,
      "active_trips": 18,
      "not_started_delayed": 1,
      "delayed_in_transit": 2,
      "gps_disconnected": 1,
      "active_emergencies": 0
    },
    "vehicles": [
      {
        "vehicle_id": "veh_8812",
        "plate_number": "TS09UA1234",
        "trip_id": "c1f7a08b...",
        "route_name": "Route 4A",
        "driver_name": "Ramesh Kumar",
        "latitude": 17.4582,
        "longitude": 78.3610,
        "speed_kmh": 24.5,
        "last_ping_seconds_ago": 2,
        "telemetry_status": "GREEN_LIVE",
        "trip_delay_minutes": 4,
        "unresolved_boardings": 2
      }
    ]
  }
  ```
