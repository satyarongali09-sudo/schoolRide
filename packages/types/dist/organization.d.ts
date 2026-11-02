/**
 * Organization, School, and Campus Types for SchoolRide
 */
export type OrganizationType = 'SCHOOL' | 'OPERATOR' | 'SOCIETY';
export type OrganizationStatus = 'ACTIVE' | 'SUSPENDED';
export interface Organization {
    id: string;
    name: string;
    slug: string;
    orgType: OrganizationType;
    status: OrganizationStatus;
    createdAt: string;
    updatedAt?: string;
}
export interface SchoolCampus {
    id: string;
    organizationId: string;
    name: string;
    code: string;
    latitude: number;
    longitude: number;
    geofenceRadiusMeters: number;
    contactPhone: string;
    address?: string;
    createdAt: string;
    updatedAt?: string;
}
//# sourceMappingURL=organization.d.ts.map