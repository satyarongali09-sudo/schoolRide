/**
 * Incidents, Breakdowns, and Emergency Types for SchoolRide
 */
export type IncidentCategory = 'BREAKDOWN' | 'TRAFFIC_DELAY' | 'ACCIDENT' | 'MEDICAL_EMERGENCY' | 'DETOUR' | 'SOS';
export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type IncidentStatus = 'ACTIVE' | 'RESOLVED';
export interface Incident {
    id: string;
    tripId: string;
    category: IncidentCategory;
    severity: IncidentSeverity;
    description: string;
    latitude?: number;
    longitude?: number;
    reliefVehicleId?: string;
    status: IncidentStatus;
    reportedByProfileId: string;
    resolvedAt?: string;
    createdAt: string;
}
export interface EmergencyCampusClosure {
    schoolId: string;
    closureDate: string;
    reasonCategory: string;
    officialAnnouncementText: string;
    cancelActiveTrips: boolean;
}
//# sourceMappingURL=incident.d.ts.map