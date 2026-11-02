/**
 * GPS Telemetry and Realtime Tracking Types for SchoolRide
 */

export type TelemetryMode = 'CRUISING' | 'CONGESTED' | 'STATIONARY';
export type StalenessState = 'GREEN_LIVE' | 'AMBER_LAG' | 'GREY_STALE' | 'RED_CRITICAL';

export interface TelemetryPoint {
  idempotencyKey: string; // UUIDv4
  sequenceNumber?: number; // Monotonically increasing queue counter for strict ordering
  latitude: number;
  longitude: number;
  speedKmh: number;
  heading: number; // 0 - 359.9
  accuracyMeters: number;
  deviceRecordedAt: string; // ISO 8601 UTC
}

export interface TelemetryBatchPayload {
  tripId: string; // UUID
  deviceId: string; // Hardware fingerprint
  batteryPct: number; // 0 - 100
  isCharging: boolean;
  batteryTempC?: number;
  points: TelemetryPoint[];
}

export interface TripLiveLocation {
  tripId: string; // UUID (Primary Key)
  latitude: number;
  longitude: number;
  speedKmh: number;
  heading: number;
  accuracyMeters: number;
  batteryPct: number;
  isCharging: boolean;
  deviceTimestamp: string;
  serverReceivedAt: string;
}

export interface TripLocationLog {
  id: number;
  tripId: string;
  latitude: number;
  longitude: number;
  speedKmh: number;
  heading: number;
  accuracyMeters: number;
  recordedAt: string;
}
