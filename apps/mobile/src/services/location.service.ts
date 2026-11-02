import type { GPSStatus } from '../types';

type LocationListener = (status: GPSStatus) => void;

class LocationService {
  private status: GPSStatus = {
    isTracking: false,
    latitude: 17.4325,
    longitude: 78.4071,
    speedKmh: 0,
    accuracyMeters: 4.2,
    heading: 90,
    batteryPct: 92,
    isStale: false,
    lastFixTime: null,
  };

  private listeners: Set<LocationListener> = new Set();
  private trackingInterval: any = null;
  private staleTimer: any = null;
  private speedLockoutThresholdKmh = 15; // User requirement: Touch lockout during driving motion (> 15 km/h)

  public subscribe(listener: LocationListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.status });
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l({ ...this.status }));
  }

  /**
   * Starts continuous location tracking with Android Foreground Service configuration.
   * In a live React Native build, this activates expo-location.startLocationUpdatesAsync
   * with sticky notification channel 'schoolride_tracking'.
   */
  public startTracking(tripId: string) {
    if (this.status.isTracking) return;

    this.status.isTracking = true;
    this.status.lastFixTime = new Date().toISOString();
    this.notify();

    // Android Foreground Service sticky notification metadata
    const foregroundServiceConfig = {
      notificationTitle: 'SchoolRide Bus Tracking Active',
      notificationBody: 'Broadcasting vehicle telemetry to School Transport Operations Control Centre',
      notificationColor: '#f59e0b',
      killServiceOnDestroy: false,
    };

    // Simulate GPS tick every 3 seconds (3-5s sampling rate)
    this.trackingInterval = setInterval(() => {
      // Small waypoint drift simulating driving along Jubilee Hills corridor
      const deltaLat = (Math.random() - 0.48) * 0.0003;
      const deltaLng = (Math.random() - 0.48) * 0.0003;

      const currentLat = (this.status.latitude ?? 17.4325) + deltaLat;
      const currentLng = (this.status.longitude ?? 78.4071) + deltaLng;
      // Normal urban bus speeds: 0 to 45 km/h
      const simulatedSpeed = Math.floor(Math.random() * 32) + 5; 

      this.updateLocation({
        latitude: currentLat,
        longitude: currentLng,
        speedKmh: simulatedSpeed,
        accuracyMeters: Math.floor(Math.random() * 5) + 3,
        heading: Math.floor(Math.random() * 360),
        batteryPct: Math.max(10, this.status.batteryPct - 0.05),
      });
    }, 3500);

    // Stale watchdog: marks GPS as stale if no fix in 15 seconds
    this.resetStaleTimer();
  }

  public updateLocation(data: {
    latitude: number;
    longitude: number;
    speedKmh: number;
    accuracyMeters: number;
    heading: number;
    batteryPct?: number;
  }) {
    this.status.latitude = data.latitude;
    this.status.longitude = data.longitude;
    this.status.speedKmh = data.speedKmh;
    this.status.accuracyMeters = data.accuracyMeters;
    this.status.heading = data.heading;
    if (data.batteryPct !== undefined) this.status.batteryPct = data.batteryPct;
    this.status.isStale = false;
    this.status.lastFixTime = new Date().toISOString();

    this.resetStaleTimer();
    this.notify();
  }

  public setSimulatedSpeed(speedKmh: number) {
    this.status.speedKmh = speedKmh;
    this.notify();
  }

  public isTouchLockoutActive(): boolean {
    return this.status.speedKmh > this.speedLockoutThresholdKmh;
  }

  public stopTracking() {
    if (this.trackingInterval) {
      clearInterval(this.trackingInterval);
      this.trackingInterval = null;
    }
    if (this.staleTimer) {
      clearTimeout(this.staleTimer);
      this.staleTimer = null;
    }
    this.status.isTracking = false;
    this.notify();
  }

  private resetStaleTimer() {
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.staleTimer = setTimeout(() => {
      this.status.isStale = true;
      this.notify();
    }, 15000);
  }

  public getStatus(): GPSStatus {
    return { ...this.status };
  }
}

export const locationService = new LocationService();
