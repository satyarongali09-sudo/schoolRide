# SchoolRide — Testing & Quality Assurance

## 1. Automated Test Suite Summary

All automated checks run via Node's native test runner (`node:test`), Turborepo, and PGlite (`@electric-sql/pglite`) without requiring Docker or touching hosted production:

| Suite | Command | Count | Scope |
|---|---|---:|---|
| **TypeScript Typecheck** | `npm run typecheck` | `6 / 6` tasks | `@schoolride/types`, `@schoolride/validators`, `@schoolride/mobile`, `@schoolride/web` |
| **Database & RLS Security** | `npm run test:db` | `48 / 48` (6 suites) | Auth triggers, schema constraints, vehicle grounding trigger, multi-tenant RLS, `SEC-001` (`9/9`) |
| **Application & Domain Suites** | `npm run test:suites` | `130 / 130` (30 suites) | Domain services, 6-sheet engine, API `SEC-002` auth, telemetry idempotency, mobile regressions (`BUG-034`, `GPS-01`, `A11Y-01`, Phase 14 dual-watcher dedup) |
| **Two-School E2E Simulation** | `node --test tests/e2e/phase12-school-simulation.test.mjs` | `8 / 8` | School A vs School B isolation, Workflows A–F across all 7 roles |
| **Portfolio Demo 6-Step E2E** | `node --test tests/e2e/phase14-portfolio-demo.test.mjs` | `7 / 7` | Idempotent `seed_portfolio_demo.sql` + 6-step Admin/Dispatcher/Driver/Parent/Attendant journey |
| **Web ESLint** | `npm --workspace=@schoolride/web run lint` | `0` errors, `0` warnings | Fixed remaining `react-hooks/exhaustive-deps` warnings in `routes/page.tsx` |
| **Web Production Build** | `npm --workspace=@schoolride/web run build` | `32 / 32` routes | Full Next.js 15 production compilation |

---

## 2. Phase Progression (Phases 11–14)

- **Phase 11–12:** Identified and fixed cross-cutting security (`SEC-001`, `SEC-002`), phone masking (`BUG-034`), MapLibre blank canvas (`BUG-033`), accessibility (`A11Y-01`), and GPS recovery UX (`GPS-01`); established 20-point GPS latency baseline (`2,903 ms` median Broadcast, `16,465 ms` trailing Postgres spike).
- **Phase 13:** Remediated `BUG-033`, `BUG-034`, `A11Y-01`, `GPS-01`, `SEC-002` (`29/29` live HTTP checks), and Telemetry latency (`1,821 ms` median Broadcast, `0` trailing stale-watchdog writes, `0` crashes/ANRs on Android Emulator `Medium_Phone_API_37.0`).
- **Phase 14 (Current):** Added dual-watcher GPS coordinate+timestamp-window deduplication in `LocationService.ingestNativeLocation()`, eliminated the remaining `2` ESLint warnings in `routes/page.tsx`, created and verified `supabase/seed_portfolio_demo.sql` + `phase14-portfolio-demo.test.mjs`, audited all 9 institutional web routes at `1440×900` and `375×812` (`0px` horizontal overflow, `0` uncaught page errors), and rebuilt/verified the universal Android QA APK.

---

## 3. Emulator vs. Physical-Device Validation

> [!IMPORTANT]
> Emulator testing is **not** a substitute for physical-device field testing.

- **Verified on Android Emulator (`Medium_Phone_API_37.0`, API 37, `1080×2400`):**
  - APK installation, cold start, role login, font scaling (`1.0x`, `1.3x`, `1.5x`), `A11Y-01` (`>=48dp` targets & TalkBack labels), `BUG-034` phone masking, `GPS-01` recovery card, 20-point live GPS streaming, and `0` crashes/ANRs.
- **Not Tested (Physical Device Required):**
  - `adb devices -l` had `0` physical Android devices connected.
  - Real GNSS cold-fix accuracy, cellular-only / Wi-Fi↔LTE handoff, OEM battery saver / Doze survival, 15-minute screen-locked drive, and real remote FCM push delivery remain pending physical hardware and Firebase credentials.
