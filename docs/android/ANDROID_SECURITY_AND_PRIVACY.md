# SchoolRide Android Application — Security, Privacy & Threat Model

**Document ID:** SR-AND-SEC-009  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Application Security Engineer, Principal Systems Architect, Data Privacy Officer  

---

## 1. Security Architecture Principles

Because SchoolRide manages the physical custody and daily transit of minor children, application security is treated as a **life-safety system**:
1. **Zero Secret Footprint in Binary:** The Android APK contains **zero** administrative credentials, database service-role secrets, or third-party private API keys. All client-side code is assumed to be fully decompilable via tools like JADX and Ghidra.
2. **Kernel-Enforced Data Isolation:** Data boundaries are guarded at the database level by PostgreSQL Row Level Security (RLS). A compromised or modified client app cannot bypass institutional or parental isolation.
3. **Child Data Minimization (DPDP Act 2023):** Minor student personal identifiers are decoupled from telemetry streams. Telemetry fixes contain only `{ trip_id, lat, lng, speed, heading, timestamp }` — zero student IDs or home addresses.
4. **Verifiable Custody Transfer:** Physical student release to non-parents requires an explicit, single-use, cryptographic PIN handshake.

---

## 2. Threat Modeling & Attack Surface Analysis

```mermaid
flowchart TD
    subgraph Attack_Vectors["7 Threat Vectors in School Transit"]
        T1["Threat 1: Lost / Stolen Dashboard Phone"]
        T2["Threat 2: Shared Device Unauthorized Shift Takeover"]
        T3["Threat 3: GPS Teleportation & Mock Spoofing"]
        T4["Threat 4: Man-in-the-Middle (MitM) Eavesdropping"]
        T5["Threat 5: Unauthorized Pickup / Abduction Risk"]
        T6["Threat 6: Phone Number Harassment (Driver -> Parent)"]
        T7["Threat 7: Replay & Telemetry Tampering"]
    end

    subgraph Defenses["Architectural Countermeasures"]
        D1["Remote TOCC Device Revocation & AES-256 KeyStore Vault"]
        D2["Argon2id Salted PIN + 5-Failure Lockout Shield"]
        D3["Location.isMock() + Acceleration Gate (<8 m/s²)"]
        D4["TLS 1.3 Mandatory + Android Network Security Config"]
        D5["Single-Use 4-Digit Handover PIN + Verified Photo Directory"]
        D6["Virtual PBX Masked Call Proxy (Exotel / Twilio Bridge)"]
        D7["Client UUIDv4 Idempotency Keys + Monotonic Time Checks"]
    end

    T1 --> D1
    T2 --> D2
    T3 --> D3
    T4 --> D4
    T5 --> D5
    T6 --> D6
    T7 --> D7
```

---

## 3. Threat Mitigation Playbooks

### Threat 1: Lost or Stolen Shared Vehicle Smartphone
* **Attack Scenario:** A bus driver leaves the school-owned smartphone on the bus seat or at a tea stall. A malicious actor finds the phone and attempts to access student names, addresses, or parent contacts.
* **Architectural Safeguards:**
  1. **Instant Session Auto-Expiry:** The driver shift session auto-expires upon "END TRIP" or after 8 hours of inactivity.
  2. **Remote Kill Switch:** School Dispatchers can click **"Revoke Device"** on the TOCC console. This pushes an immediate silent high-priority FCM data message that wipes the local SQLite database and invalidates the JWT session in the cloud.
  3. **No PII Stored Permanently:** Student residential addresses are never stored in the mobile SQLite database; only stop names are visible.

---

### Threat 2: Shared Device Shift Takeover & Brute Force
* **Attack Scenario:** A relief driver attempts to guess another driver's 4-digit PIN to operate a trip under a false identity.
* **Architectural Safeguards:**
  1. **Argon2id Hashing:** Driver PINs are stored on the server as salted hashes using `Argon2id` (Memory: 64MB, Iterations: 3, Parallelism: 4).
  2. **5-Failure Account Lockout:** The database trigger automatically sets `drivers.is_locked = TRUE` after 5 consecutive failed attempts.
  3. **Audit Trail:** Every shift attempt logs the device fingerprint, IP address, and timestamp.

---

### Threat 3: GPS Spoofing & Fake Location Apps
* **Attack Scenario:** A driver installs a "Fake GPS" app to simulate driving along the route while remaining parked at a depot.
* **Architectural Safeguards:**
  1. **Native Mock Provider Detection:** The native location listener inspects:
     ```kotlin
     if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
         if (location.isMock) throw SecurityException("Mock location detected")
     } else {
         if (location.isFromMockProvider) throw SecurityException("Mock location detected")
     }
     ```
  2. **Kinematic Acceleration Gate:** The ingestion edge function computes the acceleration between successive fixes:
     $$\Delta v = \frac{|v_2 - v_1|}{\Delta t}$$
     If acceleration exceeds $8.0\text{ m/s}^2$ ($>0.82\text{G}$), the packet is rejected as an impossible teleportation anomaly.

---

### Threat 4: Phone Number Privacy & Anti-Harassment (DPDP Compliance)
* **Attack Scenario:** A driver or attendant accesses parent mobile numbers to send unsolicited messages or harass families.
* **Architectural Safeguards:**
  1. **Zero Phone Number Exposure:** Driver and attendant screens **never display the parent's actual phone number**.
  2. **Masked Call Bridging:** Tapping "Call Parent" initiates a request to the backend:
     `POST /api/v1/telecom/mask-call { student_id, trip_id }`
     The server instructs an external virtual PBX proxy (Exotel / Twilio) to bridge the call. Both parties see only the school's virtual PBX switchboard number.

---

### Threat 5: Unauthorized Pickup / Child Abduction Defense
* **Attack Scenario:** An estranged family member or stranger attempts to collect a student from the afternoon drop-off stop.
* **Architectural Safeguards:**
  1. **Strict Guardian Directory:** The attendant roster displays verified photos and names of pre-approved custody holders.
  2. **Single-Use Handover PIN Protocol:** If an unlisted adult arrives, the attendant must demand the **4-digit Single-Use PIN**.
  3. This PIN is generated strictly by the primary parent in their mobile app.
  4. The attendant enters the PIN into the mobile keypad; custody is released only upon cryptographic confirmation.
  5. Emergency contacts listed on school forms are **never** permitted to claim custody unless they possess a valid Single-Use PIN.

---

## 4. Transport Layer Security & Network Configuration

The application configures Android Network Security Policy (`res/xml/network_security_config.xml`):
```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <!-- Block all unencrypted cleartext HTTP traffic -->
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>

    <!-- Certificate Pinning for Production API Gateway -->
    <domain-config>
        <domain includeSubdomains="true">api.schoolride.in</domain>
        <pin-set expiration="2027-11-01">
            <!-- Primary Cloudflare / Supabase TLS Pin -->
            <pin digest="SHA-256">47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=</pin>
            <!-- Backup Disaster Recovery Pin -->
            <pin digest="SHA-256">YLh1dUR9y6Kja30RrAn7JKnbQG/uEtLMkBgFF2Fuihg=</pin>
        </pin-set>
    </domain-config>
</network-security-config>
```

---

## 5. Child Data Protection & DPDP Act 2023 Compliance Matrix

| DPDP Statutory Obligation | Implementation Mechanism in SchoolRide Android | Audit Verification |
| :--- | :--- | :--- |
| **Verifiable Parental Consent (VPC)** | Student Registration Token (SRT) handshake matching school ERP records. | Consent timestamp, parent profile ID, and IP address archived in `audit_logs`. |
| **Data Minimization** | Minor residential addresses and birthdates are never synced to mobile devices. | Inspect SQLite schema; zero residential address fields exist. |
| **Right to Erasure / Revocation** | When a student graduates, school admin soft-deletes profile; local SQLite purge triggered on client devices. | Attendant roster immediately filters out offboarded student. |
| **Anti-Tracking of Minors** | Location tracking attaches exclusively to the vehicle asset (`vehicles.id`), not the child's person. | Telemetry schema contains zero student reference foreign keys. |
