/**
 * Organization, School, and Campus Types for SchoolRide
 */

export type OrganizationType = 'SCHOOL' | 'OPERATOR' | 'SOCIETY';
export type OrganizationStatus = 'ACTIVE' | 'SUSPENDED';

export interface Organization {
  id: string; // UUID
  name: string;
  slug: string; // Unique subdomain prefix (e.g. dps-hyderabad)
  orgType: OrganizationType;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface SchoolCampus {
  id: string;
  organizationId: string;
  name: string;
  code: string; // Unique within organization (e.g. GACHIBOWLI-01)
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number; // Default 200m
  contactPhone: string;
  address?: string;
  createdAt: string;
  updatedAt?: string;
}
