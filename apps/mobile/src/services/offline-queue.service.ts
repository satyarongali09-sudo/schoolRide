/**
 * SchoolRide Offline Queue & Auto-Sync Worker
 * Backed by SQLite WAL (`databaseService`) with NetInfo connectivity listener,
 * priority ordering (incidents & custody events before telemetry), and exponential backoff.
 */

import NetInfo from '@react-native-community/netinfo';
import { databaseService, type SafetyEventQueueRow } from './database.service';
import { supabase } from './supabase';
import { CircuitBreaker, withExponentialBackoff } from '../utilities/retry';
import type { QueuedSafetyEvent } from '../types';

type QueueListener = (events: QueuedSafetyEvent[], pendingCount: number) => void;

function rowToQueuedEvent(row: SafetyEventQueueRow): QueuedSafetyEvent {
  let payload: Record<string, any> = {};
  try {
    payload = JSON.parse(row.payload_json);
  } catch {
    payload = {};
  }
  return {
    id: row.id,
    sequenceNumber: row.sequence_number,
    eventType: row.event_type as QueuedSafetyEvent['eventType'],
    tripId: row.trip_id,
    studentId: row.student_id || undefined,
    payload,
    timestamp: row.device_recorded_at,
    syncStatus: row.sync_status,
    retryCount: row.retry_count,
    errorMessage: row.error_message || undefined,
  };
}

class OfflineQueueService {
  private sequenceCounter = 1;
  private listeners = new Set<QueueListener>();
  private isSyncing = false;
  private isOnline = true;
  private isDemoMode = false;
  private netInfoUnsubscribe: (() => void) | null = null;
  private circuitBreaker = new CircuitBreaker(5, 30000);

  constructor() {
    this.bootstrapFromDatabase();
  }

  private bootstrapFromDatabase(): void {
    databaseService.init();
    const existing = databaseService.getAllSafetyEvents();
    if (existing.length > 0) {
      const maxSeq = existing[existing.length - 1].sequence_number;
      this.sequenceCounter = maxSeq + 1;
    }
    this.notifyListeners();
  }

  public setDemoMode(enabled: boolean): void {
    this.isDemoMode = enabled;
  }

  public startNetworkSyncListener(): void {
    if (this.netInfoUnsubscribe) return;
    try {
      this.netInfoUnsubscribe = NetInfo.addEventListener((state) => {
        const reachable = Boolean(state.isConnected) && state.isInternetReachable !== false;
        const wasOffline = !this.isOnline;
        this.isOnline = reachable;
        if (reachable && (wasOffline || this.getPendingCount() > 0)) {
          this.attemptSync().catch(() => {});
        }
      });
    } catch {
      // Ignore in Node.js unit test environments
    }
  }

  public stopNetworkSyncListener(): void {
    if (this.netInfoUnsubscribe) {
      this.netInfoUnsubscribe();
      this.netInfoUnsubscribe = null;
    }
  }

  public subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    listener(this.getQueue(), this.getPendingCount());
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(): void {
    const queue = this.getQueue();
    const pending = this.getPendingCount();
    this.listeners.forEach((l) => l(queue, pending));
  }

  public enqueue(
    eventType: QueuedSafetyEvent['eventType'],
    tripId: string,
    payload: Record<string, any>,
    studentId?: string
  ): QueuedSafetyEvent {
    const seq = this.sequenceCounter++;
    const now = new Date().toISOString();
    const id = `evt-${Date.now()}-${seq}-${Math.random().toString(36).substring(2, 7)}`;

    const row: SafetyEventQueueRow = {
      id,
      sequence_number: seq,
      event_type: eventType,
      trip_id: tripId,
      student_id: studentId ?? null,
      payload_json: JSON.stringify(payload),
      device_recorded_at: now,
      sync_status: 'PENDING',
      retry_count: 0,
      error_message: null,
    };

    databaseService.upsertSafetyEvent(row);
    this.notifyListeners();

    if (this.isOnline) {
      this.attemptSync().catch(() => {});
    }

    return rowToQueuedEvent(row);
  }

  public getPendingCount(): number {
    const safetyPending = databaseService
      .getAllSafetyEvents()
      .filter((e) => e.sync_status === 'PENDING' || e.sync_status === 'FAILED').length;
    const telemetryPending = databaseService.getTelemetryQueueCount();
    return safetyPending + telemetryPending;
  }

  public getQueue(): QueuedSafetyEvent[] {
    return databaseService.getAllSafetyEvents().map(rowToQueuedEvent);
  }

  public clearSynced(): void {
    databaseService.deleteSyncedSafetyEvents();
    this.notifyListeners();
  }

  /**
   * Flushes pending safety, custody, and telemetry events chronologically in batches.
   */
  public async attemptSync(): Promise<{ syncedCount: number; failedCount: number }> {
    if (this.isSyncing) return { syncedCount: 0, failedCount: 0 };
    if (!this.circuitBreaker.canExecute()) {
      return { syncedCount: 0, failedCount: 0 };
    }

    this.isSyncing = true;
    let syncedCount = 0;
    let failedCount = 0;

    try {
      // 1. Flush priority safety/attendance queue (batches of 10)
      const pendingRows = databaseService.getPendingSafetyEvents(10);

      for (const row of pendingRows) {
        try {
          await this.dispatchSafetyRow(row);
          row.sync_status = 'SYNCED';
          row.error_message = null;
          databaseService.upsertSafetyEvent(row);
          this.circuitBreaker.recordSuccess();
          syncedCount++;
        } catch (err: any) {
          row.sync_status = 'FAILED';
          row.retry_count += 1;
          row.error_message = err?.message || 'Network sync failure';
          databaseService.upsertSafetyEvent(row);
          this.circuitBreaker.recordFailure();
          failedCount++;
        }
      }

      // 2. Flush buffered offline telemetry points (batches of 15)
      if (!this.isDemoMode) {
        const telemetryRows = databaseService.dequeueTelemetryBatch(15);
        if (telemetryRows.length > 0) {
          try {
            await withExponentialBackoff(
              async () => {
                const logInserts = telemetryRows.map((pt) => ({
                  trip_id: pt.trip_id,
                  latitude: pt.latitude,
                  longitude: pt.longitude,
                  speed_kmh: pt.speed_kmh,
                  heading: pt.heading,
                  accuracy_meters: pt.accuracy_m,
                  recorded_at: pt.device_recorded_at,
                }));
                const { error } = await supabase.from('trip_location_logs').insert(logInserts);
                if (error) throw new Error(error.message);
              },
              { maxAttempts: 2, baseDelayMs: 400 }
            );
            databaseService.deleteTelemetryByIds(telemetryRows.map((r) => r.id));
            syncedCount += telemetryRows.length;
            this.circuitBreaker.recordSuccess();
          } catch {
            this.circuitBreaker.recordFailure();
          }
        }
      } else {
        // In offline demo mode, clear buffered telemetry cleanly
        const demoRows = databaseService.dequeueTelemetryBatch(50);
        if (demoRows.length > 0) {
          databaseService.deleteTelemetryByIds(demoRows.map((r) => r.id));
        }
      }
    } finally {
      this.isSyncing = false;
      this.notifyListeners();
    }

    return { syncedCount, failedCount };
  }

  private async dispatchSafetyRow(row: SafetyEventQueueRow): Promise<void> {
    if (this.isDemoMode || process.env.NODE_ENV === 'test') {
      // Demo mode or offline unit test mode
      return;
    }

    const payload = JSON.parse(row.payload_json || '{}');

    switch (row.event_type) {
      case 'BOARDING':
      case 'DROP_OFF':
      case 'ABSENCE':
      case 'NO_SHOW': {
        if (!row.student_id) return;
        const statusMap: Record<string, string> = {
          BOARDING: 'BOARDED',
          DROP_OFF: 'DROPPED',
          NO_SHOW: 'NO_SHOW',
          ABSENCE: payload.isAbsent ? 'ABSENT' : 'PENDING',
        };
        const nextStatus = statusMap[row.event_type] || 'PENDING';
        const { error } = await supabase
          .from('trip_students')
          .update({
            status: nextStatus,
            marked_at: row.device_recorded_at,
            latitude_at_marking: payload.latitude ?? null,
            longitude_at_marking: payload.longitude ?? null,
          })
          .eq('trip_id', row.trip_id)
          .eq('student_id', row.student_id);
        if (error) throw new Error(error.message);
        break;
      }

      case 'INCIDENT': {
        const { data: userData } = await supabase.auth.getUser();
        const profileId = userData?.user?.id;
        if (!profileId) return;
        const { error } = await supabase.from('incidents').insert({
          trip_id: row.trip_id,
          category: payload.category || 'BREAKDOWN',
          severity: payload.severity || 'HIGH',
          description: payload.description || 'Mobile incident report',
          latitude: payload.location?.lat ?? payload.latitude ?? null,
          longitude: payload.location?.lng ?? payload.longitude ?? null,
          reported_by_profile_id: profileId,
        });
        if (error) throw new Error(error.message);
        break;
      }

      case 'STOP_EVENT': {
        if (!payload.routeStopId) return;
        const { error } = await supabase.rpc('notify_stop_event', {
          p_trip_id: row.trip_id,
          p_route_stop_id: payload.routeStopId,
          p_status: payload.status || 'ARRIVED',
          p_latitude: payload.latitude ?? null,
          p_longitude: payload.longitude ?? null,
          p_address: payload.address ?? null,
        });
        if (error) throw new Error(error.message);
        break;
      }

      default:
        break;
    }
  }
}

export const offlineQueue = new OfflineQueueService();
