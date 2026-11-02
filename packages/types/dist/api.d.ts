/**
 * Common API Response, Error, and Dashboard Types for SchoolRide
 */
export interface ApiSuccessResponse<T> {
    success: true;
    data: T;
    meta?: {
        requestId: string;
        timestamp: string;
        cursor?: string;
        totalCount?: number;
    };
}
export interface ApiErrorDetail {
    field?: string;
    issue: string;
}
export interface ApiErrorResponse {
    success: false;
    error: {
        code: string;
        message: string;
        details?: ApiErrorDetail[];
        requestId: string;
    };
}
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
export interface TOCCFleetVehicleStatus {
    vehicleId: string;
    plateNumber: string;
    tripId: string;
    routeName: string;
    driverName: string;
    latitude: number;
    longitude: number;
    speedKmh: number;
    lastPingSecondsAgo: number;
    telemetryStatus: 'GREEN_LIVE' | 'AMBER_LAG' | 'GREY_STALE' | 'RED_CRITICAL';
    tripDelayMinutes: number;
    unresolvedBoardingsCount: number;
}
export interface TOCCSummaryMetrics {
    totalScheduledTrips: number;
    activeTripsCount: number;
    notStartedDelayedCount: number;
    delayedInTransitCount: number;
    gpsDisconnectedCount: number;
    activeEmergenciesCount: number;
}
//# sourceMappingURL=api.d.ts.map