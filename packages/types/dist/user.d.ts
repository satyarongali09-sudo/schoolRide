/**
 * User, Roles and Identity Types for SchoolRide
 */
export type Role = 'SUPER_ADMIN' | 'ORG_ADMIN' | 'SCHOOL_ADMIN' | 'COLLEGE_ADMIN' | 'TRANSPORT_MANAGER' | 'DISPATCHER' | 'DRIVER' | 'ATTENDANT' | 'PRIMARY_PARENT' | 'SECONDARY_GUARDIAN';
export interface UserProfile {
    id: string;
    phoneNumber: string;
    fullName: string;
    email?: string | null;
    avatarUrl: string | null;
    isPhoneVerified: boolean;
    isActive: boolean;
    createdAt: string;
    updatedAt?: string;
}
export interface UserRoleAssignment {
    id: string;
    profileId: string;
    organizationId: string;
    schoolId: string | null;
    role: Role;
    createdAt: string;
}
export interface AuthSessionUser {
    id: string;
    phoneNumber: string;
    fullName: string;
    roles: Role[];
    organizationId?: string;
    schoolId?: string;
}
//# sourceMappingURL=user.d.ts.map