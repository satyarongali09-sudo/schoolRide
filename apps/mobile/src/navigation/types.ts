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
};

export type AttendantStackParamList = {
  AttendantHome: undefined;
  StopRoster: undefined;
};

export type ParentStackParamList = {
  ParentHome: undefined;
};

export type RootStackParamList = {
  AuthStack: undefined;
  PendingApproval: undefined;
  RoleSelect: undefined;
  DriverStack: undefined;
  AttendantStack: undefined;
  ParentStack: undefined;
};
