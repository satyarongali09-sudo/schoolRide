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
    if (specifier === 'react-native') {
      return { Linking: { openSettings: async () => {} }, Platform: { select: (m) => m.default } };
    }
    if (specifier === 'expo-device') {
      return { manufacturer: 'Xiaomi', brand: 'Redmi' };
    }
    return require(specifier);
  };

  const fn = new vm.Script(`(function(exports, require, module) {\n${transpiled}\n})`).runInThisContext();
  fn(mod.exports, customRequire, mod);
  return mod.exports;
}

const geo = loadTsModule('utilities/geo.ts');
const freeApis = loadTsModule('services/free-apis.service.ts');
const formatters = loadTsModule('utilities/formatters.ts');
const { resolveOemBatteryGuide } = loadTsModule('services/oem-battery.service.ts');

describe('Phase 4: Free Public APIs (OSRM, Nominatim, Open-Meteo), Slerp & Parent Utilities', () => {
  test('1. Slerp Interpolation & Shortest-Arc Compass Bearing across 0°/360° North', () => {
    const mid = geo.interpolatePositionSlerp(
      { latitude: 17.42, longitude: 78.40, heading: 350 },
      { latitude: 17.44, longitude: 78.42, heading: 10 },
      0.5
    );
    assert.equal(Number(mid.latitude.toFixed(4)), 17.43);
    assert.equal(Number(mid.longitude.toFixed(4)), 78.41);
    assert.equal(Math.round(mid.heading), 0); // Shortest arc goes 350 -> 0 -> 10, NOT 180!
  });

  test('2. Telemetry Freshness Health: LIVE (<15s), DELAYED (15-60s), STALE (60-180s), LOST (>180s)', () => {
    const now = 1_700_000_000_000;
    assert.equal(geo.computeTelemetryHealth(new Date(now - 5_000).toISOString(), now), 'LIVE');
    assert.equal(geo.computeTelemetryHealth(new Date(now - 30_000).toISOString(), now), 'DELAYED');
    assert.equal(geo.computeTelemetryHealth(new Date(now - 90_000).toISOString(), now), 'STALE');
    assert.equal(geo.computeTelemetryHealth(new Date(now - 240_000).toISOString(), now), 'LOST');
    assert.equal(geo.computeTelemetryHealth(null, now), 'STANDBY');
  });

  test('3. OSRM GeoJSON Parser & Offline Fallback', () => {
    const waypoints = [
      { latitude: 17.4294, longitude: 78.4126 },
      { latitude: 17.4485, longitude: 78.3908 },
    ];

    const parsed = freeApis.parseOsrmRouteResponse(
      {
        routes: [
          {
            distance: 3250,
            duration: 540,
            geometry: {
              coordinates: [
                [78.4126, 17.4294],
                [78.4048, 17.4352],
                [78.3908, 17.4485],
              ],
            },
          },
        ],
      },
      waypoints
    );

    assert.equal(parsed.source, 'OSRM');
    assert.equal(parsed.distanceKm, 3.25);
    assert.equal(parsed.durationMinutes, 9);
    assert.equal(parsed.coordinates.length, 3);
    assert.equal(parsed.coordinates[0].latitude, 17.4294);

    const fallback = freeApis.buildFallbackRoute(waypoints);
    assert.equal(fallback.source, 'FALLBACK');
    assert.ok(fallback.distanceKm > 2.5);
  });

  test('4. Nominatim Reverse Geocode & Open-Meteo WMO Weather Code Mapper', () => {
    const street = freeApis.parseNominatimReverseResponse({
      address: { road: 'Road No. 10', suburb: 'Jubilee Hills' },
    });
    assert.equal(street, 'Road No. 10, Jubilee Hills');

    const rain = freeApis.mapWmoWeatherCode(63, 3.2, 12);
    assert.equal(rain.hasWeatherAdvisory, true);
    assert.equal(rain.iconName, 'rainy');

    const clear = freeApis.mapWmoWeatherCode(0, 0, 5);
    assert.equal(clear.hasWeatherAdvisory, false);
    assert.equal(clear.conditionLabel, 'Clear Sky');
  });

  test('5. OEM Battery Guide Resolver & Phone Privacy Masking', () => {
    const xiaomi = resolveOemBatteryGuide('Xiaomi');
    assert.equal(xiaomi.severity, 'HIGH');
    assert.match(xiaomi.osLabel, /HyperOS/i);

    const samsung = resolveOemBatteryGuide('Samsung');
    assert.equal(samsung.severity, 'MEDIUM');

    assert.equal(formatters.maskPhoneNumber('+919876543210'), '+91 ••••• •3210');
  });
});
