import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TelemetryBatchPayloadSchema } from '@schoolride/validators';

describe('Durable GPS Telemetry Idempotency & Out-of-Order Engine', () => {
  // Simulated durable idempotency table: (idempotency_key) -> record
  const durableIdempotencyTable = new Map();
  // Simulated trip_live_location table: (trip_id) -> record
  const liveLocationTable = new Map();
  // Simulated trip_location_logs: array of records
  const historicalLogs = [];

  function ingestTelemetryWithDurableEngine(tripId, points, batteryPct = 85) {
    // 1. Check incoming points against durable idempotency table
    const newPoints = points.filter((p) => !durableIdempotencyTable.has(p.idempotencyKey));

    if (newPoints.length === 0) {
      return {
        ingestedCount: 0,
        deduplicated: true,
        liveCacheUpdated: false,
      };
    }

    // 2. Persist new keys in durable idempotency table
    newPoints.forEach((p) => {
      durableIdempotencyTable.set(p.idempotencyKey, {
        idempotencyKey: p.idempotencyKey,
        tripId,
        deviceRecordedAt: p.deviceRecordedAt,
        clientSequence: p.sequenceNumber || null,
        createdAt: new Date().toISOString(),
      });
    });

    // 3. Sort chronologically
    const sorted = [...newPoints].sort(
      (a, b) => new Date(a.deviceRecordedAt).getTime() - new Date(b.deviceRecordedAt).getTime()
    );
    const newestInBatch = sorted[sorted.length - 1];

    // 4. Always insert all points into historical logs
    sorted.forEach((p) => {
      historicalLogs.push({
        tripId,
        latitude: p.latitude,
        longitude: p.longitude,
        speedKmh: p.speedKmh,
        recordedAt: p.deviceRecordedAt,
      });
    });

    // 5. Out-of-Order Live Cache Protection
    const currentLive = liveLocationTable.get(tripId);
    let liveCacheUpdated = false;

    const currentLiveTime = currentLive ? new Date(currentLive.deviceTimestamp).getTime() : 0;
    const incomingTime = new Date(newestInBatch.deviceRecordedAt).getTime();

    if (incomingTime >= currentLiveTime) {
      liveLocationTable.set(tripId, {
        tripId,
        latitude: newestInBatch.latitude,
        longitude: newestInBatch.longitude,
        speedKmh: newestInBatch.speedKmh,
        heading: newestInBatch.heading,
        deviceTimestamp: newestInBatch.deviceRecordedAt,
        batteryPct,
      });
      liveCacheUpdated = true;
    }

    return {
      ingestedCount: newPoints.length,
      deduplicated: false,
      liveCacheUpdated,
      currentLiveTimestamp: liveLocationTable.get(tripId)?.deviceTimestamp,
    };
  }

  test('1. First Batch: Ingests valid points and initializes live location cache', () => {
    const tripId = '99999999-9999-9999-9999-999999999991';
    const batch = [
      {
        idempotencyKey: 'aaaa0001-0000-0000-0000-000000000001',
        latitude: 17.4325,
        longitude: 78.4071,
        speedKmh: 28.5,
        heading: 90,
        accuracyMeters: 5,
        deviceRecordedAt: '2026-11-02T08:00:10.000Z',
      },
      {
        idempotencyKey: 'aaaa0002-0000-0000-0000-000000000002',
        latitude: 17.4335,
        longitude: 78.4081,
        speedKmh: 31.0,
        heading: 95,
        accuracyMeters: 4,
        deviceRecordedAt: '2026-11-02T08:00:15.000Z',
      },
    ];

    const result = ingestTelemetryWithDurableEngine(tripId, batch);
    assert.equal(result.ingestedCount, 2);
    assert.equal(result.deduplicated, false);
    assert.equal(result.liveCacheUpdated, true);
    assert.equal(result.currentLiveTimestamp, '2026-11-02T08:00:15.000Z');
  });

  test('2. Durable Deduplication: Retrying identical batch returns deduplicated: true and 0 ingested', () => {
    const tripId = '99999999-9999-9999-9999-999999999991';
    const retryBatch = [
      {
        idempotencyKey: 'aaaa0001-0000-0000-0000-000000000001', // Already persisted
        latitude: 17.4325,
        longitude: 78.4071,
        speedKmh: 28.5,
        heading: 90,
        accuracyMeters: 5,
        deviceRecordedAt: '2026-11-02T08:00:10.000Z',
      },
    ];

    const result = ingestTelemetryWithDurableEngine(tripId, retryBatch);
    assert.equal(result.ingestedCount, 0);
    assert.equal(result.deduplicated, true);
    assert.equal(result.liveCacheUpdated, false);
    // Live location must remain at 08:00:15
    assert.equal(liveLocationTable.get(tripId).deviceTimestamp, '2026-11-02T08:00:15.000Z');
  });

  test('3. Out-of-Order Rejection: Delayed older packet is recorded in historical log but does NOT regress live cache', () => {
    const tripId = '99999999-9999-9999-9999-999999999991';
    // Current live location timestamp is '2026-11-02T08:00:15.000Z'
    // A delayed packet from 08:00:05 arrives now due to cellular latency
    const delayedStalePoint = [
      {
        idempotencyKey: 'aaaa0003-0000-0000-0000-000000000003',
        latitude: 17.4310,
        longitude: 78.4060,
        speedKmh: 15.0,
        heading: 85,
        accuracyMeters: 6,
        deviceRecordedAt: '2026-11-02T08:00:05.000Z', // OLDER than current live 08:00:15
      },
    ];

    const result = ingestTelemetryWithDurableEngine(tripId, delayedStalePoint);
    assert.equal(result.ingestedCount, 1); // Ingested into durable log and history
    assert.equal(result.deduplicated, false);
    assert.equal(result.liveCacheUpdated, false); // Hot cache NOT updated!
    // Verify hot cache still holds the newer 08:00:15 location
    assert.equal(liveLocationTable.get(tripId).deviceTimestamp, '2026-11-02T08:00:15.000Z');
    assert.equal(liveLocationTable.get(tripId).latitude, 17.4335);
  });

  test('4. Future Packet: Newer packet properly advances live cache', () => {
    const tripId = '99999999-9999-9999-9999-999999999991';
    const newerPoint = [
      {
        idempotencyKey: 'aaaa0004-0000-0000-0000-000000000004',
        latitude: 17.4360,
        longitude: 78.4100,
        speedKmh: 35.0,
        heading: 98,
        accuracyMeters: 3,
        deviceRecordedAt: '2026-11-02T08:00:20.000Z', // NEWER
      },
    ];

    const result = ingestTelemetryWithDurableEngine(tripId, newerPoint);
    assert.equal(result.ingestedCount, 1);
    assert.equal(result.liveCacheUpdated, true);
    assert.equal(liveLocationTable.get(tripId).deviceTimestamp, '2026-11-02T08:00:20.000Z');
    assert.equal(liveLocationTable.get(tripId).latitude, 17.4360);
  });
});
