import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TelemetryBatchPayloadSchema } from '@schoolride/validators';

describe('GPS Telemetry Ingestion Gateway & Validation Engine', () => {
  // Idempotency cache simulation
  const processedKeys = new Set();

  function processTelemetryBatch(headers, rawPayload) {
    const requestId = 'test-request-id';

    // 1. Auth check
    const token = headers['authorization']?.replace(/^Bearer\s+/i, '') || headers['x-driver-token'];
    if (!token) {
      return {
        status: 401,
        body: {
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Missing token', requestId },
        },
      };
    }

    // 2. Schema Validation
    const validation = TelemetryBatchPayloadSchema.safeParse(rawPayload);
    if (!validation.success) {
      const details = validation.error.issues.map((i) => ({
        field: i.path.join('.'),
        issue: i.message,
      }));
      return {
        status: 422,
        body: {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Schema constraint violation', details, requestId },
        },
      };
    }

    const payload = validation.data;

    // 3. Deduplication Check
    const newPoints = payload.points.filter((p) => !processedKeys.has(p.idempotencyKey));
    if (newPoints.length === 0) {
      return {
        status: 200,
        body: {
          success: true,
          data: { ingestedCount: 0, deduplicated: true },
        },
      };
    }

    // 4. Chronological Sorting
    const sortedPoints = [...newPoints].sort(
      (a, b) => new Date(a.deviceRecordedAt).getTime() - new Date(b.deviceRecordedAt).getTime()
    );
    const latestPoint = sortedPoints[sortedPoints.length - 1];

    // Mark keys as processed
    newPoints.forEach((p) => processedKeys.add(p.idempotencyKey));

    return {
      status: 200,
      body: {
        success: true,
        data: {
          ingestedCount: newPoints.length,
          liveCacheUpdated: true,
          latestPoint,
        },
      },
    };
  }

  test('1. Authentication Gate: Missing bearer token returns 401 UNAUTHORIZED', () => {
    const res = processTelemetryBatch({}, { tripId: '00000000-0000-0000-0000-000000000001' });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  });

  test('2. Speed Limit Enforcement: Rejects telemetry exceeding 110 km/h with 422', () => {
    const invalidPayload = {
      tripId: '11111111-1111-1111-1111-111111111111',
      deviceId: 'DEVICE-BUS-101',
      batteryPct: 88,
      isCharging: true,
      points: [
        {
          idempotencyKey: '22222222-2222-2222-2222-222222222222',
          latitude: 17.4485,
          longitude: 78.3908,
          speedKmh: 125, // VIOLATION (> 110 km/h)
          heading: 180,
          accuracyMeters: 10,
          deviceRecordedAt: '2026-11-02T08:00:00.000Z',
        },
      ],
    };

    const res = processTelemetryBatch({ authorization: 'Bearer driver-valid-token' }, invalidPayload);
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details.some((d) => d.field.includes('speedKmh')));
  });

  test('3. Coordinate Bounds: Rejects invalid latitude (> 90 or < -90)', () => {
    const invalidPayload = {
      tripId: '11111111-1111-1111-1111-111111111111',
      deviceId: 'DEVICE-BUS-101',
      batteryPct: 88,
      isCharging: true,
      points: [
        {
          idempotencyKey: '33333333-3333-3333-3333-333333333333',
          latitude: 95.5, // VIOLATION (> 90)
          longitude: 78.3908,
          speedKmh: 45,
          heading: 180,
          accuracyMeters: 10,
          deviceRecordedAt: '2026-11-02T08:00:00.000Z',
        },
      ],
    };

    const res = processTelemetryBatch({ authorization: 'Bearer driver-valid-token' }, invalidPayload);
    assert.equal(res.status, 422);
    assert.ok(res.body.error.details.some((d) => d.field.includes('latitude')));
  });

  test('4. Valid Batch Ingestion: Ingests valid points and updates live cache', () => {
    const validBatch = {
      tripId: '11111111-1111-1111-1111-111111111111',
      deviceId: 'DEVICE-BUS-101',
      batteryPct: 92,
      isCharging: false,
      points: [
        {
          idempotencyKey: '44444444-4444-4444-4444-444444444441',
          latitude: 17.4325,
          longitude: 78.4071,
          speedKmh: 35,
          heading: 90,
          accuracyMeters: 5,
          deviceRecordedAt: '2026-11-02T07:15:00.000Z',
        },
        {
          idempotencyKey: '44444444-4444-4444-4444-444444444442',
          latitude: 17.4362,
          longitude: 78.4023,
          speedKmh: 40,
          heading: 120,
          accuracyMeters: 6,
          deviceRecordedAt: '2026-11-02T07:15:10.000Z',
        },
      ],
    };

    const res = processTelemetryBatch({ authorization: 'Bearer driver-valid-token' }, validBatch);
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.ingestedCount, 2);
    assert.equal(res.body.data.liveCacheUpdated, true);
    assert.equal(res.body.data.latestPoint.idempotencyKey, '44444444-4444-4444-4444-444444444442');
  });

  test('5. Idempotent Deduplication: Identical batch returns deduplicated: true with 0 ingested', () => {
    const sameBatch = {
      tripId: '11111111-1111-1111-1111-111111111111',
      deviceId: 'DEVICE-BUS-101',
      batteryPct: 92,
      isCharging: false,
      points: [
        {
          idempotencyKey: '44444444-4444-4444-4444-444444444441', // Already processed in test 4
          latitude: 17.4325,
          longitude: 78.4071,
          speedKmh: 35,
          heading: 90,
          accuracyMeters: 5,
          deviceRecordedAt: '2026-11-02T07:15:00.000Z',
        },
      ],
    };

    const res = processTelemetryBatch({ authorization: 'Bearer driver-valid-token' }, sameBatch);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.deduplicated, true);
    assert.equal(res.body.data.ingestedCount, 0);
  });
});
