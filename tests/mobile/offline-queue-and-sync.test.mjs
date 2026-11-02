import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

describe('Mobile Offline Queue, Sync & Driver Safety Lockout Suite', () => {
  class OfflineEventQueue {
    constructor() {
      this.events = [];
      this.sequence = 1;
    }

    enqueue(eventType, tripId, payload, studentId) {
      const event = {
        id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        sequenceNumber: this.sequence++,
        eventType,
        tripId,
        studentId,
        payload,
        timestamp: new Date().toISOString(),
        syncStatus: 'PENDING',
        retryCount: 0,
      };
      this.events.push(event);
      return event;
    }

    getPendingCount() {
      return this.events.filter((e) => e.syncStatus === 'PENDING').length;
    }

    syncAll(simulateNetworkSuccess = true) {
      let synced = 0;
      let failed = 0;
      for (const e of this.events) {
        if (e.syncStatus === 'PENDING') {
          if (simulateNetworkSuccess) {
            e.syncStatus = 'SYNCED';
            synced++;
          } else {
            e.syncStatus = 'FAILED';
            e.retryCount++;
            failed++;
          }
        }
      }
      return { synced, failed };
    }
  }

  function isSpeedLockoutActive(speedKmh, thresholdKmh = 15) {
    return speedKmh > thresholdKmh;
  }

  test('1. Monotonic Sequence: Enqueued events receive strictly increasing sequence numbers', () => {
    const queue = new OfflineEventQueue();
    const e1 = queue.enqueue('PRE_TRIP', 'trip-1', { brakesChecked: true });
    const e2 = queue.enqueue('BOARDING', 'trip-1', { studentId: 'stu-1' }, 'stu-1');
    const e3 = queue.enqueue('DROP_OFF', 'trip-1', { studentId: 'stu-1' }, 'stu-1');

    assert.equal(e1.sequenceNumber, 1);
    assert.equal(e2.sequenceNumber, 2);
    assert.equal(e3.sequenceNumber, 3);
    assert.equal(queue.getPendingCount(), 3);
  });

  test('2. Offline Queue Persistence: Events remain in PENDING status when disconnected', () => {
    const queue = new OfflineEventQueue();
    queue.enqueue('BOARDING', 'trip-1', { studentId: 'stu-2' });
    queue.enqueue('ABSENCE', 'trip-1', { studentId: 'stu-3' });

    assert.equal(queue.getPendingCount(), 2);
  });

  test('3. Background Synchronization: Reconnection flushes pending queue and marks SYNCED', () => {
    const queue = new OfflineEventQueue();
    queue.enqueue('BOARDING', 'trip-1', { studentId: 'stu-1' });
    queue.enqueue('DROP_OFF', 'trip-1', { studentId: 'stu-1' });

    const result = queue.syncAll(true);
    assert.equal(result.synced, 2);
    assert.equal(queue.getPendingCount(), 0);
  });

  test('4. Network Failure & Retry: Sync failure increments retry count and preserves event', () => {
    const queue = new OfflineEventQueue();
    const e1 = queue.enqueue('INCIDENT', 'trip-1', { category: 'TRAFFIC_DELAY' });

    const result = queue.syncAll(false); // Simulate offline failure
    assert.equal(result.failed, 1);
    assert.equal(e1.syncStatus, 'FAILED');
    assert.equal(e1.retryCount, 1);
  });

  test('5. Driver Safety UX Lockout: Speed <= 15 km/h allows screen interactions', () => {
    assert.equal(isSpeedLockoutActive(0), false);  // Stationary at bus stop
    assert.equal(isSpeedLockoutActive(8), false);  // Crawling in depot
    assert.equal(isSpeedLockoutActive(14.9), false); // Under 15 km/h threshold
  });

  test('6. Driver Safety UX Lockout: Speed > 15 km/h activates Touch Lockout Shield', () => {
    assert.equal(isSpeedLockoutActive(15.1), true); // Over 15 km/h threshold
    assert.equal(isSpeedLockoutActive(32.0), true); // Normal urban bus transit
    assert.equal(isSpeedLockoutActive(55.0), true); // Highway transit
  });
});
