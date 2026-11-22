# SchoolRide Android Application — Authentication & Role Architecture

**Document ID:** SR-AND-SEC-005  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Application Security Engineer, Principal Android Architect, Senior Backend Lead  

---

## 1. Authentication Architecture Overview

SchoolRide enforces a **Zero-Trust Multi-Tier Authentication Model**. Identity verification is strictly separated from operational authorization:
1. **Universal Primary Identity:** Verified Indian mobile number (`+91` E.164 format) authenticated via SMS One-Time Password (OTP) issued through Supabase Auth.
2. **Operational Shift Authentication:** Fast 4-digit numeric Security PIN for drivers and attendants operating shared school smartphones.
3. **Parent-Child Custody Binding:** Cryptographic **Student Registration Token (SRT)** verifying parental authority against school ERP master records.
4. **Kernel-Level Authorization:** Scoped JSON Web Tokens (JWT) minted with custom claims enforcing PostgreSQL Row Level Security (RLS) at the database engine level.

```mermaid
flowchart TD
    subgraph Auth_Channels["Authentication Ingress Channels"]
        PhoneOTP["Channel 1: Phone OTP (Universal Identity)"]
        ShiftPIN["Channel 2: Shift PIN (Shared Fleet Hardware)"]
        SRTClaim["Channel 3: SRT Token (Parent-Child Linkage)"]
    end

    subgraph Auth_Processing["Backend Security Core (Supabase + Edge)"]
        VerifyOTP["Supabase Auth OTP Verifier"]
        VerifyPIN["Argon2id Shift PIN Verifier & Lockout Shield"]
        JWTMinter["Custom Claims Minter (org_id, school_id, roles)"]
    end

    subgraph Client_Vault["Client Security Vault (Android Device)"]
        KeyStore["Android KeyStore (Hardware-Backed TEE / StrongBox)"]
        SecureStore["expo-secure-store (AES-256 GCM Scoped Tokens)"]
    end

    PhoneOTP --> VerifyOTP
    ShiftPIN --> VerifyPIN
    SRTClaim --> JWTMinter
    VerifyOTP --> JWTMinter
    VerifyPIN --> JWTMinter

    JWTMinter -->|Scoped JWT & Refresh Token| SecureStore
    SecureStore <--> KeyStore
```

---

## 2. Authentication Workflows (Step-by-Step)

### 2.1 Universal Phone Number OTP Login

```mermaid
sequenceDiagram
    autonumber
    actor User as Parent / Driver / Attendant
    participant App as Android Client
    participant SMS as Google SMS Retriever API
    participant Edge as Supabase Auth Gateway
    participant DB as PostgreSQL Core

    User->>App: Input Phone (+91 98765 43210)
    App->>Edge: POST /auth/otp/request { phone: "+919876543210" }
    Edge->>Edge: Rate Limit Check (Max 3 / 15 mins)
    Edge->>User: Dispatch SMS OTP with App Hash
    SMS->>App: Auto-extract 6-digit OTP code
    App->>Edge: POST /auth/otp/verify { phone, otp, device_fingerprint }
    Edge->>DB: Query profiles & user_roles
    DB-->>Edge: User Profile { id, roles: ['PARENT'] }
    Edge-->>App: Return JWT (1h expiry) + Refresh Token (30d expiry)
    App->>App: Store tokens in Android KeyStore
    App->>App: Mount Parent Navigator
```

---

### 2.2 Shared Device Shift PIN Login (Drivers & Attendants)

Commercial school buses frequently feature a single dashboard-mounted smartphone shared by morning and afternoon drivers. Requiring SMS OTP for every shift creates severe operational delays if the driver does not possess the vehicle phone's SIM card.

```mermaid
sequenceDiagram
    autonumber
    actor Driver as Commercial Driver
    participant App as Android Client
    participant Edge as Supabase Shift Auth Edge
    participant DB as PostgreSQL (drivers table)

    Driver->>App: Input Phone (+91 98112 23344) + 4-Digit PIN ('4821')
    App->>Edge: POST /auth/driver/shift-login { phone, pin, vehicle_plate, device_id }
    Edge->>DB: SELECT id, shift_pin_hash, consecutive_pin_failures, is_locked FROM drivers
    
    alt Account is Locked (is_locked == TRUE)
        DB-->>Edge: Locked Status
        Edge-->>App: HTTP 403 Forbidden { code: 'DRIVER_LOCKED' }
        App->>Driver: Display "Account Locked. Contact School Operations."
    else PIN Verification Fails
        Edge->>DB: UPDATE drivers SET consecutive_pin_failures = consecutive_pin_failures + 1
        alt consecutive_pin_failures >= 5
            Edge->>DB: UPDATE drivers SET is_locked = TRUE
        end
        Edge-->>App: HTTP 401 Unauthorized { attempts_remaining: 5 - failures }
        App->>Driver: Red shake animation: "Incorrect PIN."
    else PIN Verification Matches (Argon2id)
        Edge->>DB: UPDATE drivers SET consecutive_pin_failures = 0
        Edge->>DB: Query assigned trip for today & vehicle
        Edge-->>App: HTTP 200 OK { shift_jwt, assigned_trip_id, vehicle_id }
        App->>App: Store shift_jwt in KeyStore
        App->>App: Mount Driver Navigator (Pre-Trip Checklist)
    end
```

#### Shift PIN Cryptographic Specification:
* **Algorithm:** `Argon2id` (Password Hashing Competition standard).
* **Parameters:** Memory: $64\text{ MB}$, Iterations: $3$, Parallelism: $4$, Salt length: $16\text{ bytes}$.
* **Lockout Threshold:** Exactly **5 consecutive failed attempts** locks the driver record.
* **Unlock Procedure:** Account can only be unlocked via School Administrator TOCC console or an administrative SMS OTP reset.
* **Shift Token Lifespan:** Shift JWT tokens carry an explicit `exp` set to **8 hours** from issuance.

---

### 2.3 Parent-Child Verification Handshake (Student Registration Token)

To comply with the Indian **Digital Personal Data Protection Act (DPDP Act 2023)**, parents cannot simply search and claim children. A verifiable parental consent handshake is mandatory:

```mermaid
sequenceDiagram
    autonumber
    actor Parent as Verified Parent Phone
    participant App as Android Client
    participant Edge as Supabase API Gateway
    participant DB as PostgreSQL (students & student_guardians)

    Note over Parent,DB: Step 1: School Admin generates SRT during Enrollment
    Parent->>App: Enters Admission No (DPS-2024-4821) + SRT (SRT-882-991)
    App->>Edge: POST /students/claim { admission_no, registration_token, relationship }
    Edge->>DB: Query student by admission_no and SHA-256(token)
    
    alt Token Invalid or Expired (>72 hours)
        DB-->>Edge: No match / Expired
        Edge-->>App: HTTP 400 Bad Request { code: 'INVALID_SRT_TOKEN' }
    else Parent Phone Matches School Emergency Record
        DB-->>Edge: Valid Match
        Edge->>DB: INSERT INTO student_guardians (student_id, guardian_id, is_primary, can_authorize_pickup)
        Edge->>DB: Log immutable consent audit record
        Edge-->>App: HTTP 200 OK { student_id, student_name: "Aarav Sharma" }
        App->>App: Update useParentStore & refresh child carousel
    end
```

---

## 3. JWT Claims Structure & Role-Based Access Control (RBAC)

Every authenticated API request transmits a bearer JWT containing kernel-level claims evaluated by PostgreSQL RLS policies:

```json
{
  "sub": "usr_991a-882b-4c12-9988",
  "aud": "authenticated",
  "org_id": "org_7712-aa34-1122",
  "school_id": "sch_1122-3344-5566",
  "phone": "+919876543210",
  "user_roles": ["DRIVER", "PARENT"],
  "active_role": "DRIVER",
  "driver_id": "drv_8812-a1b2",
  "active_trip_id": "c1f7a08b-4a58-4c91-9c12-32a76f62e841",
  "assigned_vehicle_plate": "TS09UA1234",
  "iat": 1793696400,
  "exp": 1793700000
}
```

### Role Matrix & Authority Boundaries
* `PARENT`: Granted `SELECT` access strictly to rows where `student_id` matches their verified children in `student_guardians`. Can view live location only when child's trip is `IN_PROGRESS`.
* `DRIVER`: Granted `SELECT` and `UPDATE` on assigned `trips`, `routes`, and `route_stops`. Granted `WRITE` on telemetry ingestion edge and pre-trip checklists.
* `ATTENDANT`: Granted `SELECT` and `UPDATE` on `trip_students` for active trips. Authorized to verify single-use handover PINs.
* `MULTI-ROLE`: If a user holds multiple roles (e.g. `DRIVER` + `PARENT`), the client transmits the active role in the request header (`X-Active-Role: DRIVER`). RLS policies validate that the caller actually possesses the declared role before granting authorization.

---

## 4. Secure Local Storage & KeyStore Integration

All sensitive authentication artifacts on the Android device are isolated inside hardware-backed storage:

| Storage Type | Technology | Stored Artifacts | Encryption & Hardware Backing |
| :--- | :--- | :--- | :--- |
| **Secure KeyStore** | `expo-secure-store` | Access JWT, Refresh Token, Driver Shift PIN hash, Biometric Key | **AES-256 GCM** encryption backed by Android **KeyStore** running inside Trusted Execution Environment (TEE) or StrongBox Keymaster. |
| **Encrypted SQLite** | `expo-sqlite` (WAL Mode) | Cached student manifest, offline GPS buffer, un-synced attendance events | SQLite database file stored in internal application sandbox (`/data/data/in.schoolride.app/databases/`). Accessible only by application UID. |
| **Reactive Store** | Zustand (In-Memory) | Active session profile, live coordinates, UI state | Volatile in-memory runtime. Cleared immediately upon logout or OS process death. |

---

## 5. Session Expiry, Refresh & Revocation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Unauthenticated: Fresh Install
    Unauthenticated --> Authenticated: Successful OTP / PIN Login
    
    state Authenticated {
        [*] --> TokenValid: JWT Age < 50 mins
        TokenValid --> SilentRefresh: JWT Age >= 50 mins
        SilentRefresh --> TokenValid: New Access Token Issued via Refresh Token
        
        SilentRefresh --> RefreshFailed: Refresh Token Expired / Revoked
        RefreshFailed --> GracefulLogout: Clear KeyStore & SQLite
    }

    Authenticated --> GracefulLogout: Explicit Sign Out / Remote Admin Revocation
    GracefulLogout --> Unauthenticated: Clean Application State Reset
```

### Security Safeguards Against Compromised Devices:
1. **Remote Device Revocation:** A school administrator can instantly terminate a driver or attendant session from the TOCC web console. This inserts a revocation record in `revoked_tokens` and invalidates the WebSocket channel.
2. **App Data Wipe on Logout:** Tapping "Log Out" purges:
   * All KeyStore entries in `expo-secure-store`.
   * The local student manifest and route geometry in SQLite.
   * All in-memory Zustand states.
   * Pending telemetry in the offline queue is flushed before tokens are cleared.
3. **Root & Tamper Detection:** On launch, the application inspects standard Android root artifacts (`/system/app/Superuser.apk`, `su` binary, test-keys build). If root is detected, high-risk driver actions (telemetry spoofing, PIN extraction) are blocked.
