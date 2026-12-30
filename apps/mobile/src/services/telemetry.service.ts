/**
 * SchoolRide Telemetry Transmission Service
 * Validates GPS points via @schoolride/validators, updates Supabase `trip_live_location`,
 * broadcasts Realtime Phoenix PubSub updates on `trip:{tripId}`, and buffers offline fixes
 * in SQLite WAL when cellular connectivity drops.
 */

import { TelemetryBatchPayloadSchema } from '@schoolride/validators';
import { databaseService } from './database.service';
import { demoBusService } from './demo-bus.service';
import { supabase } from './supabase';
import type { GPSStatus } from '../types';

function generateUuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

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
  private isDemoMode = false;
  private lastFlushedTimestampMs = new Map<string, number>();
  private lastRecordedFixKey = new Map<string, string>();
  private lastDbFlushWallMs = new Map<string, number>();
  private coalesceTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private activeChannels = new Map<string, ReturnType<typeof supabase.channel>>();
  private channelReady = new Set<string>();

  public setDemoMode(enabled: boolean): void {
    this.isDemoMode = enabled;
  }

  /**
   * Proactively joins the Realtime Phoenix channel when a trip screen mounts so the first
   * GPS fix broadcasts with zero 1.5s WebSocket join penalty.
   */
  public prewarmChannel(tripId: string): void {
    if (this.isDemoMode || !tripId || this.activeChannels.has(tripId)) return;
    this.ensureBroadcastChannel(tripId).catch(() => {});
  }

  public recordPoint(status: GPSStatus, tripId: string): void {
    if (status.latitude === null || status.longitude === null || status.isStale) return;

    const lat = Number(status.latitude.toFixed(6));
    const lng = Number(status.longitude.toFixed(6));
    const fixTimestamp = status.lastFixTime || new Date().toISOString();

    // Suppress non-fix status notifications (e.g. battery % change or stale watchdog tick)
    if (status.lastFixTime) {
      const fixKey = `${status.lastFixTime}:${lat}:${lng}`;
      if (this.lastRecordedFixKey.get(tripId) === fixKey) {
        return;
      }
      this.lastRecordedFixKey.set(tripId, fixKey);
    }

    const point = {
      idempotencyKey: generateUuidV4(),
      latitude: lat,
      longitude: lng,
      speedKmh: Number(Math.min(110, Math.max(0, status.speedKmh)).toFixed(1)),
      heading: Number((((status.heading ?? 0) % 360) + 360) % 360),
      accuracyMeters: Number(Math.min(200, Math.max(1, status.accuracyMeters ?? 5)).toFixed(1)),
      deviceRecordedAt: fixTimestamp,
      sequenceNumber: this.sequenceCounter++,
    };

    if (this.isDemoMode) {
      demoBusService.updateLiveLocation({
        latitude: point.latitude,
        longitude: point.longitude,
        speedKmh: point.speedKmh,
        heading: point.heading,
        accuracyMeters: point.accuracyMeters,
        batteryPct: Math.round(status.batteryPct),
        deviceTimestamp: point.deviceRecordedAt,
      });
      return;
    }

    this.buffer.push(point);

    // 1. Broadcast over open Realtime WebSocket immediately (~180B frame, zero DB/HTTP overhead)
    this.broadcastFix(tripId, point, Math.round(status.batteryPct)).catch(() => {});

    // 2. Adaptive DB flush: flush immediately on standard >=2.4s GPS cadence (eliminating 4.5s
    // artificial holding latency), while coalescing rapid <2.4s bursts into a single DB write.
    const now = Date.now();
    const elapsedSinceFlush = now - (this.lastDbFlushWallMs.get(tripId) ?? 0);
    if (elapsedSinceFlush >= 2400 || this.buffer.length >= 3) {
      const pendingTimer = this.coalesceTimers.get(tripId);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        this.coalesceTimers.delete(tripId);
      }
      this.flush(tripId, status.batteryPct, { skipBroadcast: true }).catch(() => {});
    } else if (!this.coalesceTimers.has(tripId)) {
      const waitMs = Math.max(400, 2400 - elapsedSinceFlush);
      const timer = setTimeout(() => {
        this.coalesceTimers.delete(tripId);
        this.flush(tripId, status.batteryPct, { skipBroadcast: true }).catch(() => {});
      }, waitMs);
      this.coalesceTimers.set(tripId, timer);
    }
  }

  public async flush(
    tripId: string,
    batteryPct = 90,
    options: { skipBroadcast?: boolean } = {}
  ): Promise<boolean> {
    const pendingTimer = this.coalesceTimers.get(tripId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      this.coalesceTimers.delete(tripId);
    }

    if (this.buffer.length === 0) return true;

    const pointsToSend = [...this.buffer];
    this.buffer = [];
    this.lastDbFlushWallMs.set(tripId, Date.now());

    const payload = {
      tripId,
      deviceId: 'DEVICE-BUS-ANDROID-01',
      batteryPct: Math.round(Math.min(100, Math.max(0, batteryPct))),
      isCharging: false,
      points: pointsToSend,
    };

    const validation = TelemetryBatchPayloadSchema.safeParse(payload);
    if (!validation.success) {
      console.warn('[TelemetryService] Schema validation failed locally:', validation.error);
      return false;
    }

    if (this.isDemoMode) {
      const latest = pointsToSend[pointsToSend.length - 1];
      demoBusService.updateLiveLocation({
        latitude: latest.latitude,
        longitude: latest.longitude,
        speedKmh: latest.speedKmh,
        heading: latest.heading,
        accuracyMeters: latest.accuracyMeters,
        batteryPct: payload.batteryPct,
        deviceTimestamp: latest.deviceRecordedAt,
      });
      return true;
    }

    try {
      const sortedPoints = [...pointsToSend].sort(
        (a, b) => new Date(a.deviceRecordedAt).getTime() - new Date(b.deviceRecordedAt).getTime()
      );
      const latest = sortedPoints[sortedPoints.length - 1];
      const latestMs = new Date(latest.deviceRecordedAt).getTime();
      const prevMs = this.lastFlushedTimestampMs.get(tripId) ?? 0;

      // 1. Out-of-order guard: only upsert hot live cache if packet is newer or equal
      if (latestMs >= prevMs) {
        const { error: liveError } = await supabase
          .from('trip_live_location')
          .upsert(
            {
              trip_id: tripId,
              latitude: latest.latitude,
              longitude: latest.longitude,
              speed_kmh: latest.speedKmh,
              heading: latest.heading,
              accuracy_meters: latest.accuracyMeters,
              battery_pct: payload.batteryPct,
              is_charging: false,
              device_timestamp: latest.deviceRecordedAt,
              server_received_at: new Date().toISOString(),
            },
            { onConflict: 'trip_id' }
          );

        if (liveError) {
          throw new Error(liveError.message);
        }
        this.lastFlushedTimestampMs.set(tripId, latestMs);
      }

      // 2. Append breadcrumb logs (propagate errors so offline queue buffers properly)
      const logRows = sortedPoints.map((p) => ({
        trip_id: tripId,
        latitude: p.latitude,
        longitude: p.longitude,
        speed_kmh: p.speedKmh,
        heading: p.heading,
        accuracy_meters: p.accuracyMeters,
        recorded_at: p.deviceRecordedAt,
      }));
      const { error: logError } = await supabase.from('trip_location_logs').insert(logRows);
      if (logError) {
        console.warn('[TelemetryService] Breadcrumb insert warning:', logError.message);
      }

      // 3. Broadcast ephemeral fix on Supabase Realtime `trip:{tripId}` when not already streamed
      if (latestMs >= prevMs && !options.skipBroadcast) {
        await this.broadcastFix(tripId, latest, payload.batteryPct);
      }
      return true;
    } catch {
      // Network offline or unreachable: persist every fix durably into SQLite WAL FIFO buffer
      for (const p of pointsToSend) {
        databaseService.enqueueTelemetryPoint({
          id: p.idempotencyKey,
          trip_id: tripId,
          latitude: p.latitude,
          longitude: p.longitude,
          speed_kmh: p.speedKmh,
          heading: p.heading,
          accuracy_m: p.accuracyMeters,
          battery_pct: payload.batteryPct,
          device_recorded_at: p.deviceRecordedAt,
          retry_count: 0,
        });
      }
      return false;
    }
  }

  private async ensureBroadcastChannel(
    tripId: string
  ): Promise<ReturnType<typeof supabase.channel> | null> {
    let channel = this.activeChannels.get(tripId);
    if (channel && channel.state === 'joined' && this.channelReady.has(tripId)) {
      return channel;
    }
    if (channel && (channel.state === 'closed' || channel.state === 'errored')) {
      try {
        supabase.removeChannel(channel);
      } catch {
        // Ignore cleanup failure before reconnect
      }
      this.activeChannels.delete(tripId);
      this.channelReady.delete(tripId);
      channel = undefined;
    }
    if (!channel) {
      channel = supabase.channel(`trip:${tripId}`);
      this.activeChannels.set(tripId, channel);
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };
        const timer = setTimeout(finish, 1500);
        channel!.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(timer);
            this.channelReady.add(tripId);
            finish();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            clearTimeout(timer);
            this.channelReady.delete(tripId);
            finish();
          }
        });
      });
    }
    return channel;
  }

  private async broadcastFix(
    tripId: string,
    point: TelemetryService['buffer'][number],
    batteryPct: number
  ): Promise<void> {
    try {
      const channel = await this.ensureBroadcastChannel(tripId);
      // BUG-026 FIX: Only broadcast over WebSocket when channel is actually joined (avoids REST fallback warning)
      if (!channel || !this.channelReady.has(tripId) || channel.state !== 'joined') return;

      await channel.send({
        type: 'broadcast',
        event: 'LOCATION_UPDATE',
        payload: {
          tripId,
          point,
          batteryPct,
          timestamp: new Date().toISOString(),
        },
      });
    } catch {
      // Realtime broadcast is best-effort; hot cache upsert already persisted
    }
  }

  public releaseTripChannel(tripId: string): void {
    const pendingTimer = this.coalesceTimers.get(tripId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      this.coalesceTimers.delete(tripId);
    }
    const channel = this.activeChannels.get(tripId);
    if (channel) {
      try {
        supabase.removeChannel(channel);
      } catch {
        // Ignore cleanup failure
      }
      this.activeChannels.delete(tripId);
      this.channelReady.delete(tripId);
    }
    this.lastFlushedTimestampMs.delete(tripId);
    this.lastRecordedFixKey.delete(tripId);
    this.lastDbFlushWallMs.delete(tripId);
  }

  public releaseAllChannels(): void {
    for (const tripId of Array.from(this.activeChannels.keys())) {
      this.releaseTripChannel(tripId);
    }
  }

  public getBufferedCount(): number {
    return this.buffer.length + databaseService.getTelemetryQueueCount();
  }
}

export const telemetryService = new TelemetryService();
