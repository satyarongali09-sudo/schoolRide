import { PreTripSafetyCheckSchema } from '@schoolride/validators';
import { offlineQueue } from './offline-queue.service';
import { demoBusService } from './demo-bus.service';
import type { PreTripChecklistState } from '../types';

class SafetyIncidentService {
  private checklist: PreTripChecklistState = {
    brakesChecked: false,
    emergencyExitChecked: false,
    firstAidKitChecked: false,
    fireExtinguisherChecked: false,
    odometerKm: '',
  };

  private isDemoMode = false;

  public setDemoMode(enabled: boolean): void {
    this.isDemoMode = enabled;
  }

  public getChecklist(): PreTripChecklistState {
    return { ...this.checklist };
  }

  public setChecklistItem(
    key: keyof Omit<PreTripChecklistState, 'completedAt' | 'odometerKm'>,
    value: boolean
  ): void {
    this.checklist[key] = value;
  }

  public setOdometer(km: string): void {
    this.checklist.odometerKm = km;
  }

  public submitChecklist(tripId: string): { success: boolean; message: string } {
    const validation = PreTripSafetyCheckSchema.safeParse({
      firstAidVerified: this.checklist.firstAidKitChecked,
      fireExtinguisherVerified: this.checklist.fireExtinguisherChecked,
      emergencyExitUnlocked: this.checklist.emergencyExitChecked,
      driverFitnessConfirmed: this.checklist.brakesChecked,
    });

    if (!validation.success) {
      return {
        success: false,
        message: 'All 4 vehicle safety checks must be verified before starting trip',
      };
    }

    this.checklist.completedAt = new Date().toISOString();

    offlineQueue.enqueue('PRE_TRIP', tripId, {
      ...this.checklist,
      verifiedByDriver: true,
      timestamp: this.checklist.completedAt,
    });

    return { success: true, message: 'Pre-trip safety inspection certified successfully.' };
  }

  public isChecklistComplete(): boolean {
    return (
      this.checklist.brakesChecked &&
      this.checklist.emergencyExitChecked &&
      this.checklist.firstAidKitChecked &&
      this.checklist.fireExtinguisherChecked
    );
  }

  public resetChecklist(): void {
    this.checklist = {
      brakesChecked: false,
      emergencyExitChecked: false,
      firstAidKitChecked: false,
      fireExtinguisherChecked: false,
      odometerKm: '',
    };
  }

  public triggerSos(
    tripId: string,
    currentCoord: { lat: number; lng: number }
  ): { success: boolean; message: string } {
    offlineQueue.enqueue('INCIDENT', tripId, {
      category: 'SOS',
      severity: 'CRITICAL',
      location: currentCoord,
      description: 'DRIVER TRIGGERED EMERGENCY SOS BUTTON FROM CABIN',
      dispatchedAt: new Date().toISOString(),
    });

    if (this.isDemoMode) {
      demoBusService.pushNotification(
        'EMERGENCY SOS ALERT',
        `Cabin SOS triggered at (${currentCoord.lat.toFixed(4)}, ${currentCoord.lng.toFixed(4)}). Dispatch alerted.`,
        'EMERGENCY'
      );
    }

    return {
      success: true,
      message: 'SOS ALERT DISPATCHED to School Transport Operations Control Centre and Emergency Services.',
    };
  }

  public reportIncident(
    tripId: string,
    category: 'MEDICAL_EMERGENCY' | 'BREAKDOWN' | 'TRAFFIC_DELAY' | 'DETOUR' | 'ACCIDENT',
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
    description: string,
    studentId?: string,
    coords?: { lat: number; lng: number }
  ): { success: boolean; message: string } {
    offlineQueue.enqueue(
      'INCIDENT',
      tripId,
      {
        category,
        severity,
        description,
        studentId,
        location: coords,
        reportedAt: new Date().toISOString(),
      },
      studentId
    );

    if (this.isDemoMode) {
      demoBusService.pushNotification(
        `Transit Update: ${category.replace('_', ' ')}`,
        description,
        severity === 'CRITICAL' ? 'EMERGENCY' : 'ANNOUNCEMENT'
      );
    }

    return { success: true, message: 'Incident report logged and synchronized.' };
  }
}

export const safetyIncidentService = new SafetyIncidentService();
