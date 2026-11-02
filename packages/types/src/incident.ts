/**
 * Incidents, Breakdowns, and Emergency Types for SchoolRide
 */

export type IncidentCategory =
  | 'BREAKDOWN'
  | 'TRAFFIC_DELAY'
  | 'ACCIDENT'
  | 'MEDICAL_EMERGENCY'
  | 'DETOUR'
  | 'SOS';

export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type IncidentStatus = 'ACTIVE' | 'RESOLVED';

export interface Incident {
  id: string; // UUID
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
  closureDate: string; // YYYY-MM-DD
  reasonCategory: string; // e.g. "MONSOON_RED_ALERT"
  officialAnnouncementText: string;
  cancelActiveTrips: boolean;
}
