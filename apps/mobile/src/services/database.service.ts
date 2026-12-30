/**
 * SchoolRide Local SQLite WAL Persistence Engine
 * Configured in Write-Ahead Logging (WAL) mode for non-blocking concurrent reads/writes
 * between the background GPS task and the React Native UI thread.
 */

import type { AppNotificationItem, RouteStopInfo, StudentManifestItem } from '../types';

export interface TelemetryQueueRow {
  id: string;
  trip_id: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  heading: number;
  accuracy_m: number;
  battery_pct: number;
  device_recorded_at: string;
  retry_count: number;
}

export interface SafetyEventQueueRow {
  id: string;
  sequence_number: number;
  event_type: string;
  trip_id: string;
  student_id: string | null;
  payload_json: string;
  device_recorded_at: string;
  sync_status: 'PENDING' | 'SYNCED' | 'FAILED';
  retry_count: number;
  error_message: string | null;
}

interface SqliteLike {
  execSync: (sql: string) => void;
  runSync: (sql: string, ...params: any[]) => any;
  getAllSync: <T = any>(sql: string, ...params: any[]) => T[];
}

class DatabaseService {
  private db: SqliteLike | null = null;
  private isInitialized = false;

  // In-memory fallback strictly for Node.js unit test environments
  private memoryTelemetry = new Map<string, TelemetryQueueRow>();
  private memorySafetyEvents = new Map<string, SafetyEventQueueRow>();
  private memoryRoster = new Map<string, StudentManifestItem>();
  private memoryStops = new Map<string, RouteStopInfo>();
  private memoryNotifications = new Map<string, AppNotificationItem>();

  public init(): void {
    if (this.isInitialized) return;

    try {
      const isReactNative =
        typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
      if (isReactNative) {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const SQLite = require('expo-sqlite');
        if (typeof SQLite?.openDatabaseSync === 'function') {
          const sqliteDb: SqliteLike = SQLite.openDatabaseSync('schoolride.db');
          sqliteDb.execSync(`
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA temp_store = MEMORY;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS offline_telemetry_queue (
              id TEXT PRIMARY KEY,
              trip_id TEXT NOT NULL,
              latitude REAL NOT NULL,
              longitude REAL NOT NULL,
              speed_kmh REAL NOT NULL,
              heading REAL NOT NULL,
              accuracy_m REAL NOT NULL,
              battery_pct INTEGER NOT NULL,
              device_recorded_at TEXT NOT NULL,
              retry_count INTEGER DEFAULT 0,
              created_at TEXT DEFAULT (datetime('now'))
            );
            CREATE INDEX IF NOT EXISTS idx_telemetry_queue_fifo
              ON offline_telemetry_queue (device_recorded_at ASC);

            CREATE TABLE IF NOT EXISTS offline_safety_events (
              id TEXT PRIMARY KEY,
              sequence_number INTEGER NOT NULL,
              event_type TEXT NOT NULL,
              trip_id TEXT NOT NULL,
              student_id TEXT,
              payload_json TEXT NOT NULL,
              device_recorded_at TEXT NOT NULL,
              sync_status TEXT DEFAULT 'PENDING',
              retry_count INTEGER DEFAULT 0,
              error_message TEXT,
              created_at TEXT DEFAULT (datetime('now'))
            );
            CREATE INDEX IF NOT EXISTS idx_safety_events_status
              ON offline_safety_events (sync_status, sequence_number ASC);

            CREATE TABLE IF NOT EXISTS cached_student_roster (
              student_id TEXT PRIMARY KEY,
              payload_json TEXT NOT NULL,
              updated_at TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS cached_route_stops (
              stop_id TEXT PRIMARY KEY,
              route_id TEXT NOT NULL,
              sequence_index INTEGER NOT NULL,
              payload_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS cached_notifications (
              id TEXT PRIMARY KEY,
              payload_json TEXT NOT NULL,
              sent_at TEXT NOT NULL
            );
          `);
          this.db = sqliteDb;
        }
      }
    } catch (err) {
      console.warn('[DatabaseService] SQLite unavailable, using memory store:', err);
      this.db = null;
    }

    this.isInitialized = true;
  }

  public isSqliteBacked(): boolean {
    this.init();
    return this.db !== null;
  }

  // --- Safety / Attendance / Incident Queue ---

  public upsertSafetyEvent(row: SafetyEventQueueRow): void {
    this.init();
    if (this.db) {
      this.db.runSync(
        `INSERT OR REPLACE INTO offline_safety_events
         (id, sequence_number, event_type, trip_id, student_id, payload_json, device_recorded_at, sync_status, retry_count, error_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        row.sequence_number,
        row.event_type,
        row.trip_id,
        row.student_id,
        row.payload_json,
        row.device_recorded_at,
        row.sync_status,
        row.retry_count,
        row.error_message
      );
      return;
    }
    this.memorySafetyEvents.set(row.id, { ...row });
  }

  public getAllSafetyEvents(): SafetyEventQueueRow[] {
    this.init();
    if (this.db) {
      return this.db.getAllSync<SafetyEventQueueRow>(
        `SELECT * FROM offline_safety_events ORDER BY sequence_number ASC`
      );
    }
    return Array.from(this.memorySafetyEvents.values()).sort(
      (a, b) => a.sequence_number - b.sequence_number
    );
  }

  public getPendingSafetyEvents(limit = 10): SafetyEventQueueRow[] {
    this.init();
    if (this.db) {
      return this.db.getAllSync<SafetyEventQueueRow>(
        `SELECT * FROM offline_safety_events
         WHERE sync_status IN ('PENDING', 'FAILED') AND retry_count < 8
         ORDER BY
           CASE WHEN event_type = 'INCIDENT' THEN 0 WHEN event_type IN ('BOARDING','DROP_OFF','HANDOVER','NO_SHOW') THEN 1 ELSE 2 END,
           sequence_number ASC
         LIMIT ?`,
        limit
      );
    }

    const priority = (t: string) =>
      t === 'INCIDENT' ? 0 : ['BOARDING', 'DROP_OFF', 'HANDOVER', 'NO_SHOW'].includes(t) ? 1 : 2;

    return Array.from(this.memorySafetyEvents.values())
      .filter((r) => (r.sync_status === 'PENDING' || r.sync_status === 'FAILED') && r.retry_count < 8)
      .sort((a, b) => priority(a.event_type) - priority(b.event_type) || a.sequence_number - b.sequence_number)
      .slice(0, limit);
  }

  public deleteSyncedSafetyEvents(): void {
    this.init();
    if (this.db) {
      this.db.runSync(`DELETE FROM offline_safety_events WHERE sync_status = 'SYNCED'`);
      return;
    }
    for (const [key, val] of this.memorySafetyEvents.entries()) {
      if (val.sync_status === 'SYNCED') this.memorySafetyEvents.delete(key);
    }
  }

  // --- Telemetry FIFO Queue ---

  public enqueueTelemetryPoint(row: TelemetryQueueRow): void {
    this.init();
    if (this.db) {
      this.db.runSync(
        `INSERT OR IGNORE INTO offline_telemetry_queue
         (id, trip_id, latitude, longitude, speed_kmh, heading, accuracy_m, battery_pct, device_recorded_at, retry_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        row.trip_id,
        row.latitude,
        row.longitude,
        row.speed_kmh,
        row.heading,
        row.accuracy_m,
        row.battery_pct,
        row.device_recorded_at,
        row.retry_count
      );
      return;
    }
    if (!this.memoryTelemetry.has(row.id)) {
      this.memoryTelemetry.set(row.id, { ...row });
    }
  }

  public dequeueTelemetryBatch(limit = 15): TelemetryQueueRow[] {
    this.init();
    if (this.db) {
      return this.db.getAllSync<TelemetryQueueRow>(
        `SELECT * FROM offline_telemetry_queue ORDER BY device_recorded_at ASC LIMIT ?`,
        limit
      );
    }
    return Array.from(this.memoryTelemetry.values())
      .sort((a, b) => a.device_recorded_at.localeCompare(b.device_recorded_at))
      .slice(0, limit);
  }

  public deleteTelemetryByIds(ids: string[]): void {
    if (ids.length === 0) return;
    this.init();
    if (this.db) {
      const placeholders = ids.map(() => '?').join(',');
      this.db.runSync(
        `DELETE FROM offline_telemetry_queue WHERE id IN (${placeholders})`,
        ...ids
      );
      return;
    }
    for (const id of ids) {
      this.memoryTelemetry.delete(id);
    }
  }

  public getTelemetryQueueCount(): number {
    this.init();
    if (this.db) {
      const rows = this.db.getAllSync<{ cnt: number }>(
        `SELECT COUNT(*) as cnt FROM offline_telemetry_queue`
      );
      return rows[0]?.cnt ?? 0;
    }
    return this.memoryTelemetry.size;
  }

  // --- Cached Roster & Stops & Notifications ---

  public saveRosterCache(items: StudentManifestItem[]): void {
    this.init();
    if (this.db) {
      this.db.runSync(`DELETE FROM cached_student_roster`);
      for (const item of items) {
        this.db.runSync(
          `INSERT OR REPLACE INTO cached_student_roster (student_id, payload_json) VALUES (?, ?)`,
          item.id,
          JSON.stringify(item)
        );
      }
      return;
    }
    this.memoryRoster.clear();
    for (const item of items) {
      this.memoryRoster.set(item.id, item);
    }
  }

  public getRosterCache(): StudentManifestItem[] {
    this.init();
    if (this.db) {
      const rows = this.db.getAllSync<{ payload_json: string }>(
        `SELECT payload_json FROM cached_student_roster`
      );
      return rows.map((r) => JSON.parse(r.payload_json));
    }
    return Array.from(this.memoryRoster.values());
  }

  public saveStopsCache(stops: RouteStopInfo[]): void {
    this.init();
    if (this.db) {
      for (const stop of stops) {
        this.db.runSync(
          `INSERT OR REPLACE INTO cached_route_stops (stop_id, route_id, sequence_index, payload_json) VALUES (?, ?, ?, ?)`,
          stop.id,
          stop.routeId,
          stop.sequenceIndex,
          JSON.stringify(stop)
        );
      }
      return;
    }
    for (const stop of stops) {
      this.memoryStops.set(stop.id, stop);
    }
  }

  public getStopsCache(routeId?: string): RouteStopInfo[] {
    this.init();
    if (this.db) {
      const rows = routeId
        ? this.db.getAllSync<{ payload_json: string }>(
            `SELECT payload_json FROM cached_route_stops WHERE route_id = ? ORDER BY sequence_index ASC`,
            routeId
          )
        : this.db.getAllSync<{ payload_json: string }>(
            `SELECT payload_json FROM cached_route_stops ORDER BY sequence_index ASC`
          );
      return rows.map((r) => JSON.parse(r.payload_json));
    }
    return Array.from(this.memoryStops.values())
      .filter((s) => !routeId || s.routeId === routeId)
      .sort((a, b) => a.sequenceIndex - b.sequenceIndex);
  }

  public saveNotificationsCache(items: AppNotificationItem[]): void {
    this.init();
    if (this.db) {
      for (const item of items) {
        this.db.runSync(
          `INSERT OR REPLACE INTO cached_notifications (id, payload_json, sent_at) VALUES (?, ?, ?)`,
          item.id,
          JSON.stringify(item),
          item.sentAt
        );
      }
      return;
    }
    for (const item of items) {
      this.memoryNotifications.set(item.id, item);
    }
  }

  public getNotificationsCache(): AppNotificationItem[] {
    this.init();
    if (this.db) {
      const rows = this.db.getAllSync<{ payload_json: string }>(
        `SELECT payload_json FROM cached_notifications ORDER BY sent_at DESC LIMIT 50`
      );
      return rows.map((r) => JSON.parse(r.payload_json));
    }
    return Array.from(this.memoryNotifications.values()).sort((a, b) =>
      b.sentAt.localeCompare(a.sentAt)
    );
  }
}

export const databaseService = new DatabaseService();
