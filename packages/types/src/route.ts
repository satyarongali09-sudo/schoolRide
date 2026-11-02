/**
 * Route, Stops, and Student Assignment Types for SchoolRide
 */

export type RouteType = 'MORNING_PICKUP' | 'AFTERNOON_DROP' | 'SPECIAL';

export interface Route {
  id: string; // UUID
  schoolId: string;
  name: string; // e.g. "Route 4A - Kondapur Morning"
  routeType: RouteType;
  polylineGeometry?: string; // Encoded polyline or GeoJSON LineString
  estimatedDurationMinutes: number;
  totalDistanceKm: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface RouteStop {
  id: string; // UUID
  routeId: string;
  sequenceIndex: number; // 1-based sequential ordering
  stopName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number; // Default 50m
  plannedArrivalTime: string; // HH:MM:SS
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
