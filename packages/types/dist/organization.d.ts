/**
 * Organization, School, and Campus Types for SchoolRide
 */
export type OrganizationType = 'SCHOOL' | 'COLLEGE' | 'OPERATOR' | 'SOCIETY';
export type OrganizationStatus = 'ACTIVE' | 'PENDING_APPROVAL' | 'SUSPENDED';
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
export interface InstitutionRegistrationRecord {
    id: string;
    organizationId: string;
    institutionType: OrganizationType;
    institutionName: string;
    officialEmail: string;
    contactPhone: string;
    adminName: string;
    adminDesignation?: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    approxStudents: number;
    approxVehicles: number;
    status: OrganizationStatus;
    reviewedBy?: string;
    reviewedAt?: string;
    rejectionReason?: string;
    createdAt: string;
    updatedAt?: string;
}
//# sourceMappingURL=organization.d.ts.map