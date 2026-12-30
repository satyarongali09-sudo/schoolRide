/**
 * PHASE 13 — Workstream D: Comparable 20-Point Real Driver -> Android Location -> Supabase -> Realtime -> Parent Benchmark
 * - Apples-to-apples comparison against Phase 12 (20 urban points, 4.5s cadence, ~28 km/h).
 * - Waits 18s after point #20 (>15s stale watchdog) to verify zero trailing stale-timer duplicate writes.
 * - Reports min/median/p95/max, dropped count, duplicate count, DB persistence, broadcast delivery, and channel reconnect.
 * - Never prints or stores credentials, tokens, or secrets.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createClient } = require(path.resolve('node_modules/@supabase/supabase-js'));

const ADB = 'C:\\Users\\satya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe';
const TRIP_ID = '40000000-0000-4000-8000-000000000001';
const OUT_FILE = path.resolve('docs/qa/phase-13-evidence/gps-latency-20pt-after.json');

const envMap = Object.fromEntries(
  fs
    .readFileSync(path.resolve('apps/mobile/.env'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);
const SUPABASE_URL = envMap.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON = envMap.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON) {
  throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY');
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

const startLat = 17.4294;
const startLng = 78.4126;
const stepLat = 0.00024;
const stepLng = -0.00022;
const route = Array.from({ length: 20 }, (_, i) => ({
  idx: i + 1,
  lat: Number((startLat + i * stepLat).toFixed(6)),
  lng: Number((startLng + i * stepLng).toFixed(6)),
}));

async function main() {
  const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
  const anonCheck = await anonClient.from('trip_live_location').select('trip_id').eq('trip_id', TRIP_ID);
  const anonRows = Array.isArray(anonCheck.data) ? anonCheck.data.length : 0;
  console.log(`ANON_READ_ROWS=${anonRows}`);

  const parentClient = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
  const { data: authData, error: authErr } = await parentClient.auth.signInWithPassword({
    email: 'parent@schoolride.in',
    password: process.env.QA_DEMO_PASSWORD || 'SchoolRide@2026',
  });
  if (authErr || !authData.session) {
    throw new Error(`Parent sign-in failed: ${authErr?.message || 'no session'}`);
  }
  console.log('PARENT_AUTH_OK=true');

  const pgEvents = [];
  const bcEvents = [];
  const sentFixes = [];

  let pgReady = false;
  let bcReady = false;

  const pgChannel = parentClient
    .channel(`p13-pg:${TRIP_ID}:${Date.now()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'trip_live_location', filter: `trip_id=eq.${TRIP_ID}` },
      (payload) => {
        const recvMs = Date.now();
        const row = payload.new;
        if (!row) return;
        pgEvents.push({
          recvMs,
          lat: Number(row.latitude),
          lng: Number(row.longitude),
          speedKmh: Number(row.speed_kmh),
          deviceTs: row.device_timestamp,
          serverTs: row.server_received_at,
        });
        console.log(`RT_PG lat=${row.latitude} lng=${row.longitude} t=${new Date(recvMs).toISOString()}`);
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') pgReady = true;
      console.log(`PG_CHANNEL_STATUS=${status}`);
    });

  const bcChannel = parentClient
    .channel(`trip:${TRIP_ID}`)
    .on('broadcast', { event: 'LOCATION_UPDATE' }, ({ payload }) => {
      const recvMs = Date.now();
      const pt = payload?.point;
      if (!pt) return;
      bcEvents.push({
        recvMs,
        lat: Number(pt.latitude),
        lng: Number(pt.longitude),
        speedKmh: Number(pt.speedKmh ?? 0),
        deviceTs: pt.deviceRecordedAt,
      });
      console.log(`RT_BC lat=${pt.latitude} lng=${pt.longitude} t=${new Date(recvMs).toISOString()}`);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') bcReady = true;
      console.log(`BC_CHANNEL_STATUS=${status}`);
    });

  for (let i = 0; i < 20 && (!pgReady || !bcReady); i++) {
    await new Promise((r) => setTimeout(r, 500));
  }

  for (const pt of route) {
    const genMs = Date.now();
    try {
      execFileSync(ADB, ['emu', 'geo', 'fix', String(pt.lng), String(pt.lat)], { stdio: 'ignore' });
      sentFixes.push({ ...pt, genMs, genIso: new Date(genMs).toISOString() });
      console.log(`GEN #${pt.idx}/20 lat=${pt.lat} lng=${pt.lng}`);
    } catch (e) {
      console.error(`GEN_ERR #${pt.idx}:`, e.message);
    }
    await new Promise((r) => setTimeout(r, 4500));
  }

  // Wait 18s (> 15s stale watchdog timer) to verify zero trailing stale-watchdog duplicate writes
  await new Promise((r) => setTimeout(r, 18000));

  function computeLatencies(events) {
    const lats = [];
    for (const ev of events) {
      let best = null;
      let bestDist = Infinity;
      for (const s of sentFixes) {
        if (s.genMs > ev.recvMs) continue;
        const d = Math.hypot(ev.lat - s.lat, ev.lng - s.lng);
        if (d < bestDist && d < 0.001) {
          bestDist = d;
          best = s;
        }
      }
      if (best) {
        lats.push({
          idx: best.idx,
          genMs: best.genMs,
          recvMs: ev.recvMs,
          latencyMs: ev.recvMs - best.genMs,
          coordErrorDeg: Number(bestDist.toFixed(6)),
        });
      }
    }
    const vals = lats.map((x) => x.latencyMs).sort((a, b) => a - b);
    const uniqueIdx = new Set(lats.map((x) => x.idx));
    return {
      matchedCount: lats.length,
      uniquePointsDelivered: uniqueIdx.size,
      droppedPointsCount: Math.max(0, sentFixes.length - uniqueIdx.size),
      duplicateEventsCount: Math.max(0, lats.length - uniqueIdx.size),
      medianMs: percentile(vals, 50),
      p95Ms: percentile(vals, 95),
      maxMs: vals.length ? vals[vals.length - 1] : null,
      minMs: vals.length ? vals[0] : null,
      samples: lats,
    };
  }

  const pgStats = computeLatencies(pgEvents);
  const bcStats = computeLatencies(bcEvents);

  // Test Realtime subscriber reconnection + post-reconnect delivery
  await parentClient.removeChannel(bcChannel);
  let reconnectOk = false;
  let postReconnectFixDelivered = false;
  const reconnectedBc = parentClient
    .channel(`trip:${TRIP_ID}`)
    .on('broadcast', { event: 'LOCATION_UPDATE' }, () => {
      postReconnectFixDelivered = true;
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') reconnectOk = true;
    });

  for (let i = 0; i < 12 && !reconnectOk; i++) {
    await new Promise((r) => setTimeout(r, 400));
  }
  if (reconnectOk) {
    execFileSync(ADB, ['emu', 'geo', 'fix', '78.40820', '17.43420'], { stdio: 'ignore' });
    await new Promise((r) => setTimeout(r, 4000));
  }

  const finalLive = await parentClient
    .from('trip_live_location')
    .select('latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp, server_received_at')
    .eq('trip_id', TRIP_ID)
    .maybeSingle();

  const recentLogs = await parentClient
    .from('trip_location_logs')
    .select('latitude, longitude, speed_kmh, recorded_at')
    .eq('trip_id', TRIP_ID)
    .order('recorded_at', { ascending: false })
    .limit(30);

  const report = {
    measuredAt: new Date().toISOString(),
    tripId: TRIP_ID,
    anonRowsRead: anonRows,
    pgChannelSubscribed: pgReady,
    bcChannelSubscribed: bcReady,
    generatedCount: sentFixes.length,
    realtimePgEventsReceived: pgEvents.length,
    realtimeBcEventsReceived: bcEvents.length,
    pgLatency: pgStats,
    bcLatency: bcStats,
    reconnectionCheck: {
      resubscribedCleanly: reconnectOk,
      postReconnectBroadcastReceived: postReconnectFixDelivered,
    },
    finalLiveLocation: finalLive.data,
    recentLogsCount: Array.isArray(recentLogs.data) ? recentLogs.data.length : 0,
    phase12BaselineComparison: {
      phase12PgMedianMs: 2486,
      phase12PgP95Ms: 3748,
      phase12PgMaxMs: 16465,
      phase12BcMedianMs: 2903,
      phase12BcP95Ms: 4222,
      phase12BcMaxMs: 6150,
    },
    note: 'Phase 13 TelemetryService streams LOCATION_UPDATE over pre-warmed WebSocket immediately on each distinct non-stale fix and flushes Postgres immediately on >=2.4s cadence while coalescing <2.4s bursts.',
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2), 'utf8');

  console.log('=== PHASE 13 BENCHMARK SUMMARY ===');
  console.log(
    JSON.stringify(
      {
        generatedCount: report.generatedCount,
        pg: {
          received: report.realtimePgEventsReceived,
          unique: pgStats.uniquePointsDelivered,
          dropped: pgStats.droppedPointsCount,
          duplicates: pgStats.duplicateEventsCount,
          minMs: pgStats.minMs,
          medianMs: pgStats.medianMs,
          p95Ms: pgStats.p95Ms,
          maxMs: pgStats.maxMs,
        },
        bc: {
          received: report.realtimeBcEventsReceived,
          unique: bcStats.uniquePointsDelivered,
          dropped: bcStats.droppedPointsCount,
          duplicates: bcStats.duplicateEventsCount,
          minMs: bcStats.minMs,
          medianMs: bcStats.medianMs,
          p95Ms: bcStats.p95Ms,
          maxMs: bcStats.maxMs,
        },
        reconnectionCheck: report.reconnectionCheck,
        recentLogsCount: report.recentLogsCount,
      },
      null,
      2
    )
  );

  await parentClient.removeChannel(pgChannel);
  await parentClient.removeChannel(reconnectedBc);
  process.exit(0);
}

main().catch((e) => {
  console.error('PROBE_FAILED:', e.message);
  process.exit(1);
});
