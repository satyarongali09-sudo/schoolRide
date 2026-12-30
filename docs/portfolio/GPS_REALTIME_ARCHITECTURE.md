# SchoolRide — GPS & Realtime Architecture

## 1. Permission & Hardware GPS Acquisition

SchoolRide requests location permissions **only for the `DRIVER` role** when starting a trip (`LocationService.requestDriverTrackingPermissions()`):
1. Requests foreground `ACCESS_FINE_LOCATION` and rejects `coarse` (~2 km) accuracy (`APPROXIMATE_ONLY`), because 80m bus-stop geofences require precise coordinates.
2. Requests background `ACCESS_BACKGROUND_LOCATION` (`SCHOOLRIDE_BG_LOCATION_TASK`) so tracking continues if the screen locks or the driver switches apps.
3. On failure, `classifyLocationFailure()` maps OS exceptions into structured states (`HIGH_ACCURACY_SETTINGS_NEEDED`, `LOCATION_SERVICES_DISABLED`, `APPROXIMATE_ONLY`, `PERMISSION_DENIED`, `GPS_UNAVAILABLE`) and presents an actionable **GPS Recovery Card** (`Location Settings` / `Open App Settings` + `Retry GPS`).
4. **Honesty Invariant:** SchoolRide never fabricates coordinates when hardware GPS is unavailable. Header status stays `STANDBY`, `ACQUIRING`, `WEAK GPS`, or `SIGNAL LOST` until a real fix arrives (`LOCKED ±Xm`).

---

## 2. Foreground, Background & Adaptive Sampling

- **Dual-Watcher Deduplication (Phase 14):** Because Android's Fused Location Provider can deliver the same fix to both `watchPositionAsync` (foreground) and `SCHOOLRIDE_BG_LOCATION_TASK` (background) within milliseconds, `LocationService.ingestNativeLocation()` tracks `lastNativeFix` (`lat`, `lng`, `timestampMs`, `receivedWallMs`) and deduplicates identical dual-watcher deliveries within a `1500ms`–`2500ms` window without dropping genuinely new fixes.
- **Adaptive Sampling (`AdaptiveSampler`):**
  - `CRUISING` (`>=15 km/h`): `3s` / `15m`
  - `CONGESTED` (`3–14 km/h`): `6s` / `10m`
  - `STATIONARY` (`<3 km/h`): throttled polling
  - `THERMAL_THROTTLE`: `10s` at `>=44°C` (`WARNING`), `20s` at `>=48°C` (`CRITICAL`)
- **Anti-Spoofing:** Rejects mocked locations in release builds, out-of-bounds coordinates, impossible speeds (`>110 km/h`), and teleport accelerations.

---

## 3. Telemetry, Realtime & Offline Recovery

- **Channel Pre-Warming:** `TelemetryService.prewarmChannel(tripId)` joins `trip:{tripId}` as soon as `ActiveTripScreen` mounts, eliminating the ~1.5s WebSocket join penalty on the first fix.
- **Dual-Path Delivery:**
  1. **Immediate Broadcast:** Streams `LOCATION_UPDATE` (~180B frame) over the open Phoenix WebSocket immediately.
  2. **Adaptive Postgres Flush:** Upserts `trip_live_location` (with out-of-order timestamp guard) and inserts `trip_location_logs` on a `>=2.4s` cadence while coalescing rapid `<2.4s` bursts.
- **Offline SQLite WAL Queue (`DatabaseService`):** If cellular connectivity drops, `TelemetryService.flush()` durably enqueues every unsent point into SQLite WAL FIFO storage and drains automatically upon reconnection.

---

## 4. Parent Map Updates & Stale Handling

- `ParentService` subscribes to `trip:{tripId}` using a **unique channel per subscriber** (`BUG-027` fix), deduplicates incoming fixes, and renders smooth bus markers in `SchoolBusLiveMap.tsx` (Leaflet WebView with `48×48` accessible markers and XSS-escaped popups).
- **15-Second Staleness Watchdog:** If no fresh fix arrives within 15 seconds, `isStale` triggers: the UI clearly marks the GPS signal as `STALE` and hides outdated speed/ETA numbers (`BUG-032` fix) rather than displaying misleading `LIVE` data.

---

## 5. Performance Measurements (Phase 13 Benchmark)

Measured on Android Emulator (`Medium_Phone_API_37.0`) against hosted Supabase Realtime (`20` sequential fixes at `4.5s` cadence + `18s` post-run watchdog check):

| Metric | Phase 12 Baseline | Phase 13 Rebuilt APK |
|---|---:|---:|
| **Unique Points Delivered (Broadcast)** | `20 / 20` (0 dropped) | **`20 / 20`** (0 dropped) |
| **Broadcast Median Latency** | `2,903 ms` | **`1,821 ms`** (-37.3%) |
| **Broadcast P95 Latency** | `4,222 ms` | **`2,672 ms`** (-36.7%) |
| **Broadcast Max Latency** | `6,150 ms` | **`2,973 ms`** (-51.7%) |
| **Postgres Max Latency (Stale Spike)** | `16,465 ms` | **`5,541 ms`** (-66.3%) |
| **Trailing Stale-Watchdog Writes** | `1` | **`0`** (Eliminated) |
| **Realtime Reconnect Recovery** | Not measured | **`true`** (`resubscribedCleanly` + post-reconnect fix) |
| **Anonymous Read Isolation (`ANON_READ_ROWS`)** | `0` | **`0`** |

*Note: Phase 13 recorded `16` Broadcast / `8` Postgres duplicate events caused by simultaneous foreground + background Fused Location callbacks; Phase 14 added coordinate+timestamp-window deduplication in `LocationService.ingestNativeLocation()` (unit-verified; see `PHASE_14_PORTFOLIO_READINESS_REPORT.md` for post-rebuild status).*
