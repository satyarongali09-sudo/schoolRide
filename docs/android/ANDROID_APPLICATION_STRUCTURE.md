# SchoolRide Android Application — Application Structure & Navigation Blueprint

**Document ID:** SR-AND-STRUC-003  
**Version:** 1.0.0  
**Target Release:** SchoolRide MVP v1.0 (Android First)  
**Status:** Approved Architectural Blueprint  
**Authors:** Senior React Native Engineer, UX Architect, Principal Mobile Architect  

---

## 1. Complete Directory Structure (`apps/mobile`)

The `apps/mobile` codebase is structured to isolate role domains while sharing atomic UI primitives, platform services, and state stores:

```text
apps/mobile/
├── android/                          # Native Android project (generated via npx expo prebuild)
│   ├── app/
│   │   ├── src/main/
│   │   │   ├── AndroidManifest.xml   # Foreground service, permissions, intent filters
│   │   │   └── java/in/schoolride/app/MainActivity.kt
│   │   └── build.gradle              # Android SDK 34/35, Kotlin 1.9+, Google Maps keys
│   └── build.gradle
├── assets/                           # Static assets, branding, and audio chimes
│   ├── audio/                        # Hands-free driver arrival & departure chimes
│   │   ├── chime_approaching_stop.mp3
│   │   └── chime_emergency_alert.mp3
│   ├── fonts/                        # Inter variable fonts (Display & Tabular numbers)
│   ├── icons/                        # Adaptive Android launcher icons & status SVGs
│   └── splash/                       # High-contrast splash screen assets
├── src/
│   ├── components/                   # Reusable UI component library
│   │   ├── common/                   # Atomic UI components
│   │   │   ├── Avatar.tsx            # Student & driver profile picture avatar
│   │   │   ├── Badge.tsx             # Telemetry & status indicator pill
│   │   │   ├── Button.tsx            # 44x44px minimum touch target button
│   │   │   ├── Card.tsx              # Card container with concentric border radii
│   │   │   ├── Input.tsx             # Validated form input with error feedback
│   │   │   ├── Modal.tsx             # Spring-animated accessible bottom sheet
│   │   │   └── OfflineBanner.tsx     # Persistent amber offline warning banner
│   │   ├── driver/                   # Driver-specific UI components
│   │   │   ├── ChecklistItem.tsx     # Pre-trip inspection checkbox row
│   │   │   ├── DrivingLockoutOverlay.tsx # Speed-gated (>5 km/h) touch blackout guard
│   │   │   ├── RouteProgressHUD.tsx  # Next stop banner with distance and ETA
│   │   │   └── SOSButton.tsx         # Long-press emergency trigger button
│   │   ├── attendant/                # Attendant-specific UI components
│   │   │   ├── StudentRosterRow.tsx  # Single-tap curbside boarding item
│   │   │   ├── HandoverPinInput.tsx  # 4-digit PIN verification keypad
│   │   │   └── NoShowTimerModal.tsx  # 90-second student no-show countdown
│   │   ├── parent/                   # Parent-specific UI components
│   │   │   ├── ChildCarousel.tsx     # Multi-child horizontal profile switcher
│   │   │   ├── StopEtaCard.tsx       # Live ETA, bus speed & distance countdown
│   │   │   ├── TelemetryStatusPill.tsx # Live / Amber / Grey Stale GPS indicator
│   │   │   └── AbsenceFormModal.tsx  # Advance absence date & session picker
│   │   └── maps/                     # Native Google Maps components
│   │       ├── LiveBusMap.tsx        # Hardware-accelerated map container
│   │       ├── InterpolatedMarker.tsx# Smooth 60 FPS rotating vehicle marker
│   │       ├── RoutePolyline.tsx     # Color-coded route path renderer
│   │       └── StopMarker.tsx        # Geofenced stop pins with sequence tags
│   ├── hooks/                        # Custom React hooks
│   │   ├── useAppState.ts            # App foreground/background transition listener
│   │   ├── useNetworkStatus.ts       # NetInfo cellular & Wi-Fi listener
│   │   ├── useThermalMonitor.ts      # Battery temperature & throttle listener
│   │   └── useVibration.ts           # Haptic feedback for curbside taps
│   ├── navigation/                   # Navigation stacks & role guards
│   │   ├── AppNavigator.tsx          # Root navigation router & splash gate
│   │   ├── AuthNavigator.tsx         # Phone OTP & Shift PIN stack
│   │   ├── DriverNavigator.tsx       # Driver operational screen stack
│   │   ├── AttendantNavigator.tsx    # Attendant curbside roster stack
│   │   ├── ParentNavigator.tsx       # Parent tracking & account tabs
│   │   └── RoleSelectScreen.tsx      # Multi-role account resolution gateway
│   ├── screens/                      # Screen views
│   │   ├── auth/                     # Authentication screens
│   │   │   ├── PhoneOtpScreen.tsx    # Mobile number entry & OTP verification
│   │   │   ├── ShiftPinLoginScreen.tsx # Shared device 4-digit PIN login
│   │   │   └── PendingApprovalScreen.tsx # Unverified driver/attendant holding screen
│   │   ├── driver/                   # Driver screens
│   │   │   ├── DriverHomeScreen.tsx  # Daily shift overview & vehicle status
│   │   │   ├── PreTripChecklistScreen.tsx # Safety inspection checklist
│   │   │   ├── ActiveTripScreen.tsx  # Headless driving screen & HUD
│   │   │   ├── IncidentReportScreen.tsx # Breakdown & delay reporting
│   │   │   └── TripSummaryScreen.tsx # Shift closeout & mileage summary
│   │   ├── attendant/                # Attendant screens
│   │   │   ├── AttendantHomeScreen.tsx # Assigned vehicle & active route view
│   │   │   ├── StopRosterScreen.tsx  # Ordered student boarding checklist
│   │   │   ├── TemporaryHandoverModal.tsx # Single-use PIN verification
│   │   │   └── AttendanceExceptionScreen.tsx # Unresolved student dispute logger
│   │   ├── parent/                   # Parent screens
│   │   │   ├── ParentHomeScreen.tsx  # Multi-child summary & daily trip status
│   │   │   ├── LiveTrackingScreen.tsx # Native live bus map & ETA
│   │   │   ├── AbsenceManagementScreen.tsx # Advance absence request form
│   │   │   ├── AuthorizedGuardiansScreen.tsx # Approved pickup persons directory
│   │   │   └── ParentSupportScreen.tsx # School dispatch contact & helpdesk
│   │   └── shared/                   # Shared screens
│   │       ├── ProfileScreen.tsx     # User profile & phone verification
│   │       ├── NotificationCenterScreen.tsx # In-app notification history
│   │       └── SettingsScreen.tsx    # Language, theme & notification preferences
│   ├── services/                     # Native & platform services
│   │   ├── api/                      # Supabase client & Axios HTTP wrappers
│   │   │   ├── client.ts             # Authenticated Supabase PostgREST client
│   │   │   ├── telemetry.api.ts      # Batch telemetry transmission endpoint
│   │   │   ├── trips.api.ts          # Trip lifecycle & assignment endpoints
│   │   │   └── attendance.api.ts     # Boarding & drop-off mutation endpoints
│   │   ├── db/                       # Local SQLite persistence
│   │   │   ├── database.ts           # SQLite connection pool & migrations
│   │   │   ├── telemetryQueue.repo.ts # FIFO telemetry buffer repository
│   │   │   └── attendanceQueue.repo.ts # FIFO attendance events repository
│   │   ├── location/                 # Background GPS & foreground service
│   │   │   ├── foregroundService.ts  # Expo TaskManager background runner
│   │   │   ├── locationFilter.ts     # Speed, accuracy, and Kalman filter
│   │   │   └── geofenceEngine.ts     # Stop radius entry/exit detection
│   │   ├── notifications/            # Push notifications & FCM
│   │   │   ├── pushHandler.ts        # Expo Notifications foreground/background handler
│   │   │   └── channels.ts           # Android notification channel definitions
│   │   └── speech/                   # Audio & TTS announcements
│   │       └── audioPrompts.ts       # Hands-free audio cues for driver
│   ├── store/                        # Zustand reactive state stores
│   │   ├── useAuthStore.ts           # Active JWT, user profile, institution, roles
│   │   ├── useTripStore.ts           # Active trip ID, route stops, student roster
│   │   ├── useParentStore.ts         # Selected child, live vehicle telemetry, ETA
│   │   └── useSyncStore.ts           # Local queue length & sync engine status
│   ├── theme/                        # Design tokens & styling
│   │   ├── colors.ts                 # Neutral slate palette & 10% semantic accents
│   │   ├── typography.ts             # Fluid clamp typography & tabular numerals
│   │   ├── spacing.ts                # 4px grid spacing tokens
│   │   └── radii.ts                  # Concentric border radii tokens
│   ├── types/                        # Local TypeScript interfaces & mappings
│   │   └── navigation.types.ts       # React Navigation typed param lists
│   └── utils/                        # Pure utility functions
│       ├── distance.ts               # Haversine distance & bearing calculations
│       ├── slerp.ts                  # Spherical linear coordinate interpolation
│       └── formatters.ts             # Indian phone, time & date formatters
├── app.json                          # Expo configuration, plugins, Android permissions
├── index.ts                          # Application native entry point (registerRootComponent)
├── package.json                      # Workspace dependencies & build scripts
└── tsconfig.json                     # Strict TypeScript compiler options
```

---

## 2. Navigation Topology & Route Guards

The application implements a **State-Driven Dynamic Navigation Stack**. The active user role determines which sub-navigator is mounted:

```mermaid
flowchart TD
    AppEntry["App.tsx Entry Point"] --> InitCheck{"Session Exists in KeyStore?"}
    
    InitCheck -->|No| AuthStack["Auth Navigator"]
    InitCheck -->|Yes| ValidateToken{"Validate JWT & Claims"}
    
    ValidateToken -->|Invalid / Expired| AuthStack
    ValidateToken -->|Valid| RoleResolve{"Resolve user_roles"}
    
    AuthStack --> PhoneLogin["Phone OTP Screen"]
    PhoneLogin --> VerifyOTP["Verify OTP Code"]
    VerifyOTP --> RoleResolve
    
    AuthStack --> ShiftPIN["Driver Shift PIN Screen"]
    ShiftPIN --> RoleResolve

    RoleResolve -->|Role Count > 1| RoleSelect["Role Selection Screen"]
    RoleSelect --> MountRole["Mount Selected Role Stack"]
    
    RoleResolve -->|Single Role: DRIVER| DriverStack["Driver Navigator"]
    RoleResolve -->|Single Role: ATTENDANT| AttendantStack["Attendant Navigator"]
    RoleResolve -->|Single Role: PARENT| ParentStack["Parent Navigator"]
    RoleResolve -->|Role Unapproved| PendingStack["Pending Approval Screen"]

    subgraph Driver_Stack["Driver Navigator Stack"]
        DriverHome["Driver Home"] --> PreTrip["Pre-Trip Checklist"]
        PreTrip --> ActiveTrip["Active Trip (Speed-Locked)"]
        ActiveTrip --> Breakdown["Incident / Breakdown"]
        ActiveTrip --> TripSummary["Trip Summary Closeout"]
    end

    subgraph Attendant_Stack["Attendant Navigator Stack"]
        AttendantHome["Attendant Home"] --> ActiveRoster["Curbside Stop Roster"]
        ActiveRoster --> HandoverPIN["Single-Use PIN Handover"]
        ActiveRoster --> ExceptionScreen["Dispute Logger"]
    end

    subgraph Parent_Stack["Parent Navigator Tabs"]
        ParentHome["Home Summary"]
        ParentLive["Live Map Tracking"]
        ParentAbsence["Absence Management"]
        ParentGuardians["Authorized Pickups"]
    end
```

---

## 3. Application Entry Lifecycle (`App.tsx` & Root Providers)

```mermaid
sequenceDiagram
    autonumber
    participant Native as Android OS
    participant App as App.tsx Root
    participant Secure as SecureStore (KeyStore)
    participant AuthStore as useAuthStore
    participant DB as SQLite DB
    participant Nav as AppNavigator

    Native->>App: Launch SchoolRide Native Activity
    App->>App: Mount ErrorBoundary & ThemeProvider
    App->>DB: Initialize SQLite Connection Pool (WAL Mode)
    App->>Secure: Read refreshToken & activeRole
    
    alt Valid Session Found
        Secure-->>AuthStore: Hydrate User Profile & JWT
        App->>AuthStore: Fetch Updated Claims via Supabase
        AuthStore-->>Nav: Transition to Authenticated Role Stack
    else No Session / Expired
        App->>Nav: Transition to AuthNavigator (Phone OTP)
    end
    App->>App: Hide Native Splash Screen (SplashScreen.hideAsync)
```

### Root Provider Composition Order
To ensure proper context hydration, root providers are composed in strict topological order:
1. `SafeAreaProvider` (Handles Android dynamic display cutouts and navigation bars).
2. `QueryClientProvider` (TanStack React Query client with 5-minute cache GC).
3. `ThemeProvider` (High-contrast neutral slate theme tokens).
4. `NavigationContainer` (React Navigation container with deep-linking configuration).
5. `OfflineBanner` (Global network status listener mounted atop all screens).

---

## 4. State Management Architecture (Zustand Stores)

Three discrete Zustand stores manage application state, ensuring high-frequency updates from background GPS tasks do not cause unnecessary re-renders of unrelated UI components:

```mermaid
flowchart LR
    subgraph Stores["Zustand Store Decoupling"]
        AuthStore["1. useAuthStore"]
        TripStore["2. useTripStore"]
        ParentStore["3. useParentStore"]
        SyncStore["4. useSyncStore"]
    end

    subgraph AuthScope["Auth Store Responsibilities"]
        A1["JWT Access Token & Refresh Token"]
        A2["Profile: ID, Phone, Full Name"]
        A3["Assigned Roles: DRIVER, PARENT, ATTENDANT"]
        A4["Active Operating Role"]
    end

    subgraph TripScope["Trip Store Responsibilities (Driver / Attendant)"]
        T1["Active Trip ID & Route ID"]
        T2["Ordered Route Stops & Coordinates"]
        T3["Student Manifest & Boarding Statuses"]
        T4["Vehicle ID & License Plate"]
        T5["Pre-Trip Safety Inspection State"]
    end

    subgraph ParentScope["Parent Store Responsibilities"]
        P1["Linked Children Array"]
        P2["Active Selected Child ID"]
        P3["Live Vehicle Fix (Lat, Lng, Speed, Heading)"]
        P4["Telemetry Connection Health (Live/Amber/Grey)"]
        P5["Calculated Arrival ETA Minutes"]
    end

    AuthStore --- AuthScope
    TripStore --- TripScope
    ParentStore --- ParentScope
```

---

## 5. UI Component Architecture & Design Tokens

SchoolRide adheres to the **10% Semantic Accent Rule**:
* **90% Structural Neutrals:** Deep slate backgrounds (`#090D16`), card surfaces (`#111827`), borders (`#1F2937`), and crisp readable text (`#F9FAFB`).
* **10% Intentional Semantic Accents:** 
  * Primary Action: Amber (`#F59E0B`) — Reflects commercial school bus identity.
  * Safety / Live Success: Emerald (`#10B981`) — Confirms verified boarding & live GPS.
  * Caution / Warning: Amber-Orange (`#F97316`) — Signal jitter & speed lockout.
  * Critical Alert: Crimson (`#EF4444`) — Breakdown, emergency SOS, and missed child.

### Concentric Border Radii
Outer containers and inner elements maintain mathematical harmony:
$$\text{Outer Radius} = \text{Inner Radius} + \text{Padding}$$
* Card Outer: `16px` (`rounded-2xl`)
* Inner Button / Pill: `10px` (`rounded-lg`)
* Container Padding: `6px`

### Touch Target Ergonomics
* Minimum interactive touch target: **$48\text{px} \times 48\text{px}$** (exceeds WCAG 2.2 AA standard of $44\text{px}$).
* Driver & Attendant buttons: Minimum height **$56\text{px}$** with tactile press scale feedback (`transform: [{ scale: 0.97 }]`).
