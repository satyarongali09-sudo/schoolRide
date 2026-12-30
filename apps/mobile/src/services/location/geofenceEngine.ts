/**
 * Stop Geofence Detection Engine
 * Pure evaluator emitting APPROACHING, ARRIVED, and DEPARTED transitions once per stop
 * as the bus progresses along ordered route stops.
 */

import type { LatLng, RouteStopInfo, StopArrivalStatus } from '../../types';
import { haversineDistanceMeters } from '../../utilities/geo';

export interface GeofenceTransition {
  stop: RouteStopInfo;
  status: Exclude<StopArrivalStatus, 'PENDING'>;
  distanceMeters: number;
}

export class GeofenceEngine {
  private stopStates = new Map<string, StopArrivalStatus>();

  public reset(initialArrivals?: Record<string, { status: StopArrivalStatus }>): void {
    this.stopStates.clear();
    if (initialArrivals) {
      for (const [stopId, info] of Object.entries(initialArrivals)) {
        this.stopStates.set(stopId, info.status);
      }
    }
  }

  public getStopState(stopId: string): StopArrivalStatus {
    return this.stopStates.get(stopId) ?? 'PENDING';
  }

  /**
   * Evaluates current bus position against all ordered route stops and returns newly triggered transitions.
   */
  public evaluate(position: LatLng, stops: RouteStopInfo[]): GeofenceTransition[] {
    const transitions: GeofenceTransition[] = [];

    for (const stop of stops) {
      const distanceMeters = haversineDistanceMeters(position, {
        latitude: stop.latitude,
        longitude: stop.longitude,
      });

      const arrivalRadius = Math.max(stop.geofenceRadiusMeters || 50, 60);
      const approachingRadius = Math.max(arrivalRadius * 4, 450);
      const current = this.stopStates.get(stop.id) ?? 'PENDING';

      if (current === 'PENDING' && distanceMeters <= arrivalRadius) {
        this.stopStates.set(stop.id, 'ARRIVED');
        transitions.push({ stop, status: 'ARRIVED', distanceMeters });
      } else if (current === 'PENDING' && distanceMeters <= approachingRadius) {
        this.stopStates.set(stop.id, 'APPROACHING');
        transitions.push({ stop, status: 'APPROACHING', distanceMeters });
      } else if (current === 'APPROACHING' && distanceMeters <= arrivalRadius) {
        this.stopStates.set(stop.id, 'ARRIVED');
        transitions.push({ stop, status: 'ARRIVED', distanceMeters });
      } else if (current === 'ARRIVED' && distanceMeters > arrivalRadius + 45) {
        this.stopStates.set(stop.id, 'DEPARTED');
        transitions.push({ stop, status: 'DEPARTED', distanceMeters });
      }
    }

    return transitions;
  }
}
