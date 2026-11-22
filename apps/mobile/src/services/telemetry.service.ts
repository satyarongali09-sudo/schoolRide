import { TelemetryBatchPayloadSchema } from '@schoolride/validators';
import { offlineQueue } from './offline-queue.service';
import { authService } from './auth.service';
import type { GPSStatus } from '../types';

class TelemetryService {
  private buffer: Array<{
    idempotencyKey: string;
    latitude: number;
    longitude: number;
    speedKmh: number;
    heading: number;
    accuracyMeters: number;
    deviceRecordedAt: string;
    sequenceNumber: number;
  }> = [];

  private sequenceCounter = 1;
  private backendUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1/telemetry';

  public recordPoint(status: GPSStatus, tripId: string) {
    if (!status.latitude || !status.longitude) return;

    // Generate random UUID for point idempotency
    const idempotencyKey = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });

    this.buffer.push({
      idempotencyKey,
      latitude: Number(status.latitude.toFixed(6)),
      longitude: Number(status.longitude.toFixed(6)),
      speedKmh: Number(status.speedKmh.toFixed(1)),
      heading: Number((status.heading || 0).toFixed(1)),
      accuracyMeters: Number((status.accuracyMeters || 5).toFixed(1)),
      deviceRecordedAt: new Date().toISOString(),
      sequenceNumber: this.sequenceCounter++,
    });

    if (this.buffer.length >= 5) {
      this.flush(tripId, status.batteryPct);
    }
  }

  public async flush(tripId: string, batteryPct = 90): Promise<boolean> {
    if (this.buffer.length === 0) return true;

    const pointsToSend = [...this.buffer];
    this.buffer = [];

    const payload = {
      tripId,
      deviceId: 'DEVICE-BUS-MOBILE-01',
      batteryPct: Math.round(batteryPct),
      isCharging: false,
      points: pointsToSend,
    };

    const validation = TelemetryBatchPayloadSchema.safeParse(payload);
    if (!validation.success) {
      console.warn('[TelemetryService] Schema validation failed locally:', validation.error);
      return false;
    }

    try {
      const activeSession = authService.getMobileSession();
      const bearerToken = activeSession?.token || 'mock-driver-token';

      const response = await fetch(this.backendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${bearerToken}`,
        },
        body: JSON.stringify(validation.data),
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      return true;
    } catch (err) {
      // In offline / network failure mode: enqueue to offline storage
      offlineQueue.enqueue('PRE_TRIP', tripId, {
        telemetryBatch: payload,
      });
      return false;
    }
  }

  public getBufferedCount(): number {
    return this.buffer.length;
  }
}

export const telemetryService = new TelemetryService();
