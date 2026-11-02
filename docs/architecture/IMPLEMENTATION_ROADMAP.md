# SchoolRide — Phased Implementation Roadmap & Engineering Plan

**Document Version:** 1.0.0  
**Status:** Implementation-Ready Technical Architecture  
**Author:** Principal Software Architect & Technical Program Manager  
**Scope:** Step-by-Step Execution Sequence, Module Dependencies, Testing Gates, and Definitions of Done  

---

## 1. High-Level Engineering Phasing

The implementation sequence follows a strict topological dependency order. High-level infrastructure, security, and data contracts are validated before frontend and mobile user interfaces are constructed.

```mermaid
gantt
    title SchoolRide Pilot Implementation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 0: Foundations
    Monorepo & Shared Types       :p0, 2026-11-03, 4d
    section Phase 1: Database & RLS
    PostgreSQL Schema & Security  :p1, after p0, 6d
    Supabase Auth & Custom JWT    :p1b, after p1, 4d
    section Phase 2: Admin & Ingestion
    Next.js Admin Console Core    :p2, after p1b, 8d
    CSV Validation & Route Builder:p2b, after p2, 6d
    Telemetry Edge Gateway        :p2c, after p1b, 6d
    section Phase 3: Driver Client
    Android Foreground GPS Engine :p3, after p2c, 8d
    Shift PIN Auth & Offline Sync :p3b, after p3, 6d
    section Phase 4: Parent Client
    Parent Live Tracking & Maps   :p4, after p2c, 8d
    FCM Push Notification Pipeline:p4b, after p4, 5d
    section Phase 5: TOCC & Pilot
    TOCC Live Fleet Dashboard     :p5, after p4, 6d
    Simulated Load & Field Pilot  :p6, after p5, 10d
```

---

## 2. Phase-by-Phase Technical Breakdown

### Phase 0: Monorepo Setup, Tooling & Shared Contracts
* **Objective:** Establish the development environment, Turborepo monorepo structure, shared TypeScript contracts, and linting/formatting pipelines.
* **Deliverables:**
  * Root `package.json`, `pnpm-workspace.yaml`, and `turbo.json`.
  * `packages/types`: Shared TypeScript interfaces for all database entities, API payloads, and WebSocket messages.
  * `packages/config`: Shared ESLint, Prettier, and TypeScript base configurations.
* **Testing Requirements:** TypeScript compilation check (`pnpm turbo build`) succeeds across all workspaces with zero type errors.
* **Definition of Done (DoD):** Monorepo builds cleanly; pre-commit git hooks enforce linting and formatting.

---

### Phase 1: Database Schema, RLS Security Core & Supabase Auth
* **Objective:** Deploy normalized PostgreSQL 16 schema, implement kernel-level Row Level Security policies, and configure Supabase Auth.
* **Dependencies:** Phase 0 (Shared Types).
* **Expected Modules / Files:**
  * `packages/supabase/migrations/001_core_schema.sql` (Organizations, Schools, Profiles, Vehicles, Drivers, Routes).
  * `packages/supabase/migrations/002_rls_policies.sql` (Multi-tenant isolation, parent student shielding).
  * `packages/supabase/migrations/003_triggers.sql` (Immutable audit logging, vehicle grounding triggers).
* **Testing Requirements:**
  * Automated pgTAP unit tests verifying that a parent account cannot query unrelated student records via SQL queries.
  * Verification that `audit_logs` rejects `UPDATE` and `DELETE` queries.
* **Definition of Done (DoD):** Migrations apply cleanly to local and staging Supabase instances; all RLS security tests pass.

---

### Phase 2: Administrative Core, Route Builder & Telemetry Ingestion
* **Objective:** Build the Next.js School Admin portal for route creation and student CSV onboarding, alongside the fast telemetry ingestion Edge Function.
* **Dependencies:** Phase 1 (Database & Auth).
* **Expected Modules / Files:**
  * `apps/web/src/app/(dashboard)/routes/page.tsx` (MapLibre interactive stop placer).
  * `apps/web/src/app/(dashboard)/students/import/page.tsx` (Streaming CSV parser and error report generator).
  * `supabase/functions/telemetry/index.ts` (Fast telemetry ingestion, speed sanity validation, Hot Cache upsert, and Realtime pub/sub broadcast).
* **Testing Requirements:**
  * Upload a mock CSV with 500 students; verify valid rows are staged and invalid phone numbers produce a downloadable error spreadsheet.
  * End-to-end integration test: Send mock HTTP POST to `/api/v1/telemetry`; verify WebSocket subscriber receives packet in $<250\text{ms}$.
* **Definition of Done (DoD):** Admin can create a directional route with ordered stops and successfully ingest a student roster; ingestion API validates and broadcasts coordinates.

---

### Phase 3: Driver & Attendant Mobile Client (Android Focus)
* **Objective:** Build the native Android application handling headless foreground GPS tracking, speed-gated lockouts, shift PIN auth, and offline SQLite buffering.
* **Dependencies:** Phase 2 (Telemetry Ingestion API).
* **Expected Modules / Files:**
  * `apps/mobile/src/services/location/foregroundService.ts` (`expo-task-manager` background GPS runner).
  * `apps/mobile/src/services/db/offlineQueue.ts` (Encrypted SQLite FIFO buffer).
  * `apps/mobile/src/app/(driver)/driving.tsx` (Speed-gated lockout screen).
  * `apps/mobile/src/app/(attendant)/roster.tsx` (Student boarding checklist).
* **Testing Requirements:**
  * Device Screen-Lock Test: Start trip, lock screen, walk/drive for 30 minutes; verify coordinates continue streaming without Android OS killing the task.
  * Network Disconnection Test: Turn on Airplane Mode; verify points buffer in SQLite; disable Airplane Mode; verify points flush to backend in chronological order.
* **Definition of Done (DoD):** Driver app successfully tracks vehicle in background with screen locked; attendant can mark students boarded/absent; offline sync recovers seamlessly.

---

### Phase 4: Parent Mobile Client & Push Notification Pipeline
* **Objective:** Deliver the Parent mobile interface for live map tracking, approaching alerts, and self-service student absence reporting.
* **Dependencies:** Phase 3 (Active Driver Telemetry).
* **Expected Modules / Files:**
  * `apps/mobile/src/app/(parent)/live-map.tsx` (Smooth marker interpolation on native Google Maps).
  * `apps/mobile/src/app/(parent)/absence-modal.tsx` (Absence reporting with 30-minute cutoff).
  * `supabase/functions/event-dispatcher/index.ts` (Database webhook forwarding boarding events to FCM).
* **Testing Requirements:**
  * Latency Benchmark: Trigger boarding event; measure time until push notification displays on parent test device (Target: P90 $<5\text{ seconds}$).
  * Stale State Test: Disconnect driver phone; verify parent app transitions marker badge to "Grey Stale" within 60 seconds.
* **Definition of Done (DoD):** Parent can link child, track bus movement smoothly on map, receive boarding push notifications, and submit advance absence notices.

---

### Phase 5: TOCC Live Fleet Operations Dashboard
* **Objective:** Complete the real-time operational command console for school administrators and dispatchers.
* **Dependencies:** Phase 2, 3, 4.
* **Expected Modules / Files:**
  * `apps/web/src/app/(dashboard)/tocc/page.tsx` (Multi-bus live map using MapLibre GL).
  * `apps/web/src/components/tocc/FleetRibbon.tsx` (Active, delayed, disconnected, and unresolved student counters).
  * `apps/web/src/app/api/tocc/emergency-closure/route.ts` (One-click disaster cancellation).
* **Testing Requirements:**
  * Simulate 5 active buses; verify all markers update on TOCC map simultaneously without UI stutter.
  * Trigger emergency closure; verify all active trips transition to `CANCELLED` and parent alerts fire immediately.
* **Definition of Done (DoD):** Admin can monitor entire fleet in real-time, view delayed buses, identify GPS dropouts, and reconcile attendance at trip completion.

---

### Phase 6: Synthetic Load Benchmarking & Single-School Field Pilot
* **Objective:** Perform synthetic load testing of the telemetry ingestion pipeline followed by a live field pilot with 1 school, 3 buses, and 50 parents.
* **Dependencies:** All previous phases.
* **Execution Gates:**
  1. **Synthetic Load Test:** Inject 1,000 requests/minute (simulating 50 buses) into Supabase Edge Function for 1 hour. Verify P95 latency $<300\text{ms}$ and zero database lockups.
  2. **Dry-Run Week:** 3 buses operate empty routes with drivers testing background GPS and battery drain.
  3. **Live Student Pilot:** 10 school days of real morning and afternoon runs with active parent tracking.
* **Definition of Done (DoD):** Pilot successfully completed with $>95\%$ parent satisfaction, zero safety critical incidents, and signed User Acceptance Criteria.
