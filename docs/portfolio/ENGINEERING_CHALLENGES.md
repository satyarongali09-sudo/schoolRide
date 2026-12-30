# SchoolRide — Engineering Challenges & Solutions

This document records genuine engineering challenges encountered while building and hardening SchoolRide, along with the exact solutions implemented in the repository.

---

## 1. Real-Time Location Latency vs. Database Write Overhead
- **Challenge:** Batching GPS fixes before flushing to PostgreSQL caused a `2,903 ms` median Broadcast latency (`6,150 ms` max), and a trailing 15s stale-watchdog callback triggered a `16,465 ms` late Postgres write.
- **Solution (`apps/mobile/src/services/telemetry.service.ts`):**
  - Pre-warmed the Supabase Realtime channel (`prewarmChannel`) when `ActiveTripScreen` mounts.
  - Decoupled ephemeral Realtime Broadcast (`LOCATION_UPDATE` sent immediately over WebSocket) from durable Postgres persistence (flushed on a `>=2.4s` cadence with burst coalescing).
  - Dropped `status.isStale` watchdog ticks and non-fix status updates (`lastRecordedFixKey`), eliminating the `16.5s` trailing write and cutting Broadcast median latency by **37.3%** (`1,821 ms`).

## 2. Dual-Watcher GPS Duplicate Fixes on Android
- **Challenge:** Running both `Location.watchPositionAsync` (foreground) and `SCHOOLRIDE_BG_LOCATION_TASK` (background) simultaneously caused Android's Fused Location Provider to deliver the same GPS fix twice within milliseconds (`16` duplicate Broadcast events in Phase 13).
- **Solution (`apps/mobile/src/services/location.service.ts`):**
  - Added coordinate + timestamp-window deduplication (`lastNativeFix`) in `ingestNativeLocation()` that suppresses identical dual-watcher deliveries within `1500ms`–`2500ms` while preserving genuinely new coordinates and stationary heartbeats.

## 3. Multi-Tenant Data Isolation Without Breaking Operational UX
- **Challenge:** Strict PostgreSQL RLS on `profiles` and `vehicles` prevented cross-school leaks, but also caused Drivers to see `"Bus Attendant"` instead of their colleague's name (`BUG-021`) and Parents to see `"Assigned Bus"` instead of the bus plate (`BUG-029`).
- **Solution (`supabase/migrations/20261225000001_scoped_trip_display_rpcs.sql`):**
  - Preserved strict `profiles` and `vehicles` RLS policies and introduced `get_assigned_trip_display_info(p_trip_id)` (`SECURITY DEFINER`), which verifies trip assignment or guardian linkage before returning only non-sensitive display metadata.

## 4. Honest Hardware GPS Failure & Recovery UX
- **Challenge:** On Android devices with Location Accuracy or GPS disabled, `expo-location` threw raw exceptions (`"Location request failed due to unsatisfied device settings"`), leaving drivers without a recovery path.
- **Solution (`apps/mobile/src/services/location.service.ts`, `permissions.service.ts`, `ActiveTripScreen.tsx`):**
  - Built `classifyLocationFailure()` to map OS errors to actionable recovery cards (`Location Settings` / `App Settings` + `Retry GPS`), paired with `AppState` resume auto-recheck and truthful Header states (`STANDBY` -> `LOCKED ±5m`).

## 5. Offline Basemap & Tile Outage Resilience on Web
- **Challenge:** MapLibre GL on `/institution/routes` rendered a blank yellow canvas whenever `demotiles.maplibre.org` was unreachable or offline (`BUG-033`).
- **Solution (`apps/web/src/app/institution/(portal)/routes/page.tsx`):**
  - Replaced `demotiles` with `buildResilientBasemapStyle()` (OSM raster + local coordinate grid backdrop), `offline`/`online` listeners, `ResizeObserver` `map.resize()`, an honest `basemap-fallback-banner` with `Retry Street Tiles`, and an interactive SVG schematic corridor toggle.

## 6. Offline Cellular Dead Zones & Out-of-Order Packets
- **Challenge:** School buses pass through rural/urban cellular dead zones, causing failed HTTP/DB writes and out-of-order retry arrivals.
- **Solution:** `TelemetryService.flush()` enqueues failed batches into SQLite WAL (`DatabaseService.enqueueTelemetryPoint`), while `trip_live_location` upserts enforce `latestMs >= prevMs` (and server-side ingestion checks `idempotencyKey` + timestamp ordering) so delayed retries never regress the live bus marker.

## 7. Windows `MAX_PATH` (260-Char) Native CMake Build Failure
- **Challenge:** React Native `0.88.2` codegen and autolinking CMake object paths exceeded Windows' 260-character path limit during `assembleRelease` (`BUILD-WIN`).
- **Solution (`apps/mobile/android/app/build.gradle`, `apps/mobile/metro.config.js`):**
  - Configured `buildStagingDirectory = file("C:/cx")` and `shortenAutolinkingCmake` in `build.gradle`, paired with a temporary `subst N:` drive mapping to the repo root during Gradle compilation and clean unmapping afterward.
