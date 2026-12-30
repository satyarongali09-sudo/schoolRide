import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const mobileRoot = path.resolve(process.cwd(), 'apps/mobile/src');

function loadTsModule(relPath) {
  const fullPath = path.join(mobileRoot, relPath);
  const source = fs.readFileSync(fullPath, 'utf-8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const customRequire = (specifier) => {
    if (specifier.startsWith('.')) {
      const resolvedBase = path.resolve(path.dirname(fullPath), specifier);
      const tsFile = resolvedBase.endsWith('.ts') ? resolvedBase : `${resolvedBase}.ts`;
      if (fs.existsSync(tsFile)) {
        return loadTsModule(path.relative(mobileRoot, tsFile));
      }
    }
    return require(specifier);
  };

  const fn = new vm.Script(`(function(exports, require, module) {\n${transpiled}\n})`).runInThisContext();
  fn(mod.exports, customRequire, mod);
  return mod.exports;
}

const { AdaptiveSampler } = loadTsModule('services/location/adaptiveSampler.ts');
const { GeofenceEngine } = loadTsModule('services/location/geofenceEngine.ts');

describe('Phase 2: Adaptive GPS Sampling, Thermal Watchdog, Anti-Spoofing & Geofencing', () => {
  test('1. Adaptive Sampler: Transitions across CRUISING, CONGESTED, and STATIONARY (>45s)', () => {
    const sampler = new AdaptiveSampler();
    const t0 = 1_700_000_000_000;

    const cruising = sampler.computeSamplingConfig(28, t0, 34);
    assert.equal(cruising.mode, 'CRUISING');
    assert.equal(cruising.intervalMs, 3000);
    assert.equal(cruising.distanceFilterMeters, 15);

    const congested = sampler.computeSamplingConfig(9, t0 + 5000, 35);
    assert.equal(congested.mode, 'CONGESTED');
    assert.equal(congested.intervalMs, 6000);

    const justStopped = sampler.computeSamplingConfig(0.5, t0 + 10000, 35);
    assert.equal(justStopped.mode, 'CONGESTED');

    const stationary = sampler.computeSamplingConfig(0.5, t0 + 56000, 35);
    assert.equal(stationary.mode, 'STATIONARY');
    assert.equal(stationary.intervalMs, 30000);
  });

  test('2. Thermal Watchdog: Steps down polling at >=44°C and >=48°C', () => {
    const sampler = new AdaptiveSampler();
    const warn = sampler.computeSamplingConfig(35, Date.now(), 45);
    assert.equal(warn.mode, 'THERMAL_THROTTLE');
    assert.equal(warn.thermalStage, 'WARNING');
    assert.equal(warn.intervalMs, 10000);

    const crit = sampler.computeSamplingConfig(35, Date.now(), 49);
    assert.equal(crit.mode, 'THERMAL_THROTTLE');
    assert.equal(crit.thermalStage, 'CRITICAL');
    assert.equal(crit.intervalMs, 20000);
    assert.match(crit.advisoryMessage, /overheating/i);
  });

  test('3. Anti-Spoofing Filter: Rejects mock GPS, >110 km/h speed, and teleportation', () => {
    const sampler = new AdaptiveSampler();
    const t0 = Date.now();

    const mockRes = sampler.validateFix(
      { latitude: 17.43, longitude: 78.41, speedKmh: 20, heading: 0, accuracyMeters: 5, timestampMs: t0, isMocked: true },
      { allowMock: false }
    );
    assert.equal(mockRes.accepted, false);
    assert.equal(mockRes.reason, 'MOCK_LOCATION');

    const overSpeed = sampler.validateFix({
      latitude: 17.43,
      longitude: 78.41,
      speedKmh: 125,
      heading: 0,
      accuracyMeters: 5,
      timestampMs: t0,
    });
    assert.equal(overSpeed.accepted, false);
    assert.equal(overSpeed.reason, 'SPEED_LIMIT_EXCEEDED');

    const valid1 = sampler.validateFix({
      latitude: 17.4294,
      longitude: 78.4126,
      speedKmh: 24,
      heading: 90,
      accuracyMeters: 5,
      timestampMs: t0,
    });
    assert.equal(valid1.accepted, true);

    const teleport = sampler.validateFix({
      latitude: 17.5294, // ~11km jump in 2 seconds
      longitude: 78.5126,
      speedKmh: 25,
      heading: 90,
      accuracyMeters: 5,
      timestampMs: t0 + 2000,
    });
    assert.equal(teleport.accepted, false);
    assert.equal(teleport.reason, 'TELEPORT_ACCELERATION');
  });

  test('4. Geofence Engine: Fires APPROACHING, ARRIVED, and DEPARTED once per stop', () => {
    const engine = new GeofenceEngine();
    const stops = [
      {
        id: 'stop-1',
        routeId: 'r-1',
        sequenceIndex: 1,
        stopName: 'Road No. 10 Junction',
        latitude: 17.4294,
        longitude: 78.4126,
        geofenceRadiusMeters: 60,
        plannedArrivalTime: '07:15:00',
      },
    ];

    // ~300m away -> APPROACHING
    const t1 = engine.evaluate({ latitude: 17.4270, longitude: 78.4126 }, stops);
    assert.equal(t1.length, 1);
    assert.equal(t1[0].status, 'APPROACHING');

    // Duplicate ping still ~280m away -> no duplicate event
    const t1Dup = engine.evaluate({ latitude: 17.4272, longitude: 78.4126 }, stops);
    assert.equal(t1Dup.length, 0);

    // Inside stop radius -> ARRIVED
    const t2 = engine.evaluate({ latitude: 17.4294, longitude: 78.4126 }, stops);
    assert.equal(t2.length, 1);
    assert.equal(t2[0].status, 'ARRIVED');

    // Leave stop radius (> 105m away) -> DEPARTED
    const t3 = engine.evaluate({ latitude: 17.4310, longitude: 78.4126 }, stops);
    assert.equal(t3.length, 1);
    assert.equal(t3[0].status, 'DEPARTED');
  });
});
