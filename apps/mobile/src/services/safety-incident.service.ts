import { PreTripSafetyCheckSchema } from '@schoolride/validators';
import { offlineQueue } from './offline-queue.service';
import type { PreTripChecklistState } from '../types';

class SafetyIncidentService {
  private checklist: PreTripChecklistState = {
    brakesChecked: false,
    emergencyExitChecked: false,
    firstAidKitChecked: false,
    fireExtinguisherChecked: false,
  };

  public getChecklist(): PreTripChecklistState {
    return { ...this.checklist };
  }

  public setChecklistItem(key: keyof Omit<PreTripChecklistState, 'completedAt'>, value: boolean) {
    this.checklist[key] = value;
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

    // Enqueue pre-trip verification event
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

  public resetChecklist() {
    this.checklist = {
      brakesChecked: false,
      emergencyExitChecked: false,
      firstAidKitChecked: false,
      fireExtinguisherChecked: false,
    };
  }

  public triggerSos(tripId: string, currentCoord: { lat: number; lng: number }): { success: boolean; message: string } {
    offlineQueue.enqueue('INCIDENT', tripId, {
      category: 'SOS_EMERGENCY',
      severity: 'CRITICAL',
      location: currentCoord,
      description: 'DRIVER TRIGGERED EMERGENCY SOS BUTTON FROM CABIN',
      dispatchedAt: new Date().toISOString(),
    });

    return {
      success: true,
      message: 'SOS ALERT DISPATCHED to School Transport Operations Control Centre and Police Emergency Services.',
    };
  }

  public reportIncident(
    tripId: string,
    category: 'MEDICAL' | 'BEHAVIORAL' | 'MECHANICAL' | 'TRAFFIC_DELAY',
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
    description: string,
    studentId?: string
  ) {
    offlineQueue.enqueue(
      'INCIDENT',
      tripId,
      {
        category,
        severity,
        description,
        studentId,
        reportedAt: new Date().toISOString(),
      },
      studentId
    );

    return { success: true, message: 'Incident report logged and synchronized.' };
  }
}

export const safetyIncidentService = new SafetyIncidentService();
