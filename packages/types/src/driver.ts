/**
 * Driver and Attendant Types for SchoolRide
 */

export type PersonnelVerificationStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED';

export interface Driver {
  id: string; // UUID
  profileId: string;
  organizationId: string;
  licenseNumber: string;
  licenseExpiry: string; // YYYY-MM-DD
  badgeNumber?: string;
  isLocked: boolean;
  consecutivePinFailures: number;
  verificationStatus: PersonnelVerificationStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface Attendant {
  id: string; // UUID
  profileId: string;
  organizationId: string;
  employeeId?: string;
  verificationStatus: PersonnelVerificationStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface DriverShiftSession {
  shiftSessionToken: string;
  driverId: string;
  vehiclePlateNumber: string;
  assignedTripId: string;
  expiresAt: string;
}
