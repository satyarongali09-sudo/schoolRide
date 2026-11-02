/**
 * Vehicle and Compliance Document Types for SchoolRide
 */
export type VehicleType = 'BUS' | 'MINIBUS' | 'VAN' | 'AUTO';
export type VehicleStatus = 'ACTIVE' | 'MAINTENANCE' | 'GROUNDED';
export type DocumentType = 'FITNESS_CERTIFICATE' | 'INSURANCE' | 'PERMIT' | 'REGISTRATION_RC' | 'POLLUTION_PUC';
export type DocumentVerificationStatus = 'VERIFIED' | 'PENDING_REVIEW' | 'EXPIRED';
export interface Vehicle {
    id: string;
    organizationId: string;
    schoolId?: string | null;
    plateNumber: string;
    vehicleType: VehicleType;
    passengerCapacity: number;
    status: VehicleStatus;
    createdAt: string;
    updatedAt?: string;
}
export interface VehicleDocument {
    id: string;
    vehicleId: string;
    documentType: DocumentType;
    documentNumber: string;
    expiryDate: string;
    documentUrl: string;
    verificationStatus: DocumentVerificationStatus;
    createdAt: string;
}
//# sourceMappingURL=vehicle.d.ts.map