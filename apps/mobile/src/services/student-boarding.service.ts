/**
 * SchoolRide Student Boarding & Custody Verification Service
 * Supports <50ms optimistic curbside taps, 90-second No-Show protocol,
 * SHA-256 offline Handover PIN verification with 3-attempt lockout, and Supabase + SQLite sync.
 */

import * as Crypto from 'expo-crypto';
import type { StudentManifestItem } from '../types';
import { offlineQueue } from './offline-queue.service';
import { databaseService } from './database.service';
import { demoBusService, DEMO_TRIP_ID } from './demo-bus.service';
import { tripService } from './trip.service';
import { supabase } from './supabase';

type ManifestListener = (manifest: StudentManifestItem[]) => void;

const INITIAL_MANIFEST: StudentManifestItem[] = demoBusService.getRoster();

class StudentBoardingService {
  private manifest: StudentManifestItem[] = INITIAL_MANIFEST.map((s) => ({ ...s }));
  private listeners = new Set<ManifestListener>();
  private activeTripId = DEMO_TRIP_ID;
  private isDemoMode = false;
  private handoverAttempts = new Map<string, number>();

  public setDemoMode(enabled: boolean): void {
    this.isDemoMode = enabled;
    if (enabled) {
      this.activeTripId = DEMO_TRIP_ID;
      this.manifest = demoBusService.getRoster();
      this.notify();
    }
  }

  public setActiveTripId(tripId: string): void {
    this.activeTripId = tripId;
  }

  public getActiveTripId(): string {
    return this.activeTripId;
  }

  public async loadForTrip(tripId: string): Promise<void> {
    this.activeTripId = tripId;
    const loaded = await tripService.loadTripRoster(tripId);
    if (loaded.length > 0) {
      this.manifest = loaded;
      this.notify();
    } else {
      const cached = databaseService.getRosterCache();
      if (cached.length > 0) {
        this.manifest = cached;
        this.notify();
      }
    }
  }

  public subscribe(listener: ManifestListener): () => void {
    this.listeners.add(listener);
    listener([...this.manifest]);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    databaseService.saveRosterCache(this.manifest);
    this.listeners.forEach((l) => l([...this.manifest]));
  }

  public getManifest(): StudentManifestItem[] {
    return [...this.manifest];
  }

  public getUnresolvedCount(): number {
    return this.manifest.filter((s) => s.boardingStatus === 'PENDING').length;
  }

  public getStudentsByStop(stopId: string): StudentManifestItem[] {
    return this.manifest.filter((s) => s.stopId === stopId);
  }

  public confirmBoarding(
    studentId: string,
    stopId: string,
    coords?: { latitude: number; longitude: number }
  ): void {
    const student = this.manifest.find((s) => s.id === studentId);
    if (!student || student.boardingStatus === 'BOARDED') return;

    student.boardingStatus = 'BOARDED';
    this.notify();

    if (this.isDemoMode) {
      demoBusService.updateStudentStatus(studentId, 'BOARDED');
    }

    offlineQueue.enqueue(
      'BOARDING',
      this.activeTripId,
      {
        studentId,
        stopId,
        admissionNumber: student.admissionNumber,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        recordedAt: new Date().toISOString(),
      },
      studentId
    );
  }

  public confirmDropOff(
    studentId: string,
    stopId: string,
    pickupPersonId?: string,
    coords?: { latitude: number; longitude: number }
  ): void {
    const student = this.manifest.find((s) => s.id === studentId);
    if (!student || student.boardingStatus === 'DROPPED') return;

    student.boardingStatus = 'DROPPED';
    this.notify();

    if (this.isDemoMode) {
      demoBusService.updateStudentStatus(studentId, 'DROPPED');
    }

    offlineQueue.enqueue(
      'DROP_OFF',
      this.activeTripId,
      {
        studentId,
        stopId,
        admissionNumber: student.admissionNumber,
        pickupPersonId: pickupPersonId || 'PRIMARY_GUARDIAN',
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        recordedAt: new Date().toISOString(),
      },
      studentId
    );
  }

  public markNoShow(
    studentId: string,
    stopId: string,
    coords?: { latitude: number; longitude: number }
  ): void {
    const student = this.manifest.find((s) => s.id === studentId);
    if (!student) return;

    student.boardingStatus = 'NO_SHOW';
    this.notify();

    if (this.isDemoMode) {
      demoBusService.updateStudentStatus(studentId, 'NO_SHOW');
    }

    offlineQueue.enqueue(
      'NO_SHOW',
      this.activeTripId,
      {
        studentId,
        stopId,
        waitProtocolSeconds: 90,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        recordedAt: new Date().toISOString(),
      },
      studentId
    );
  }

  public toggleAbsence(studentId: string, isAbsent: boolean): void {
    const student = this.manifest.find((s) => s.id === studentId);
    if (!student) return;

    student.boardingStatus = isAbsent ? 'ABSENT' : 'PENDING';
    this.notify();

    if (this.isDemoMode) {
      demoBusService.updateStudentStatus(studentId, student.boardingStatus);
    }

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

  /**
   * Synchronous PIN verification (retained for unit test compatibility + instant local check).
   */
  public verifyTemporaryHandoverPin(
    studentId: string,
    enteredPin: string
  ): { success: boolean; message: string; recipientName?: string; locked?: boolean } {
    if (!/^\d{4}$/.test(enteredPin)) {
      return { success: false, message: 'Handover PIN must be exactly 4 digits' };
    }

    const attempts = this.handoverAttempts.get(studentId) ?? 0;
    if (attempts >= 3) {
      return {
        success: false,
        locked: true,
        message: 'Custody handover locked after 3 failed PIN attempts. Contact primary parent & school dispatch.',
      };
    }

    const student = this.manifest.find((s) => s.id === studentId);
    if (!student || !student.temporaryHandover) {
      return {
        success: false,
        message: 'No temporary handover authorization registered for this student today',
      };
    }

    if (student.temporaryHandover.pin && student.temporaryHandover.pin !== enteredPin) {
      const nextAttempts = attempts + 1;
      this.handoverAttempts.set(studentId, nextAttempts);
      const remaining = 3 - nextAttempts;
      return {
        success: false,
        locked: remaining <= 0,
        message:
          remaining <= 0
            ? 'INVALID PIN — 3 failures reached. Custody locked. Do not release child!'
            : `Incorrect 4-digit Handover PIN. ${remaining} attempt(s) remaining.`,
      };
    }

    this.handoverAttempts.delete(studentId);
    student.boardingStatus = 'DROPPED';
    if (student.temporaryHandover) {
      student.temporaryHandover.status = 'VERIFIED';
    }
    this.notify();

    if (this.isDemoMode) {
      demoBusService.updateStudentStatus(studentId, 'DROPPED');
    }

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

  /**
   * Online-first + offline SHA-256 fallback handover PIN verification.
   */
  public async verifyHandoverPinAsync(
    studentId: string,
    enteredPin: string
  ): Promise<{ success: boolean; message: string; recipientName?: string; locked?: boolean }> {
    if (!/^\d{4}$/.test(enteredPin)) {
      return { success: false, message: 'Handover PIN must be exactly 4 digits' };
    }

    const attempts = this.handoverAttempts.get(studentId) ?? 0;
    if (attempts >= 3) {
      return {
        success: false,
        locked: true,
        message: 'Custody handover locked after 3 failed attempts. Contact primary parent immediately.',
      };
    }

    const student = this.manifest.find((s) => s.id === studentId);
    if (!student || !student.temporaryHandover) {
      return {
        success: false,
        message: 'No temporary handover authorization registered for this student today.',
      };
    }

    if (!this.isDemoMode) {
      try {
        const { data, error } = await supabase.rpc('verify_student_handover_pin', {
          p_trip_id: this.activeTripId,
          p_student_id: studentId,
          p_entered_pin: enteredPin,
        });
        if (!error && data) {
          if (data.verified) {
            this.handoverAttempts.delete(studentId);
            student.boardingStatus = 'DROPPED';
            student.temporaryHandover.status = 'VERIFIED';
            this.notify();
            return {
              success: true,
              message: data.message || `Verified! Handover to ${data.recipient_name}`,
              recipientName: data.recipient_name,
            };
          } else {
            const nextAttempts = attempts + 1;
            this.handoverAttempts.set(studentId, nextAttempts);
            return {
              success: false,
              locked: nextAttempts >= 3,
              message: data.message || 'Invalid 4-digit Handover PIN.',
            };
          }
        }
      } catch {
        // Offline: validate locally against pre-synced SHA-256 hash
      }
    }

    if (student.temporaryHandover.pinHash) {
      const enteredHash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        enteredPin
      );
      if (enteredHash !== student.temporaryHandover.pinHash) {
        const nextAttempts = attempts + 1;
        this.handoverAttempts.set(studentId, nextAttempts);
        return {
          success: false,
          locked: nextAttempts >= 3,
          message: `INVALID PIN. ${Math.max(0, 3 - nextAttempts)} attempt(s) remaining. Do not release child.`,
        };
      }
      student.temporaryHandover.pin = enteredPin;
    }

    return this.verifyTemporaryHandoverPin(studentId, enteredPin);
  }

  public resetManifest(): void {
    this.handoverAttempts.clear();
    this.manifest = INITIAL_MANIFEST.map((s) => ({ ...s, boardingStatus: 'PENDING' }));
    this.notify();
  }
}

export const studentBoardingService = new StudentBoardingService();
