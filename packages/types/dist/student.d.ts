/**
 * Student, Guardian, and Custody Types for SchoolRide
 */
export type StudentStatus = 'ACTIVE' | 'TRANSPORT_SUSPENDED' | 'ALUMNI';
export type GuardianRelationship = 'FATHER' | 'MOTHER' | 'COURT_GUARDIAN' | 'OTHER';
export type HandoverStatus = 'PENDING' | 'VERIFIED' | 'EXPIRED';
export interface Student {
    id: string;
    schoolId: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    grade: string;
    section: string;
    status: StudentStatus;
    createdAt: string;
    updatedAt?: string;
}
export interface Guardian {
    id: string;
    profileId: string;
    isLegalGuardian: boolean;
    address?: string;
    createdAt: string;
}
export interface StudentGuardianLink {
    id: string;
    studentId: string;
    guardianId: string;
    relationshipType: GuardianRelationship;
    isPrimary: boolean;
    receivesAlerts: boolean;
    canAuthorizePickup: boolean;
    createdAt: string;
}
export interface AuthorizedPickupPerson {
    id: string;
    studentId: string;
    fullName: string;
    phoneNumber: string;
    relationshipDescription: string;
    photographUrl: string;
    idProofType?: string;
    isActive: boolean;
    createdByGuardianId: string;
    createdAt: string;
}
export interface StudentEmergencyContact {
    id: string;
    studentId: string;
    contactName: string;
    phoneNumber: string;
    relationshipDescription: string;
    priorityOrder: number;
    createdAt: string;
}
export interface TemporaryHandoverRecord {
    id: string;
    studentId: string;
    authorizedDate: string;
    tripId?: string;
    recipientName: string;
    recipientPhone: string;
    status: HandoverStatus;
    verifiedByAttendantId?: string;
    verifiedAt?: string;
    createdAt: string;
}
//# sourceMappingURL=student.d.ts.map