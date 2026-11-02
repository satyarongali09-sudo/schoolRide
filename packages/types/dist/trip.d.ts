/**
 * Daily Trip and Student Boarding Types for SchoolRide
 */
export type TripSessionType = 'MORNING' | 'AFTERNOON';
export type TripStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type BoardingStatus = 'PENDING' | 'BOARDED' | 'DROPPED' | 'ABSENT' | 'EXCUSED_ABSENCE' | 'NO_SHOW';
export interface Trip {
    id: string;
    schoolId: string;
    routeId: string;
    vehicleId: string;
    driverId: string;
    attendantId?: string;
    tripDate: string;
    sessionType: TripSessionType;
    status: TripStatus;
    scheduledStart: string;
    actualStart?: string;
    actualEnd?: string;
    cancellationReason?: string;
    createdAt: string;
    updatedAt?: string;
}
export interface TripStudent {
    id: string;
    tripId: string;
    studentId: string;
    routeStopId: string;
    status: BoardingStatus;
    markedByProfileId?: string;
    markedAt?: string;
    latitudeAtMarking?: number;
    longitudeAtMarking?: number;
    distanceFromStopMeters?: number;
    createdAt: string;
}
//# sourceMappingURL=trip.d.ts.map