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

const { databaseService } = loadTsModule('services/database.service.ts');
const { CircuitBreaker, withExponentialBackoff } = loadTsModule('utilities/retry.ts');

describe('Phase 3: SQLite WAL Offline Persistence, Priority Dequeue & Circuit Breaker', () => {
  test('1. Safety Queue Priority Ordering: INCIDENT precedes BOARDING precedes PRE_TRIP', () => {
    databaseService.init();

    databaseService.upsertSafetyEvent({
      id: 'evt-pre-1',
      sequence_number: 1,
      event_type: 'PRE_TRIP',
      trip_id: 'trip-1',
      student_id: null,
      payload_json: '{}',
      device_recorded_at: new Date().toISOString(),
      sync_status: 'PENDING',
      retry_count: 0,
      error_message: null,
    });

    databaseService.upsertSafetyEvent({
      id: 'evt-board-2',
      sequence_number: 2,
      event_type: 'BOARDING',
      trip_id: 'trip-1',
      student_id: 'stu-1',
      payload_json: '{}',
      device_recorded_at: new Date().toISOString(),
      sync_status: 'PENDING',
      retry_count: 0,
      error_message: null,
    });

    databaseService.upsertSafetyEvent({
      id: 'evt-inc-3',
      sequence_number: 3,
      event_type: 'INCIDENT',
      trip_id: 'trip-1',
      student_id: null,
      payload_json: '{}',
      device_recorded_at: new Date().toISOString(),
      sync_status: 'PENDING',
      retry_count: 0,
      error_message: null,
    });

    const ordered = databaseService.getPendingSafetyEvents(10);
    assert.equal(ordered[0].event_type, 'INCIDENT');
    assert.equal(ordered[1].event_type, 'BOARDING');
    assert.equal(ordered[2].event_type, 'PRE_TRIP');
  });

  test('2. Telemetry FIFO Queue: Deduplicates idempotency keys and deletes only acknowledged IDs', () => {
    databaseService.init();

    databaseService.enqueueTelemetryPoint({
      id: 'uuid-pt-1',
      trip_id: 'trip-1',
      latitude: 17.43,
      longitude: 78.41,
      speed_kmh: 22,
      heading: 90,
      accuracy_m: 4,
      battery_pct: 88,
      device_recorded_at: '2026-12-11T01:00:01.000Z',
      retry_count: 0,
    });
    // Duplicate key
    databaseService.enqueueTelemetryPoint({
      id: 'uuid-pt-1',
      trip_id: 'trip-1',
      latitude: 17.43,
      longitude: 78.41,
      speed_kmh: 22,
      heading: 90,
      accuracy_m: 4,
      battery_pct: 88,
      device_recorded_at: '2026-12-11T01:00:01.000Z',
      retry_count: 0,
    });
    databaseService.enqueueTelemetryPoint({
      id: 'uuid-pt-2',
      trip_id: 'trip-1',
      latitude: 17.431,
      longitude: 78.411,
      speed_kmh: 25,
      heading: 95,
      accuracy_m: 4,
      battery_pct: 87,
      device_recorded_at: '2026-12-11T01:00:04.000Z',
      retry_count: 0,
    });

    assert.equal(databaseService.getTelemetryQueueCount(), 2);
    const batch = databaseService.dequeueTelemetryBatch(15);
    assert.equal(batch[0].id, 'uuid-pt-1');
    assert.equal(batch[1].id, 'uuid-pt-2');

    databaseService.deleteTelemetryByIds(['uuid-pt-1']);
    assert.equal(databaseService.getTelemetryQueueCount(), 1);
  });

  test('3. Circuit Breaker: Opens after 5 failures and transitions to HALF_OPEN after cooldown', () => {
    const breaker = new CircuitBreaker(5, 30000);
    const t0 = 1_700_000_000_000;

    assert.equal(breaker.canExecute(t0), true);
    for (let i = 0; i < 5; i++) {
      breaker.recordFailure(t0 + i * 100);
    }
    assert.equal(breaker.getState(t0 + 500), 'OPEN');
    assert.equal(breaker.canExecute(t0 + 1000), false);

    assert.equal(breaker.getState(t0 + 31000), 'HALF_OPEN');
    assert.equal(breaker.canExecute(t0 + 31000), true);

    breaker.recordSuccess();
    assert.equal(breaker.getState(t0 + 31001), 'CLOSED');
  });

  test('4. Exponential Backoff: Retries transient failures and resolves on success', async () => {
    let attempts = 0;
    const res = await withExponentialBackoff(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error('Transient');
        return 'OK';
      },
      { maxAttempts: 4, baseDelayMs: 5, maxDelayMs: 20 }
    );
    assert.equal(res, 'OK');
    assert.equal(attempts, 3);
  });
});
