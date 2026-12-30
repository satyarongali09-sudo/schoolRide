import type {
  TripStatus,
  BoardingStatus,
  TripSessionType,
  IncidentSeverity,
  IncidentCategory,
} from '@schoolride/types';
import type { TelemetryHealth } from '../components/TelemetryStatusPill';

export type { BoardingStatus, TripStatus, TripSessionType, IncidentSeverity, IncidentCategory, TelemetryHealth };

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
  isDemoMode?: boolean;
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

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface RouteStopInfo {
  id: string;
  routeId: string;
  sequenceIndex: number;
  stopName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  plannedArrivalTime: string;
}

export type StopArrivalStatus = 'PENDING' | 'APPROACHING' | 'ARRIVED' | 'DEPARTED';

export interface TripStopArrival {
  routeStopId: string;
  status: StopArrivalStatus;
  reachedAt: string;
  resolvedAddress?: string | null;
}

export interface LiveLocationFix {
  latitude: number;
  longitude: number;
  speedKmh: number;
  heading: number;
  accuracyMeters: number;
  batteryPct: number;
  isCharging?: boolean;
  deviceTimestamp: string;
  serverReceivedAt?: string;
}

export interface ActiveTripContext {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolLatitude: number;
  schoolLongitude: number;
  schoolPhone: string;
  routeId: string;
  routeName: string;
  routeType: string;
  vehicleId: string;
  vehiclePlate: string;
  vehicleCapacity: number;
  driverName: string;
  attendantName: string;
  attendantPhone: string;
  sessionType: TripSessionType;
  status: TripStatus;
  scheduledStart: string;
  actualStart?: string | null;
  stops: RouteStopInfo[];
  stopArrivals: Record<string, TripStopArrival>;
  liveLocation?: LiveLocationFix | null;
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
    pin?: string;
    pinHash?: string;
    authorizedName: string;
    authorizedPhone: string;
    validDate: string;
    status?: 'PENDING' | 'VERIFIED' | 'EXPIRED';
  };
}

export interface ParentChildView {
  studentId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  admissionNumber: string;
  grade: string;
  section: string;
  schoolId: string;
  schoolName: string;
  schoolContactPhone: string;
  schoolLatitude: number;
  schoolLongitude: number;
  routeId: string | null;
  routeName: string;
  assignedStopId: string | null;
  assignedStopName: string;
  assignedStopSequence: number;
  assignedStopLat: number | null;
  assignedStopLng: number | null;
  plannedArrivalTime: string | null;
  boardingStatus: BoardingStatus;
  markedAt: string | null;
  activeTrip: ActiveTripContext | null;
  campusClosureBanner?: string | null;
}

export interface AbsenceRecord {
  id: string;
  studentId: string;
  absenceDate: string;
  session: 'MORNING' | 'AFTERNOON' | 'BOTH';
  reason: string;
  createdAt: string;
}

export interface TemporaryStopChangeRequest {
  id: string;
  studentId: string;
  effectiveDate: string;
  session: TripSessionType;
  originalStopId: string;
  targetStopId: string;
  targetStopName?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

export interface AuthorizedPickupPerson {
  id: string;
  studentId: string;
  fullName: string;
  phoneNumber: string;
  relationshipDescription: string;
  photographUrl: string;
  idProofType?: string | null;
  isActive: boolean;
}

export interface EmergencyContact {
  id: string;
  studentId: string;
  contactName: string;
  phoneNumber: string;
  relationshipDescription: string;
  priorityOrder: number;
}

export interface HandoverPinRecord {
  id: string;
  studentId: string;
  authorizedDate: string;
  recipientName: string;
  recipientPhone: string;
  pin?: string;
  status: 'PENDING' | 'VERIFIED' | 'EXPIRED';
  createdAt: string;
}

export interface AppNotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'TRANSIT' | 'CUSTODY' | 'EMERGENCY' | 'ANNOUNCEMENT';
  sentAt: string;
  isRead: boolean;
  metadata?: Record<string, any> | null;
}

export interface RouteWeatherInfo {
  temperatureC: number;
  windSpeedKmh: number;
  precipitationMm: number;
  weatherCode: number;
  conditionLabel: string;
  iconName: string;
  hasWeatherAdvisory: boolean;
  advisoryMessage?: string;
  fetchedAt: string;
}

export interface RouteAirQualityInfo {
  usAqi: number;
  pm25: number;
  pm10: number;
  category: 'GOOD' | 'MODERATE' | 'SENSITIVE' | 'UNHEALTHY';
  label: string;
  isAdvisory: boolean;
  advisoryMessage?: string;
  fetchedAt: string;
}

export interface OsrmRouteResult {
  coordinates: LatLng[];
  distanceKm: number;
  durationMinutes: number;
  source: 'OSRM' | 'FALLBACK';
}

export interface PreTripChecklistState {
  brakesChecked: boolean;
  emergencyExitChecked: boolean;
  firstAidKitChecked: boolean;
  fireExtinguisherChecked: boolean;
  odometerKm?: string;
  completedAt?: string;
}

export interface QueuedSafetyEvent {
  id: string;
  sequenceNumber: number;
  eventType:
    | 'BOARDING'
    | 'DROP_OFF'
    | 'ABSENCE'
    | 'NO_SHOW'
    | 'HANDOVER'
    | 'INCIDENT'
    | 'PRE_TRIP'
    | 'TRIP_START'
    | 'TRIP_END'
    | 'STOP_EVENT'
    | 'TELEMETRY';
  tripId: string;
  studentId?: string;
  payload: Record<string, any>;
  timestamp: string;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
  retryCount: number;
  errorMessage?: string;
}

export type GPSFailureCode =
  | 'PERMISSION_DENIED'
  | 'APPROXIMATE_ONLY'
  | 'LOCATION_SERVICES_DISABLED'
  | 'HIGH_ACCURACY_SETTINGS_NEEDED'
  | 'GPS_UNAVAILABLE';

export interface GPSStatus {
  isTracking: boolean;
  latitude: number | null;
  longitude: number | null;
  speedKmh: number;
  accuracyMeters: number | null;
  heading: number | null;
  batteryPct: number;
  batteryTempC?: number;
  isStale: boolean;
  isSimulated?: boolean;
  lastFixTime: string | null;
  samplingMode?: 'CRUISING' | 'CONGESTED' | 'STATIONARY' | 'THERMAL_THROTTLE';
  failureCode?: GPSFailureCode | null;
  failureMessage?: string | null;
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
