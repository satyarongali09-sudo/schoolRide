# SchoolRide — Mobile & Web Application Structural Blueprint

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Frontend Architect & Mobile Lead  
**Scope:** Client Codebases, Navigation Topology, Directory Structures, Offline State Management, and UI Component Boundaries  

---

## 1. Client Responsibility & Boundary Matrix

| Functional Module | Mobile Application (Expo) | Web Application (Next.js 15) | Architectural Justification |
| :--- | :---: | :---: | :--- |
| **Driver Headless GPS Beaconing** | **EXCLUSIVE** | NONE | Requires native Android background location services and hardware sensor access. |
| **Attendant Student Boarding Checklist** | **EXCLUSIVE** | NONE | Mobile touch interface optimized for standing conductors at curbside stops. |
| **Parent Live Map & Approaching Alerts** | **PRIMARY** | View-Only Fallback | Parents track on-the-go via smartphones; push notifications require native mobile OS receivers. |
| **TOCC Real-Time Live Fleet Map** | View-Only Summary | **PRIMARY** | Dispatchers monitor 20+ buses simultaneously on large desktop monitors. |
| **Route & Stop Interactive Map Builder** | NONE | **EXCLUSIVE** | Complex multi-stop polygon snapping and sequencing requires high-precision desktop cursor UI. |
| **Bulk CSV/Excel Student Data Import** | NONE | **EXCLUSIVE** | High-volume file parsing, validation error report downloads, and database batch staging. |
| **Vehicle Document & Compliance Vault** | NONE | **EXCLUSIVE** | Administrative scanning, PDF previewing, and document expiry management. |
| **Platform Super-Admin Governance** | NONE | **EXCLUSIVE** | Multi-tenant organization provisioning and subscription lifecycle management. |

---

## 2. Mobile Application Architecture (React Native + Expo)

```mermaid
flowchart TD
    subgraph Mobile_App_Structure["Expo Managed Workflow (Single Universal Binary)"]
        direction TB
        App_Entry["App.tsx / _layout.tsx (Role-Gated Routing)"]
        
        subgraph Auth_Stack["1. Authentication Stack"]
            Phone_Login["Phone OTP Screen"]
            Driver_PIN["Driver Shift PIN Check-In Screen"]
        end
        
        subgraph Driver_Stack["2. Driver Operational Stack"]
            PreTrip_Screen["Pre-Trip Safety Checklist"]
            Driving_Screen["Headless Driving Screen (Speed-Gated Lockout)"]
            Breakdown_Modal["Emergency / Breakdown Report Modal"]
        end
        
        subgraph Attendant_Stack["3. Attendant Operational Stack"]
            Trip_Selector["Active Route Stop Checklist"]
            Student_Row["Student Boarding Row (Boarded / Absent / Handover)"]
            Handover_PIN_Modal["Custody Handover PIN Verification"]
        end
        
        subgraph Parent_Stack["4. Parent Guardian Stack"]
            Child_Switcher["Multi-Child Header Carousel"]
            Live_Map["Interactive Bus Live Tracking Map"]
            Absence_Modal["Self-Service Absence Reporting Modal"]
            Authorized_Pickups["Manage Authorized Guardians Screen"]
        end
        
        App_Entry --> Auth_Stack
        App_Entry --> Driver_Stack
        App_Entry --> Attendant_Stack
        App_Entry --> Parent_Stack
    end
```

### 2.1 Directory Structure (`apps/mobile`)
```text
apps/mobile/
├── src/
│   ├── app/                      # Expo Router navigation layout
│   │   ├── (auth)/               # Phone OTP & PIN login routes
│   │   ├── (driver)/             # Driver screens: pre-trip, driving lockout
│   │   ├── (attendant)/          # Attendant screens: student stop roster
│   │   ├── (parent)/             # Parent screens: live tracking, absence
│   │   └── _layout.tsx           # Global role-based route guard
│   ├── components/               # Atomic reusable UI components
│   │   ├── maps/                 # Native Google Maps wrapper & interpolated markers
│   │   ├── ui/                   # High-contrast buttons, badges, status pills
│   │   └── speed-lock/           # Speed-gated interaction lockout overlay
│   ├── services/                 # Native hardware & background modules
│   │   ├── location/             # expo-location task manager & foreground service
│   │   ├── notifications/        # expo-notifications push registration & handler
│   │   └── db/                   # Local SQLite offline queue (expo-sqlite)
│   ├── store/                    # State management (Zustand)
│   │   ├── useAuthStore.ts       # Active user profile, JWT, and role state
│   │   ├── useTripStore.ts       # Active trip state, offline buffer counter
│   │   └── useParentStore.ts     # Active child ID, live vehicle coordinates
│   └── lib/                      # Supabase client, API axios client, date utils
```

### 2.2 Client State Architecture & Offline Persistence
* **Remote Server State:** Managed via **TanStack React Query** with aggressive stale times (5 minutes for student profiles, 10 seconds for trip status).
* **High-Frequency Coordinate State:** Streamed directly into a lightweight **Zustand store** to prevent unnecessary re-rendering of non-map UI components.
* **Offline Telemetry Buffer:** Local **SQLite** database (`expo-sqlite`) structured as an append-only FIFO queue. Automatically syncs with backend upon network re-establishment.

---

## 3. Web Application Architecture (Next.js 15 App Router)

```mermaid
flowchart TD
    subgraph Web_App_Structure["Next.js 15 Web Application (app.schoolride.in)"]
        direction TB
        
        subgraph Server_Boundary["React Server Components (RSC) - Security & Data Layer"]
            RSC_Middleware["Middleware: Tenant Domain Resolution & JWT Auth Check"]
            RSC_Layout["Admin Layout: Organization & Campus Fetching via Supabase Service Client"]
        end
        
        subgraph Client_Boundary["Client Components ('use client') - Interactive Command Tier"]
            TOCC_Map["Live TOCC Fleet Map (MapLibre GL Vector Engine)"]
            Route_Editor["Interactive Route Stop Placer & Road Polyline Snapper"]
            CSV_Worker["Streaming CSV Parser & Client Validation Engine"]
            Realtime_Listener["Supabase Realtime WebSocket Connection"]
        end
        
        RSC_Middleware --> RSC_Layout
        RSC_Layout --> TOCC_Map
        RSC_Layout --> Route_Editor
        RSC_Layout --> CSV_Worker
        Realtime_Listener --> TOCC_Map
    end
```

### 3.1 Directory Structure (`apps/web`)
```text
apps/web/
├── src/
│   ├── app/
│   │   ├── (auth)/               # Admin login, password reset
│   │   ├── (dashboard)/          # Authenticated School Admin portal
│   │   │   ├── tocc/             # Transport Operations Control Centre (Live Map)
│   │   │   ├── routes/           # Interactive route creator & stop sequencer
│   │   │   ├── students/         # Student master roster & CSV bulk import
│   │   │   ├── fleet/            # Vehicles, RTO documents, maintenance locks
│   │   │   ├── drivers/          # Driver & attendant credentials, shift PINs
│   │   │   └── reports/          # On-time performance, boarding audit logs
│   │   ├── (superadmin)/         # Multi-tenant platform owner console
│   │   │   ├── organizations/    # Organization onboarding & campus setups
│   │   │   └── subscriptions/    # Billing quotas and license tiers
│   │   └── layout.tsx            # Root layout with Tailwind CSS & fonts
│   ├── components/
│   │   ├── tocc/                 # Live fleet ribbon, exception cards, delayed buses
│   │   ├── maplibre/             # WebGL map container, vector tile styles
│   │   └── forms/                # Validated form components (React Hook Form + Zod)
│   ├── lib/
│   │   ├── supabase/             # Server client (cookies), browser client
│   │   └── csv/                  # PapaParse streaming parser & validation rules
│   └── middleware.ts             # Subdomain tenant routing & role validation
```

---

## 4. UI Error Handling, Loading & Fallback States

```mermaid
stateDiagram-v2
    [*] --> Loading_Skeleton: Initial Component Hydration
    Loading_Skeleton --> Operational_View: Data Loaded Successfully
    Loading_Skeleton --> Error_Fallback: Network / API Failure
    
    state Operational_View {
        [*] --> Online_Realtime: WebSocket Connected
        Online_Realtime --> Reconnecting_Stale: Packet Dropped > 30s
        Reconnecting_Stale --> Online_Realtime: Telemetry Resumed
    }
    
    state Error_Fallback {
        [*] --> Retry_Action: User Taps "Retry Connection"
    }
```

1. **Map Loading Skeleton:** Displays a shimmering localized geographic bounding box while vector map styles and route polylines are fetched from CDN.
2. **Offline Visual Indicators:** A non-intrusive amber banner appears across the top of both mobile and web apps if internet connectivity drops, confirming: *"Operating offline — actions buffered locally"*.
3. **Graceful Error Boundaries:** Isolated React Error Boundaries wrap each operational card in the TOCC console. A rendering failure in the "Delayed Buses" card never crashes the primary "Live Fleet Map".
