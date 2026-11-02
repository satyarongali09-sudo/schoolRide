/**
 * Student Absence and Temporary Stop Change Types for SchoolRide
 */

export type AbsenceSession = 'MORNING' | 'AFTERNOON' | 'BOTH';
export type StopChangeStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface StudentAbsence {
  id: string; // UUID
  studentId: string;
  guardianId: string;
  absenceDate: string; // YYYY-MM-DD
  session: AbsenceSession;
  reason?: string;
  createdAt: string;
}

export interface TemporaryStopChange {
  id: string; // UUID
  studentId: string;
  effectiveDate: string; // YYYY-MM-DD
  session: 'MORNING' | 'AFTERNOON';
  originalStopId: string;
  targetStopId: string;
  requestedByGuardianId: string;
  status: StopChangeStatus;
  approvedByProfileId?: string;
  createdAt: string;
}
