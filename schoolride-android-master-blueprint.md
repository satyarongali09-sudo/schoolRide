# SchoolRide Android Application — Master Architecture & Engineering Blueprint

**Project:** SchoolRide (STMIP — School Transportation Management and Intelligence Platform)  
**Document Classification:** Master Architectural Index & Engineering Specification Suite  
**Target Platform:** Android (React Native 0.76.6 / Expo SDK 52 Managed Workflow with Native Plugins)  
**Author:** Principal Android Architect, Senior React Native Engineer, Application Security Engineer  

---

## 1. Executive Overview

This master blueprint establishes the complete technical, operational, and architectural foundation for the **SchoolRide Android Application**. 

Engineered for the Indian educational transport ecosystem, the application is designed as a **Single Universal Binary with Dynamic Role Resolution**, supporting:
1. **Parents & Guardians:** Live vehicle tracking, sub-50ms curbside boarding push notifications, advance absence requests, and single-use 4-digit handover PIN custody verification.
2. **School Bus Drivers:** Headless Android foreground service location beaconing, speed-gated touch lockout ($>5\text{ km/h}$), pre-trip digital safety inspections, and hands-free spoken audio cues.
3. **Bus Attendants:** Rapid curbside student boarding checklist, offline attendance persistence, and 90-second student no-show protocol.

---

## 2. Document Suite Index (`docs/android/`)

The complete architectural specification comprises 12 dedicated, cross-referenced technical documents:

| # | Architecture Document | Core Scope & Technical Focus |
| :-: | :--- | :--- |
| **01** | [ANDROID_PRODUCT_REQUIREMENTS.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_PRODUCT_REQUIREMENTS.md) | Personas (Sunita, Ramesh, Lakshmi), real-world Indian operational constraints, market context, feature breakdown, non-functional requirements, and DPDP compliance. |
| **02** | [ANDROID_SYSTEM_ARCHITECTURE.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_SYSTEM_ARCHITECTURE.md) | Multi-tier layered model, technology selection rationale (Expo 52, Zustand, TanStack Query, Google Maps Native SDK), Android 14+ foreground service, and Hermes threading model. |
| **03** | [ANDROID_APPLICATION_STRUCTURE.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_APPLICATION_STRUCTURE.md) | Complete directory layout of `apps/mobile/`, navigation stacks, root provider composition, atomic component hierarchy, and design tokens (10% semantic accent rule). |
| **04** | [ANDROID_SCREEN_INVENTORY.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_SCREEN_INVENTORY.md) | Comprehensive 25-screen inventory across Shared, Parent, Driver, and Attendant roles with actions, APIs, states (loading, empty, error), and offline behaviors. |
| **05** | [ANDROID_AUTHENTICATION_AND_ROLES.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_AUTHENTICATION_AND_ROLES.md) | E.164 Phone OTP, shared-device Shift PIN login with Argon2id and 5-failure lockout, Student Registration Token (SRT) custody handshake, and Android KeyStore token vault. |
| **06** | [ANDROID_GPS_AND_BACKGROUND_TRACKING.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_GPS_AND_BACKGROUND_TRACKING.md) | Android 14+ `FOREGROUND_SERVICE_LOCATION`, partial wake locks, adaptive speed-based sampling (cruising, congested, stationary), thermal watchdog ($>44^\circ\text{C}$), and OEM battery killer whitelisting. |
| **07** | [ANDROID_OFFLINE_SYNC_ARCHITECTURE.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_OFFLINE_SYNC_ARCHITECTURE.md) | Local SQLite persistence in WAL mode, FIFO telemetry and attendance buffering, UUIDv4 idempotency keys, duplicate rejection, and automatic burst synchronization on 4G recovery. |
| **08** | [ANDROID_API_INTEGRATION.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_API_INTEGRATION.md) | Complete REST API endpoint inventory, request/response JSON schemas, Supabase Realtime WebSocket topics (`trip:{id}`), and database webhook integration. |
| **09** | [ANDROID_SECURITY_AND_PRIVACY.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_SECURITY_AND_PRIVACY.md) | 7-vector threat model (lost phone, brute force, MitM, GPS spoofing, child abduction), zero secret footprint invariant, DPDP Act 2023 compliance, and virtual PBX phone number masking. |
| **10** | [ANDROID_NOTIFICATION_ARCHITECTURE.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_NOTIFICATION_ARCHITECTURE.md) | FCM HTTP v1 push pipeline, 4 Android notification channels (emergencies, student transit, driver tracking, announcements), mandatory vs opt-in alerts, and deep-link routing. |
| **11** | [ANDROID_TESTING_STRATEGY.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_TESTING_STRATEGY.md) | 4-tier testing pyramid (Unit, Integration, Maestro E2E, Physical hardware field tests), budget Indian device matrix (Redmi 9A, Vivo Y16, Galaxy M13), and latency acceptance benchmarks. |
| **12** | [ANDROID_IMPLEMENTATION_ROADMAP.md](file:///c:/Users/satya/Desktop/projects/SCHOOLRIDE/docs/android/ANDROID_IMPLEMENTATION_ROADMAP.md) | 6-phase topological execution roadmap (Foundations, Driver GPS, Attendant Offline, Parent Portal, Reliability, Pilot Release) with concrete gates and Definitions of Done. |

---

## 3. Current Repository Baseline vs. Proposed Architecture

```mermaid
pie title Repository Implementation Status
    "Verified Existing Functionality" : 35
    "Proposed Architecture & Specs" : 35
    "Missing Implementation Tasks" : 20
    "Unverified Technical Assumptions" : 10
```

### 3.1 Status Classification Matrix

| Architecture Component | Status | Existing Artifacts in Repo | Roadmap Action |
| :--- | :---: | :--- | :--- |
| **Monorepo & Type Contracts** | **Verified Existing** | Root `package.json`, `packages/types/`, `packages/validators/` | Direct import across all mobile services and screens. |
| **Database Schema & RLS** | **Verified Existing** | 9 SQL migration files in `supabase/migrations/` | Direct database integration with PostgreSQL kernel RLS. |
| **Driver & Attendant UI Prototypes** | **Verified Existing** | `apps/mobile/src/screens/` (Driver, Attendant, Auth) | Refactor state from mock singletons to Zustand & native services. |
| **Parent Mobile Stack** | **Missing Implementation** | Absent from `apps/mobile/` | Build full parent portal (Live Map, Child Carousel, Absence Form). |
| **Background Location Service** | **Missing Implementation** | `location.service.ts` uses simulated timer | Implement `expo-location` + `expo-task-manager` foreground runner. |
| **Local SQLite FIFO Buffer** | **Missing Implementation** | `offline-queue.service.ts` uses in-memory array | Implement persistent `expo-sqlite` in WAL mode. |
| **Native Google Maps SDK** | **Missing Implementation** | `react-native-maps` unconfigured | Add Expo config plugin, API keys, and Slerp marker renderer. |
| **Supabase Client SDK** | **Missing Implementation** | `@supabase/supabase-js` missing in `apps/mobile` | Install and configure authenticated client with `expo-secure-store`. |
| **50-Bus Realtime Concurrency** | **Unverified Assumption** | ADR-001 in `RISKS_AND_TECHNICAL_DECISIONS.md` | Run k6 synthetic load benchmark prior to field pilot. |
| **Windshield Thermal Throttling** | **Unverified Assumption** | Summer sun battery temperatures ($>44^\circ\text{C}$) | Physical hardware stress test in vehicle windshield. |

---

## 4. Key Architectural Decisions (ADR Summary)

1. **Universal Binary vs. Split Apps:** Single universal binary with dynamic role-gated navigation and runtime permission isolation. Parents are never prompted for background location permissions.
2. **Google Maps Native SDK on Mobile:** Unlimited native mobile map loads at zero API cost; hardware-accelerated 60 FPS marker interpolation.
3. **Hardware-Backed Secure Store:** JWT shift tokens stored via `expo-secure-store` backed by Android KeyStore (TEE / StrongBox). Zero plaintext storage.
4. **SQLite WAL Mode for Offline Tolerance:** Concurrent, non-blocking reads and writes between the headless GPS background thread and the React Native UI thread.
5. **Decoupled Telemetry vs. Custody Stream:** Telemetry fixes stream ephemerally via Supabase Realtime broadcast and overwrite a single Hot Cache row; student boarding events trigger transactional database writes, immutable audit logs, and instant push alerts.
6. **Zero Phone Number Exposure:** Driver and attendant apps never display raw parent phone numbers; in-app calls route through a virtual PBX masked call bridge.
