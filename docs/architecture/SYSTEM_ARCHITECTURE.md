# SchoolRide — System Architecture & Component Design

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Software Architect & DevOps Lead  
**Scope:** Core Infrastructure, Component Topology, Inter-Service Communication, and Deployment  

---

## 1. High-Level Component Topology

SchoolRide is architectured as a modern, reactive, multi-tenant cloud application. It leverages a managed serverless edge architecture for rapid MVP deployment while strictly isolating high-frequency telemetry from transactional enterprise workflows.

```mermaid
flowchart TB
    subgraph Clients["Client Tier"]
        Parent_App["Parent Mobile App (React Native / Expo)"]
        Driver_App["Driver / Attendant App (React Native / Expo)"]
        Admin_Web["School Admin TOCC Web (Next.js 15 App Router)"]
        Super_Web["Platform Super-Admin Web (Next.js 15 App Router)"]
    end

    subgraph CDN_Gateway["Ingress & Edge Gateway"]
        Vercel_Edge["Vercel Edge Network (Next.js SSR & Server Actions)"]
        Supa_Edge["Supabase Edge Gateway (Deno / Envoy)"]
    end

    subgraph Application_Services["Application & Realtime Tier"]
        PostgREST["PostgREST API Gateway (Direct RPC & CRUD via RLS)"]
        Telemetry_Ingest["Telemetry Ingestion Edge Function (/api/v1/telemetry)"]
        Realtime_Engine["Supabase Realtime Engine (Phoenix WebSockets / PubSub)"]
        Event_Worker["Database Webhook Event Dispatcher"]
    end

    subgraph Data_Tier["Data & Persistence Tier (PostgreSQL 16)"]
        PG_Transactional[("Transactional Database (Organizations, Students, Trips, RLS)")]
        PG_Live_State[("Hot Cache Table: trip_live_location")]
        PG_Telemetry_History[("Partitioned Table: trip_location_logs (30-day retention)")]
        Storage_Buckets[("Supabase Storage: Compliance Docs, Photos, Avatars")]
    end

    subgraph External_Integrations["External Integration Tier"]
        FCM["Firebase Cloud Messaging (FCM) & APNs"]
        SMS_Gateway["SMS Gateway (Twilio / Exotel / Gupshup for OTP & SOS)"]
        Map_Provider["Google Maps Native SDK (Mobile) & MapLibre GL (Web)"]
    end

    %% Client Ingress Connections
    Driver_App -->|1. Batched Telemetry / HTTPS| Telemetry_Ingest
    Driver_App -->|2. Shift Auth & Boarding / REST| PostgREST
    Parent_App -->|3. Parent REST Queries / RLS| PostgREST
    Parent_App -->|4. Live GPS Stream / WebSocket| Realtime_Engine
    Admin_Web -->|5. Fleet TOCC Queries / SSR / REST| Vercel_Edge
    Super_Web -->|6. Platform Admin Queries| Vercel_Edge
    Vercel_Edge --> PostgREST

    %% Ingestion Data Flow
    Telemetry_Ingest -->|A. Broadcast Ephemeral Fix| Realtime_Engine
    Telemetry_Ingest -->|B. Fast Upsert Current Pos| PG_Live_State
    Telemetry_Ingest -->|C. Downsampled Breadcrumbs / 30s| PG_Telemetry_History

    %% Realtime Distribution
    Realtime_Engine -->|Live Marker Updates| Parent_App
    Realtime_Engine -->|Live Fleet Overview Stream| Admin_Web

    %% Event & Notification Flow
    PostgREST -->|Transactional Updates| PG_Transactional
    PG_Transactional -->|Database Trigger / Webhook| Event_Worker
    Event_Worker -->|Trigger Push Notification| FCM
    Event_Worker -->|Trigger Critical SMS| SMS_Gateway
    FCM -->|Push Alert| Parent_App
    FCM -->|Push Alert| Driver_App

    %% Storage & Maps
    Admin_Web --> Storage_Buckets
    Driver_App --> Storage_Buckets
    Parent_App -.-> Map_Provider
    Admin_Web -.-> Map_Provider
```

---

## 2. Technology Stack Evaluation & Architectural Justifications

| Tier | Selected Technology | Architectural Justification | Alternatives Considered & Rejected |
| :--- | :--- | :--- | :--- |
| **Mobile Client** | **React Native + Expo (Managed Workflow, TypeScript)** | Single codebase compiling to native Android and iOS. Expo SDK 52+ provides native background location tasks (`expo-task-manager`), reliable push receivers (`expo-notifications`), and Over-The-Air (OTA) critical bug patches via Expo EAS Update without waiting for Play Store review. | **Flutter:** Strong UI, but JavaScript ecosystem parity with Next.js web application code sharing (types, validation schemas) is lost.<br>**Native Kotlin/Swift:** Dual maintenance overhead unsustainable for MVP pilot. |
| **Web Dashboard** | **Next.js 15 (App Router, React 19, Tailwind CSS, TypeScript)** | Server Components (RSC) verify session permissions before rendering HTML, eliminating client-side flash of unauthorized content. Native streaming SSR provides fast initial paint for complex TOCC fleet views. | **Vite SPA:** Client-side only data fetching exposes API layout and requires heavier client-side bundle hydration on slow school administration networks. |
| **Backend & Database** | **PostgreSQL 16 + Supabase Cloud** | PostgreSQL is the gold standard for relational integrity, foreign key cascades, and temporal queries. Native **Row Level Security (RLS)** pushes authorization into the database kernel, preventing cross-tenant data leakage. | **Custom Node/Express + MongoDB:** Document databases lack ACID transactions necessary for multi-stop student attendance reconciliation; custom backend requires building auth, RLS, and realtime streaming from scratch. |
| **Realtime Telemetry** | **Supabase Realtime (Phoenix Broadcast Channels)** | Uses in-memory WebSocket pub/sub. Decouples 3-second coordinate updates from PostgreSQL WAL write replication, preventing database disk I/O bottlenecks. | **Polling REST API:** Incurs high server load and battery drain.<br>**Dedicated Socket.io Server:** Requires container fleet management, sticky load balancers, and Redis adapter maintenance during MVP. |
| **Mapping & Routing** | **Google Maps SDK (Mobile) + MapLibre GL (Web)** | **Zero View Cost on Mobile:** Google Maps Native SDK for Android/iOS provides unlimited mobile map renders with no per-load fee under Google’s mobile quota. On Web Admin, open-source **MapLibre GL** with vector tiles eliminates web map view billing spikes. | **Google Maps JavaScript API on Web:** Costs \$7 per 1,000 loads; displaying 50 fleet buses continuously refreshed will incur massive operational bills. |
| **Notifications** | **Firebase Cloud Messaging (FCM) + Expo Push Service** | FCM is native to Android (covering 95%+ of Indian devices) with high background delivery reliability. Integrated with Expo Push for unified cross-platform dispatch. | **OneSignal:** High commercial pricing per subscriber for private student alerts; FCM provides direct native control with zero cost. |

---

## 3. Component Communication Protocols

```mermaid
sequenceDiagram
    autonumber
    participant D as Driver Phone (Expo Client)
    participant E as Edge Gateway (/api/v1/telemetry)
    participant RT as Supabase Realtime (WebSocket)
    participant PG as PostgreSQL (trip_live_location)
    participant P as Parent Phone (React Native Map)
    participant TOCC as Admin Fleet Dashboard (Next.js)

    Note over D: Active Trip (Screen Locked)
    D->>E: HTTPS POST (Batched coords + battery + heading)
    Note over E: Validates JWT, Trip Status & Velocity Sanity
    
    par In-Memory WebSocket Broadcast (Latency < 200ms)
        E->>RT: Broadcast to channel `trip:{trip_id}`
        RT-->>P: Deliver coordinates to subscribed parent
        RT-->>TOCC: Deliver coordinates to TOCC fleet listener
    and Hot Cache Database Write
        E->>PG: UPSERT trip_live_location (Single row overwrite)
    end
    
    E-->>D: HTTP 200 OK { synced_until: timestamp }
```

### Protocol Specifications
1. **Transactional Client-to-Backend:**
   * **Protocol:** HTTPS / TLS 1.3
   * **Data Format:** JSON
   * **Authentication:** Bearer JWT in `Authorization` header.
   * **Endpoints:** PostgREST auto-generated REST endpoints + Supabase Edge Functions for complex orchestrations (e.g., student claim, emergency trip cancel).
2. **High-Frequency Telemetry Ingestion:**
   * **Protocol:** HTTPS POST (Keep-Alive enabled, compressed payload)
   * **Endpoint:** `/api/v1/telemetry`
   * **Payload:** Structured JSON batch containing up to 10 points (for handling spotty connectivity flushes).
3. **Live GPS Telemetry Egress (Parent & TOCC):**
   * **Protocol:** WebSockets (WSS via Phoenix Channels)
   * **Channel Topic:** `trip:{trip_id}` for parents; `org:{org_id}:fleet` for school administrators.
   * **Message Shape:** Compact binary or JSON: `{ lat, lng, speed, heading, acc, ts }`.
4. **Asynchronous Event & Push Dispatch:**
   * **Trigger:** PostgreSQL database triggers fire `pg_net` or HTTP webhooks upon critical state changes (e.g., `trip_students.status` updated to `BOARDED`).
   * **Worker:** Edge Function forwards the payload to Firebase Cloud Messaging (FCM) REST v1 API with priority `HIGH`.

---

## 4. File and Document Storage Architecture

SchoolRide utilizes **Supabase Storage** (backed by AWS S3 / Cloudflare) organized into strictly segregated buckets governed by Row Level Security policies.

```mermaid
flowchart LR
    subgraph Storage_Buckets["Supabase Storage Buckets"]
        B1["vehicle-documents (Private / Restricted RLS)"]
        B2["guardian-photos (Private / Restricted RLS)"]
        B3["driver-credentials (Private / Restricted RLS)"]
        B4["public-assets (Public CDN)"]
    end

    subgraph Access_Rules["Security & Access Controls"]
        R1["Only School Admin & Super Admin can read/upload"]
        R2["Only Attendant & Parent of linked student can view"]
        R3["Only School Admin can review driver license / badge"]
        R4["School branding, bus icons, public UI graphics"]
    end

    B1 --- R1
    B2 --- R2
    B3 --- R3
    B4 --- R4
```

### Storage Retention & Access Rules
* **`vehicle-documents`:** Stores vehicle RC, Fitness Certificates, Commercial Permits, and Insurance policies. Files are encrypted at rest. Accessible strictly to authenticated `SCHOOL_ADMIN` and `SUPER_ADMIN`.
* **`guardian-photos`:** Stores photographs of Authorized Pickup Persons for physical custody verification. Pre-signed URLs with a 5-minute time-to-live (TTL) are generated only when an attendant opens a specific student's profile at a stop.
* **`driver-credentials`:** Stores driving licenses and police verification certificates.
* **`public-assets`:** School logos, route polyline caches, and static visual assets served over global CDN.

---

## 5. Deployment & Infrastructure Architecture

```mermaid
flowchart TD
    subgraph Expo_Cloud["Expo Application Services (EAS)"]
        EAS_Build["EAS Build (Android APK / AAB & iOS IPA)"]
        EAS_Update["EAS Update (Instant OTA Javascript Patches)"]
    end

    subgraph Vercel_Platform["Vercel Cloud Platform"]
        V_Prod["Production Environment (schoolride.in)"]
        V_Edge["Edge Middleware (Tenant Subdomain Routing: dps.schoolride.in)"]
        V_Serverless["Node.js Serverless Functions (Next.js SSR & Server Actions)"]
        V_Edge --> V_Serverless
    end

    subgraph Supabase_Cloud["Supabase Managed Cloud Infrastructure"]
        S_LB["Supabase API Gateway & Envoy Proxy"]
        S_Edge["Deno Edge Functions Cluster"]
        S_Realtime["Phoenix Realtime WebSocket Cluster"]
        S_PG["PostgreSQL 16 Primary (High-Performance Compute)"]
        S_Storage["Object Storage Engine (S3-Compatible)"]
        
        S_LB --> S_Edge
        S_LB --> S_Realtime
        S_LB --> S_PG
        S_LB --> S_Storage
    end

    EAS_Build -->|Deploy Binary| Android_PlayStore["Google Play Store (Internal Track)"]
    EAS_Update -->|Push OTA JS Bundle| Driver_App & Parent_App
    V_Serverless --> S_LB
```

### Environments & Infrastructure Sizing (Pilot Stage)
* **Production Domain:** `app.schoolride.in` (Web Admin) and `api.schoolride.in` (Gateway).
* **Vercel Sizing:** Pro tier with automated Git branch deployments, Edge Middleware for tenant resolution.
* **Supabase Sizing:** Pro Tier (Compute size: Small/Medium initially with 8GB RAM, 2 vCPU, point-in-time recovery enabled).
* **Backup Strategy:** Automated daily PostgreSQL logical snapshots + continuous write-ahead log (WAL) archiving providing 7-day Point-in-Time Recovery (PITR).
