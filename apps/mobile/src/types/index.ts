import type { 
  TripStatus, 
  BoardingStatus, 
  TripSessionType, 
  IncidentSeverity,
  IncidentCategory,
  Role as CoreRole,
} from '@schoolride/types';

export type { BoardingStatus, TripStatus, TripSessionType, IncidentSeverity, IncidentCategory };

/** Supported role experiences in the Android client */
export type MobileRole = 'DRIVER' | 'ATTENDANT' | 'PARENT';

/** Backwards-compatible alias */
export type UserRole = MobileRole;

export type MembershipStatus = 
  | 'IDLE' 
  | 'LOADING' 
  | 'APPROVED' 
  | 'PENDING' 
  | 'DENIED' 
  | 'UNLINKED';

export interface AuthoritativeDriverInfo {
  id: string;
  licenseNumber: string;
  verificationStatus: 'PENDING' | 'APPROVED' | 'SUSPENDED';
  isLocked: boolean;
}

export interface AuthoritativeAttendantInfo {
  id: string;
  employeeId?: string | null;
  verificationStatus: 'PENDING' | 'APPROVED' | 'SUSPENDED';
}

export interface AuthoritativeGuardianInfo {
  id: string;
  linkedStudentsCount: number;
}

export interface AuthoritativeMembership {
  profileId: string;
  fullName: string;
  phoneNumber: string;
  approvedRoles: MobileRole[];
  activeRole: MobileRole | null;
  membershipStatus: MembershipStatus;
  organizationId: string | null;
  organizationName: string | null;
  schoolId: string | null;
  schoolName: string | null;
  driver?: AuthoritativeDriverInfo | null;
  attendant?: AuthoritativeAttendantInfo | null;
  guardian?: AuthoritativeGuardianInfo | null;
}

export interface MobileSession {
  driverId: string;
  name: string;
  phone: string;
  role: MobileRole;
  isVerified: boolean;
  assignedVehicleId: string;
  assignedVehicleNumber: string;
  assignedRouteId: string;
  assignedRouteName: string;
  token: string;
  shiftPinConfigured: boolean;
}

export interface StudentManifestItem {
  id: string;
  name: string;
  admissionNumber: string;
  grade: string;
  section: string;
  stopId: string;
  stopName: string;
  stopSequence: number;
  boardingStatus: BoardingStatus;
  primaryGuardianName: string;
  primaryGuardianPhone: string;
  authorizedPickups: {
    id: string;
    fullName: string;
    relationship: string;
    phone: string;
    photoUrl?: string;
  }[];
  temporaryHandover?: {
    pin: string;
    authorizedName: string;
    authorizedPhone: string;
    validDate: string;
  };
}

export interface PreTripChecklistState {
  brakesChecked: boolean;
  emergencyExitChecked: boolean;
  firstAidKitChecked: boolean;
  fireExtinguisherChecked: boolean;
  completedAt?: string;
}

export interface QueuedSafetyEvent {
  id: string;
  sequenceNumber: number;
  eventType: 'BOARDING' | 'DROP_OFF' | 'ABSENCE' | 'INCIDENT' | 'PRE_TRIP' | 'TRIP_START' | 'TRIP_END';
  tripId: string;
  studentId?: string;
  payload: Record<string, any>;
  timestamp: string;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
  retryCount: number;
  errorMessage?: string;
}

export interface GPSStatus {
  isTracking: boolean;
  latitude: number | null;
  longitude: number | null;
  speedKmh: number;
  accuracyMeters: number | null;
  heading: number | null;
  batteryPct: number;
  isStale: boolean;
  lastFixTime: string | null;
}

export type ActiveScreen = 
  | 'PHONE_OTP'
  | 'SHIFT_PIN'
  | 'ROLE_SELECT'
  | 'PENDING_APPROVAL'
  | 'DRIVER_HOME'
  | 'PRE_TRIP_CHECKLIST'
  | 'DRIVER_ACTIVE_TRIP'
  | 'DRIVER_TRIP_SUMMARY'
  | 'ATTENDANT_HOME'
  | 'ATTENDANT_STOP_ROSTER'
  | 'ATTENDANT_INCIDENT'
  | 'PARENT_HOME';
