/**
 * Student Absence and Temporary Stop Change Types for SchoolRide
 */
export type AbsenceSession = 'MORNING' | 'AFTERNOON' | 'BOTH';
export type StopChangeStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export interface StudentAbsence {
    id: string;
    studentId: string;
    guardianId: string;
    absenceDate: string;
    session: AbsenceSession;
    reason?: string;
    createdAt: string;
}
export interface TemporaryStopChange {
    id: string;
    studentId: string;
    effectiveDate: string;
    session: 'MORNING' | 'AFTERNOON';
    originalStopId: string;
    targetStopId: string;
    requestedByGuardianId: string;
    status: StopChangeStatus;
    approvedByProfileId?: string;
    createdAt: string;
}
//# sourceMappingURL=absence.d.ts.map