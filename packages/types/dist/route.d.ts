/**
 * Route, Stops, and Student Assignment Types for SchoolRide
 */
export type RouteType = 'MORNING_PICKUP' | 'AFTERNOON_DROP' | 'SPECIAL';
export interface Route {
    id: string;
    schoolId: string;
    name: string;
    routeType: RouteType;
    polylineGeometry?: string;
    estimatedDurationMinutes: number;
    totalDistanceKm: number;
    isActive: boolean;
    createdAt: string;
    updatedAt?: string;
}
export interface RouteStop {
    id: string;
    routeId: string;
    sequenceIndex: number;
    stopName: string;
    latitude: number;
    longitude: number;
    geofenceRadiusMeters: number;
    plannedArrivalTime: string;
    createdAt: string;
}
export interface StudentRouteAssignment {
    id: string;
    studentId: string;
    morningRouteId: string | null;
    morningPickupStopId: string | null;
    afternoonRouteId: string | null;
    afternoonDropStopId: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt?: string;
}
//# sourceMappingURL=route.d.ts.map