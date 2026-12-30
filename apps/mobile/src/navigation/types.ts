/**
 * SchoolRide Mobile Navigation Type Definitions
 */

export type AuthStackParamList = {
  PhoneOtp: undefined;
  ShiftPinLogin: undefined;
};

export type DriverStackParamList = {
  DriverHome: undefined;
  PreTripChecklist: undefined;
  ActiveTrip: undefined;
  TripSummary: undefined;
  DriverNotifications: undefined;
  DriverProfile: undefined;
};

export type AttendantStackParamList = {
  AttendantHome: undefined;
  StopRoster: undefined;
  UnresolvedExceptions: undefined;
  AttendantNotifications: undefined;
  AttendantProfile: undefined;
};

export type ParentTabParamList = {
  ParentHomeTab: undefined;
  ParentLiveMapTab: { studentId?: string } | undefined;
  ParentAlertsTab: undefined;
  ParentFamilyTab: undefined;
};

export type ParentStackParamList = {
  ParentTabs: undefined;
  ParentLiveMap: { studentId?: string } | undefined;
  ParentAbsence: { studentId?: string } | undefined;
  ParentHandoverPin: { studentId?: string } | undefined;
  ParentProfile: undefined;
};

export type RootStackParamList = {
  AuthStack: undefined;
  PendingApproval: undefined;
  RoleSelect: undefined;
  DriverStack: undefined;
  AttendantStack: undefined;
  ParentStack: undefined;
};
