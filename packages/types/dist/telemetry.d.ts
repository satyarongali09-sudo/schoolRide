/**
 * GPS Telemetry and Realtime Tracking Types for SchoolRide
 */
export type TelemetryMode = 'CRUISING' | 'CONGESTED' | 'STATIONARY';
export type StalenessState = 'GREEN_LIVE' | 'AMBER_LAG' | 'GREY_STALE' | 'RED_CRITICAL';
export interface TelemetryPoint {
    idempotencyKey: string;
    sequenceNumber?: number;
    latitude: number;
    longitude: number;
    speedKmh: number;
    heading: number;
    accuracyMeters: number;
    deviceRecordedAt: string;
}
export interface TelemetryBatchPayload {
    tripId: string;
    deviceId: string;
    batteryPct: number;
    isCharging: boolean;
    batteryTempC?: number;
    points: TelemetryPoint[];
}
export interface TripLiveLocation {
    tripId: string;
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
//# sourceMappingURL=telemetry.d.ts.map