import type { StudentManifestItem } from '../types';
import { offlineQueue } from './offline-queue.service';
import { VerifyHandoverPinSchema } from '@schoolride/validators';

const INITIAL_MANIFEST: StudentManifestItem[] = [
  {
    id: 'stu-101',
    name: 'Aarav Sharma',
    admissionNumber: 'DPS-2024-0101',
    grade: 'Grade 4',
    section: 'A',
    stopId: 'st-1',
    stopName: 'Road No. 10 Junction',
    stopSequence: 1,
    boardingStatus: 'PENDING',
    primaryGuardianName: 'Rajesh Sharma',
    primaryGuardianPhone: '+919876543210',
    authorizedPickups: [
      { id: 'app-1', fullName: 'Rajesh Sharma', relationship: 'Father', phone: '+919876543210' },
      { id: 'app-2', fullName: 'Sunita Sharma', relationship: 'Mother', phone: '+919876543211' },
      { id: 'app-3', fullName: 'Mahesh Sharma', relationship: 'Uncle', phone: '+919876543212' },
    ],
    temporaryHandover: {
      pin: '7829',
      authorizedName: 'Kavita Verma (Neighbor)',
      authorizedPhone: '+919876543299',
      validDate: new Date().toISOString().split('T')[0],
    },
  },
  {
    id: 'stu-102',
    name: 'Diya Patel',
    admissionNumber: 'DPS-2024-0102',
    grade: 'Grade 3',
    section: 'B',
    stopId: 'st-1',
    stopName: 'Road No. 10 Junction',
    stopSequence: 1,
    boardingStatus: 'PENDING',
    primaryGuardianName: 'Amit Patel',
    primaryGuardianPhone: '+919876543220',
    authorizedPickups: [
      { id: 'app-4', fullName: 'Amit Patel', relationship: 'Father', phone: '+919876543220' },
      { id: 'app-5', fullName: 'Geeta Patel', relationship: 'Mother', phone: '+919876543221' },
    ],
  },
  {
    id: 'stu-103',
    name: 'Vihaan Reddy',
    admissionNumber: 'DPS-2024-0103',
    grade: 'Grade 5',
    section: 'C',
    stopId: 'st-2',
    stopName: 'Journalist Colony',
    stopSequence: 2,
    boardingStatus: 'PENDING',
    primaryGuardianName: 'Suresh Reddy',
    primaryGuardianPhone: '+919876543230',
    authorizedPickups: [
      { id: 'app-6', fullName: 'Suresh Reddy', relationship: 'Father', phone: '+919876543230' },
    ],
  },
  {
    id: 'stu-104',
    name: 'Ananya Rao',
    admissionNumber: 'DPS-2024-0104',
    grade: 'Grade 2',
    section: 'A',
    stopId: 'st-3',
    stopName: 'Road No. 36 Circle',
    stopSequence: 3,
    boardingStatus: 'PENDING',
    primaryGuardianName: 'Venkatesh Rao',
    primaryGuardianPhone: '+919876543240',
    authorizedPickups: [
      { id: 'app-7', fullName: 'Venkatesh Rao', relationship: 'Father', phone: '+919876543240' },
      { id: 'app-8', fullName: 'Padma Rao', relationship: 'Mother', phone: '+919876543241' },
    ],
  },
];

type ManifestListener = (manifest: StudentManifestItem[]) => void;

class StudentBoardingService {
  private manifest: StudentManifestItem[] = [...INITIAL_MANIFEST];
  private listeners: Set<ManifestListener> = new Set();
  private activeTripId = 'trip-active-001';

  public subscribe(listener: ManifestListener): () => void {
    this.listeners.add(listener);
    listener([...this.manifest]);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l([...this.manifest]));
  }

  public getManifest(): StudentManifestItem[] {
    return [...this.manifest];
  }

  public getStudentsByStop(stopId: string): StudentManifestItem[] {
    return this.manifest.filter((s) => s.stopId === stopId);
  }

  public confirmBoarding(studentId: string, stopId: string) {
    const student = this.manifest.find((s) => s.id === studentId);
    if (!student) return;

    student.boardingStatus = 'BOARDED';
    this.notify();

    // Enqueue safety event
    offlineQueue.enqueue(
      'BOARDING',
      this.activeTripId,
      {
        studentId,
        stopId,
        admissionNumber: student.admissionNumber,
        recordedAt: new Date().toISOString(),
      },
      studentId
    );
  }

  public confirmDropOff(studentId: string, stopId: string, pickupPersonId?: string) {
    const student = this.manifest.find((s) => s.id === studentId);
    if (!student) return;

    student.boardingStatus = 'DROPPED';
    this.notify();

    // Enqueue safety event
    offlineQueue.enqueue(
      'DROP_OFF',
      this.activeTripId,
      {
        studentId,
        stopId,
        admissionNumber: student.admissionNumber,
        pickupPersonId: pickupPersonId || 'PRIMARY_GUARDIAN',
        recordedAt: new Date().toISOString(),
      },
      studentId
    );
  }

  public toggleAbsence(studentId: string, isAbsent: boolean) {
    const student = this.manifest.find((s) => s.id === studentId);
    if (!student) return;

    student.boardingStatus = isAbsent ? 'ABSENT' : 'PENDING';
    this.notify();

    // Enqueue absence report event
    offlineQueue.enqueue(
      'ABSENCE',
      this.activeTripId,
      {
        studentId,
        isAbsent,
        recordedAt: new Date().toISOString(),
      },
      studentId
    );
  }

  public verifyTemporaryHandoverPin(
    studentId: string,
    enteredPin: string
  ): { success: boolean; message: string; recipientName?: string } {
    if (!/^\d{4}$/.test(enteredPin)) {
      return { success: false, message: 'Handover PIN must be exactly 4 digits' };
    }

    const student = this.manifest.find((s) => s.id === studentId);
    if (!student || !student.temporaryHandover) {
      return { success: false, message: 'No temporary handover authorization registered for this student today' };
    }

    if (student.temporaryHandover.pin !== enteredPin) {
      return { success: false, message: 'Incorrect 4-digit Handover PIN. Custody transfer rejected.' };
    }

    // Handover PIN matched: auto-confirm drop-off
    student.boardingStatus = 'DROPPED';
    this.notify();

    offlineQueue.enqueue(
      'DROP_OFF',
      this.activeTripId,
      {
        studentId,
        handoverPinVerified: true,
        recipientName: student.temporaryHandover.authorizedName,
        recipientPhone: student.temporaryHandover.authorizedPhone,
        recordedAt: new Date().toISOString(),
      },
      studentId
    );

    return {
      success: true,
      message: `Verified! Handover authorized to ${student.temporaryHandover.authorizedName}`,
      recipientName: student.temporaryHandover.authorizedName,
    };
  }

  public resetManifest() {
    this.manifest = INITIAL_MANIFEST.map((s) => ({ ...s, boardingStatus: 'PENDING' }));
    this.notify();
  }
}

export const studentBoardingService = new StudentBoardingService();
