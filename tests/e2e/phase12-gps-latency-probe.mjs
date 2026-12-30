/**
 * PHASE 12 — Priority Zero: 20-Point Real Driver -> Android Location -> Supabase -> Realtime -> Parent Latency Probe
 * - Never prints credentials, tokens, or secrets.
 * - Uses standard Email/Password GoTrue auth (NOT vulnerable Phone OTP RPC).
 * - Uses ~35m urban spacing every 4.5s (~28 km/h) so anti-spoofing never rejects fixes.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createClient } = require(path.resolve('node_modules/@supabase/supabase-js'));

const ADB = 'C:\\Users\\satya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe';
const TRIP_ID = '40000000-0000-4000-8000-000000000001';
const OUT_FILE = path.resolve('docs/qa/phase-12-evidence/gps-latency-20pt.json');

// Load URL & anon key without printing them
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

// 20 sequential urban school-bus points (~35m apart, Jubilee Hills Road -> Madhapur)
const startLat = 17.4294;
const startLng = 78.4126;
const stepLat = 0.00024; // ~26.7m north
const stepLng = -0.00022; // ~23.3m west (~35.4m per step -> ~28 km/h @ 4.5s)
const route = Array.from({ length: 20 }, (_, i) => ({
  idx: i + 1,
  lat: Number((startLat + i * stepLat).toFixed(6)),
  lng: Number((startLng + i * stepLng).toFixed(6)),
}));

async function main() {
  // 1. Verify anon sees 0 rows
  const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
  const anonCheck = await anonClient.from('trip_live_location').select('trip_id').eq('trip_id', TRIP_ID);
  const anonRows = Array.isArray(anonCheck.data) ? anonCheck.data.length : 0;
  console.log(`ANON_READ_ROWS=${anonRows}`);

  // 2. Authenticate as Parent (authorized subscriber)
  const parentClient = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
  const { data: authData, error: authErr } = await parentClient.auth.signInWithPassword({
    email: 'parent@schoolride.in',
    password: process.env.QA_DEMO_PASSWORD || 'SchoolRide@2026',
  });
  if (authErr || !authData.session) {
    throw new Error(`Parent sign-in failed: ${authErr?.message || 'no session'}`);
  }
  console.log(`PARENT_AUTH_OK=true ROLE_USER_ID=${authData.user.id}`);

  const pgEvents = [];
  const bcEvents = [];
  const sentFixes = [];

  // 3. Subscribe to BOTH postgres_changes and broadcast Realtime channels
  let pgReady = false;
  let bcReady = false;

  const pgChannel = parentClient
    .channel(`p12-pg:${TRIP_ID}:${Date.now()}`)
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
        console.log(`RT_PG lat=${row.latitude} lng=${row.longitude} spd=${row.speed_kmh} t=${new Date(recvMs).toISOString()}`);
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
      console.log(`RT_BC lat=${pt.latitude} lng=${pt.longitude} spd=${pt.speedKmh} t=${new Date(recvMs).toISOString()}`);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') bcReady = true;
      console.log(`BC_CHANNEL_STATUS=${status}`);
    });

  for (let i = 0; i < 20 && (!pgReady || !bcReady); i++) {
    await new Promise((r) => setTimeout(r, 500));
  }

  // 4. Inject 20 sequential GPS fixes via adb emu geo fix <lon> <lat>
  for (const pt of route) {
    const genMs = Date.now();
    try {
      execFileSync(ADB, ['emu', 'geo', 'fix', String(pt.lng), String(pt.lat)], { stdio: 'ignore' });
      sentFixes.push({ ...pt, genMs, genIso: new Date(genMs).toISOString() });
      console.log(`GEN #${pt.idx}/20 lat=${pt.lat} lng=${pt.lng} t=${new Date(genMs).toISOString()}`);
    } catch (e) {
      console.error(`GEN_ERR #${pt.idx}:`, e.message);
    }
    await new Promise((r) => setTimeout(r, 4500));
  }

  // Wait 12s for final buffered batch flush
  await new Promise((r) => setTimeout(r, 12000));

  // Query final DB row & breadcrumb count via authorized Parent JWT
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

  // Match each received event to the closest preceding generated fix (within ~0.0005 deg)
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
    return {
      matchedCount: lats.length,
      medianMs: percentile(vals, 50),
      p95Ms: percentile(vals, 95),
      maxMs: vals.length ? vals[vals.length - 1] : null,
      minMs: vals.length ? vals[0] : null,
      samples: lats,
    };
  }

  const pgStats = computeLatencies(pgEvents);
  const bcStats = computeLatencies(bcEvents);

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
    finalLiveLocation: finalLive.data,
    recentLogsCount: Array.isArray(recentLogs.data) ? recentLogs.data.length : 0,
    note: 'Driver app batches telemetry every 2 fixes (~6s) via TelemetryService.buffer; latency is measured from adb emu geo fix host clock to Parent Realtime reception on the same host clock.',
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2), 'utf8');

  console.log('=== SUMMARY ===');
  console.log(
    JSON.stringify(
      {
        generatedCount: report.generatedCount,
        realtimePgEventsReceived: report.realtimePgEventsReceived,
        realtimeBcEventsReceived: report.realtimeBcEventsReceived,
        pgLatencyMs: { min: pgStats.minMs, median: pgStats.medianMs, p95: pgStats.p95Ms, max: pgStats.maxMs },
        bcLatencyMs: { min: bcStats.minMs, median: bcStats.medianMs, p95: bcStats.p95Ms, max: bcStats.maxMs },
        finalLiveLocation: report.finalLiveLocation,
        recentLogsCount: report.recentLogsCount,
      },
      null,
      2
    )
  );

  await parentClient.removeChannel(pgChannel);
  await parentClient.removeChannel(bcChannel);
  process.exit(0);
}

main().catch((e) => {
  console.error('PROBE_FAILED:', e.message);
  process.exit(1);
});
