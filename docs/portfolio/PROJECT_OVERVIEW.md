# SchoolRide — Project Overview

**Platform:** SchoolRide (TRANSORA Institutional Mobility Platform)  
**Domain:** Multi-Tenant School & College Transportation Management, Live GPS Telemetry & Student Custody Platform  
**Status:** Portfolio & Recruiter Review Ready (Verified locally and on Android Emulator; hosted production security migrations & physical-device field testing pending human authorization)

---

## 1. What Is SchoolRide?

SchoolRide is a full-stack institutional mobility and child-safety platform built as a TypeScript monorepo. It connects a **Next.js 15 Institutional Control Centre** (`apps/web`) with a **React Native / Expo Android Application** (`apps/mobile`, `in.schoolride.app`) through a shared domain contract (`@schoolride/types`) and validation layer (`@schoolride/validators`), backed by **Supabase** (PostgreSQL, Row Level Security, Authentication, and Realtime).

---

## 2. The Problem It Solves

Institutional school transport in India and emerging markets faces four recurring operational and safety gaps:

1. **Zero Real-Time Visibility for Parents:** Parents wait at curbside stops without knowing whether a bus is delayed, approaching, or stalled, leading to missed pickups or unsafe roadside waiting.
2. **Unverified Student Custody Handover:** Paper registers cannot prove *when*, *where*, or *to whom* a child was released, nor can they prevent a trip from closing while a student is still marked onboard.
3. **Disconnected Fleet Compliance:** Vehicles with expired Fitness Certificates or Insurance continue operating because spreadsheets are disconnected from daily trip dispatch.
4. **Cross-Tenant Data Exposure Risks:** Multi-school platforms must guarantee that parents, drivers, and administrators from School A can never access student records or live bus coordinates from School B.

---

## 3. Who Uses SchoolRide?

SchoolRide implements **seven distinct operational roles** across its web and mobile interfaces (no Teacher role is invented or used):

| Role | Primary Surface | Core Responsibilities |
|---|---|---|
| **Super Admin** | Web (`/admin/review-queue`) | Reviews, approves, or rejects new school/college onboarding registrations |
| **Organization Admin** | Web (`/institution/*`) | Oversees multi-campus institutional governance and compliance |
| **School Admin** | Web (`/institution/*`) | Manages students, SRT claim tokens, fleet compliance, drivers, and 6-sheet bulk imports |
| **Dispatcher** | Web (`/institution/routes`, `/routes/assign`, `/dashboard`) | Builds GIS routes and geofenced stops, assigns buses/drivers, dispatches trips, monitors live status |
| **Driver** | Android (`in.schoolride.app`) | Completes pre-trip safety checklist, runs hardware GPS foreground service, receives speed lockout (>15 km/h) |
| **Attendant** | Android (`in.schoolride.app`) | Manages curbside boarding roster, marks `BOARDED` / `DROPPED` / `NO_SHOW`, verifies 4-digit handover PIN |
| **Parent** | Android (`in.schoolride.app`) | Claims child via `SRT-*` token, tracks live bus on map with ETA, views custody status & alerts |

---

## 4. Key Capabilities

- **Live GPS & Sub-2s Realtime Broadcast:** Driver Android foreground service streams hardware GPS fixes over Supabase Realtime Phoenix Broadcast channels (`trip:{tripId}`) with adaptive speed-based sampling, dual-watcher deduplication, and SQLite WAL offline buffering.
- **Honest GPS & Stale-State Telemetry:** The mobile app never fabricates coordinates during hardware GPS failures; it surfaces actionable recovery states (`STANDBY`, `ACQUIRING`, `WEAK GPS`, `SIGNAL LOST`, `LOCKED`) and hides stale speed/ETA metrics after 15s without a fix.
- **Statutory Fleet Grounding:** Database triggers and domain services automatically ground vehicles when Fitness Certificates or Insurance documents expire, blocking trip dispatch.
- **Child-Safety Trip Reconciliation:** Trips cannot be marked `COMPLETED` while any student remains in `BOARDED` status, and custody release supports 4-digit Handover PIN verification with 3-attempt lockout.
- **6-in-1 Interactive Sheet Data Hub:** Web admins can import `.csv`, `.tsv`, or `.xlsx`/`.xls` files, paste directly from Excel/Google Sheets, edit cells inline, and auto-generate `SRT-*` Parent App claim tokens.
- **Resilient GIS Route & Stop Builder:** MapLibre GL route editor with draggable stop markers, circular geofences, morning/afternoon mirror reversal, and an interactive SVG schematic corridor fallback when street tiles are offline or blocked.

---

## 5. Current Development Status

SchoolRide is **not** deployed to live production schools. It is a **fully implemented, tested, and demonstrable engineering project** validated across:
- **186+ automated tests** (PostgreSQL/PGlite RLS & triggers, domain services, API security, mobile regressions, and end-to-end multi-school simulations).
- **Next.js 15 production web build** (32 routes, 0 lint errors/warnings, 0 TypeScript errors).
- **Universal Android QA APK** (`arm64-v8a` + `x86_64`) verified on Android Emulator (`Medium_Phone_API_37.0`) with `0` crashes/ANRs.

Hosted production database migrations (`SEC-001` & scoped display RPCs), Firebase FCM credentials (`google-services.json`), production release signing keystore, and physical-device RF/GNSS field testing remain gated behind human approval.
