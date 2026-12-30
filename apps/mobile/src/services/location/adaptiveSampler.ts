/**
 * Adaptive Speed-Based Sampling, Thermal Watchdog & Anti-Spoofing Filter
 * Pure TypeScript state machine per SR-AND-GPS-006 specification.
 */

import type { LatLng } from '../../types';
import { haversineDistanceMeters } from '../../utilities/geo';

export type SamplingMode = 'CRUISING' | 'CONGESTED' | 'STATIONARY' | 'THERMAL_THROTTLE';
export type ThermalStage = 'NORMAL' | 'WARNING' | 'CRITICAL';

export interface SamplingConfig {
  mode: SamplingMode;
  intervalMs: number;
  distanceFilterMeters: number;
  batchSize: number;
  thermalStage: ThermalStage;
  advisoryMessage?: string;
}

export interface RawLocationFix extends LatLng {
  speedKmh: number;
  heading: number;
  accuracyMeters: number;
  timestampMs: number;
  isMocked?: boolean;
}

export interface SpoofValidationResult {
  accepted: boolean;
  reason?: 'MOCK_LOCATION' | 'SPEED_LIMIT_EXCEEDED' | 'TELEPORT_ACCELERATION' | 'INVALID_COORDS';
}

export class AdaptiveSampler {
  private stationarySinceMs: number | null = null;
  private lastAcceptedFix: RawLocationFix | null = null;

  /**
   * Evaluates thermal protection stage from battery temperature in Celsius.
   */
  public evaluateThermalStage(batteryTempC?: number): {
    stage: ThermalStage;
    advisoryMessage?: string;
  } {
    if (batteryTempC === undefined || batteryTempC === null) {
      return { stage: 'NORMAL' };
    }
    if (batteryTempC >= 48) {
      return {
        stage: 'CRITICAL',
        advisoryMessage: 'Device overheating (>=48°C). Move phone away from direct windshield sun.',
      };
    }
    if (batteryTempC >= 44) {
      return {
        stage: 'WARNING',
        advisoryMessage: 'Battery warm (>=44°C). GPS polling throttled to 10s to protect hardware.',
      };
    }
    return { stage: 'NORMAL' };
  }

  /**
   * Computes adaptive polling interval and distance filter based on vehicle kinematics and heat.
   */
  public computeSamplingConfig(
    speedKmh: number,
    nowMs: number = Date.now(),
    batteryTempC?: number
  ): SamplingConfig {
    const thermal = this.evaluateThermalStage(batteryTempC);

    if (thermal.stage === 'CRITICAL') {
      return {
        mode: 'THERMAL_THROTTLE',
        intervalMs: 20000,
        distanceFilterMeters: 25,
        batchSize: 15,
        thermalStage: 'CRITICAL',
        advisoryMessage: thermal.advisoryMessage,
      };
    }

    if (thermal.stage === 'WARNING') {
      return {
        mode: 'THERMAL_THROTTLE',
        intervalMs: 10000,
        distanceFilterMeters: 15,
        batchSize: 15,
        thermalStage: 'WARNING',
        advisoryMessage: thermal.advisoryMessage,
      };
    }

    if (speedKmh >= 15) {
      this.stationarySinceMs = null;
      return {
        mode: 'CRUISING',
        intervalMs: 3000,
        distanceFilterMeters: 15,
        batchSize: 5,
        thermalStage: 'NORMAL',
      };
    }

    if (speedKmh >= 3) {
      this.stationarySinceMs = null;
      return {
        mode: 'CONGESTED',
        intervalMs: 6000,
        distanceFilterMeters: 10,
        batchSize: 5,
        thermalStage: 'NORMAL',
      };
    }

    if (this.stationarySinceMs === null) {
      this.stationarySinceMs = nowMs;
    }

    const stationaryElapsedMs = nowMs - this.stationarySinceMs;
    if (stationaryElapsedMs >= 45000) {
      return {
        mode: 'STATIONARY',
        intervalMs: 30000,
        distanceFilterMeters: 10,
        batchSize: 5,
        thermalStage: 'NORMAL',
      };
    }

    return {
      mode: 'CONGESTED',
      intervalMs: 6000,
      distanceFilterMeters: 10,
      batchSize: 5,
      thermalStage: 'NORMAL',
    };
  }

  /**
   * Anti-spoofing and physical kinematics gate.
   * Rejects mock GPS providers (when allowMock=false), speeds > 110 km/h,
   * and impossible teleport jumps (> 8.0 m/s² implied acceleration + >500m jump in <=3s).
   */
  public validateFix(
    fix: RawLocationFix,
    options: { allowMock?: boolean } = {}
  ): SpoofValidationResult {
    if (
      !Number.isFinite(fix.latitude) ||
      !Number.isFinite(fix.longitude) ||
      fix.latitude < -90 ||
      fix.latitude > 90 ||
      fix.longitude < -180 ||
      fix.longitude > 180
    ) {
      return { accepted: false, reason: 'INVALID_COORDS' };
    }

    if (fix.isMocked && !options.allowMock) {
      return { accepted: false, reason: 'MOCK_LOCATION' };
    }

    if (fix.speedKmh > 110) {
      return { accepted: false, reason: 'SPEED_LIMIT_EXCEEDED' };
    }

    if (this.lastAcceptedFix) {
      const dtSec = (fix.timestampMs - this.lastAcceptedFix.timestampMs) / 1000;
      if (dtSec > 0.5 && dtSec <= 15) {
        const distMeters = haversineDistanceMeters(this.lastAcceptedFix, fix);
        const impliedSpeedMs = distMeters / dtSec;
        const prevSpeedMs = this.lastAcceptedFix.speedKmh / 3.6;
        const impliedAccelMs2 = Math.abs(impliedSpeedMs - prevSpeedMs) / dtSec;

        if (impliedSpeedMs > 38 && impliedAccelMs2 > 8.0) {
          return { accepted: false, reason: 'TELEPORT_ACCELERATION' };
        }
      }
    }

    this.lastAcceptedFix = { ...fix };
    return { accepted: true };
  }

  public reset(): void {
    this.stationarySinceMs = null;
    this.lastAcceptedFix = null;
  }
}
