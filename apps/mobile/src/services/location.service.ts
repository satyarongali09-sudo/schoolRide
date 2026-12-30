/**
 * SchoolRide Location & Foreground Service Orchestrator
 * Manages driver-only foreground/background GPS permissions, adaptive sampling,
 * anti-spoofing, geofence stop detection, and OSRM route drive simulation for emulator QA.
 */

import * as Location from 'expo-location';
import * as Battery from 'expo-battery';
import { AdaptiveSampler } from './location/adaptiveSampler';
import { GeofenceEngine, type GeofenceTransition } from './location/geofenceEngine';
import {
  SCHOOLRIDE_BG_LOCATION_TASK,
  registerBackgroundFixHandler,
} from './location/foregroundTask';
import { speechService } from './speech.service';
import { calculateBearingDegrees } from '../utilities/geo';
import type { GPSFailureCode, GPSStatus, LatLng, RouteStopInfo } from '../types';

export function classifyLocationFailure(rawMessage?: string | null): {
  failureCode: GPSFailureCode;
  settingsTarget: 'LOCATION_SETTINGS' | 'APP_SETTINGS';
  title: string;
  message: string;
} {
  const msg = String(rawMessage || '');
  if (/unsatisfied device settings|google location accuracy|location settings|network provider/i.test(msg)) {
    return {
      failureCode: 'HIGH_ACCURACY_SETTINGS_NEEDED',
      settingsTarget: 'LOCATION_SETTINGS',
      title: 'Google Location Accuracy Disabled',
      message:
        'Precise satellite + network location is turned off in Android Location Settings. Enable Location Accuracy so school bus stop geofences and parent ETAs work reliably, then tap Retry GPS.',
    };
  }
  if (/services are not enabled|location services.*disabled|provider.*disabled|gps.*turned off|device gps is turned off/i.test(msg)) {
    return {
      failureCode: 'LOCATION_SERVICES_DISABLED',
      settingsTarget: 'LOCATION_SETTINGS',
      title: 'Device Location Turned Off',
      message:
        'Android Location Services are switched off. Turn on Location in Android Settings so parents and dispatch can see live bus progress, then tap Retry GPS.',
    };
  }
  if (/coarse|approximate/i.test(msg)) {
    return {
      failureCode: 'APPROXIMATE_ONLY',
      settingsTarget: 'APP_SETTINGS',
      title: 'Precise Location Required',
      message:
        'Approximate (~2 km) location cannot detect school bus stops accurately. Open App Settings → Permissions → Location and enable "Use precise location", then tap Retry GPS.',
    };
  }
  if (/permission|denied|unauthorized/i.test(msg)) {
    return {
      failureCode: 'PERMISSION_DENIED',
      settingsTarget: 'APP_SETTINGS',
      title: 'Location Permission Denied',
      message:
        'SchoolRide needs Precise Location permission during active trips to broadcast real bus coordinates to parents. Enable Location in App Settings, then tap Retry GPS.',
    };
  }
  return {
    failureCode: 'GPS_UNAVAILABLE',
    settingsTarget: 'LOCATION_SETTINGS',
    title: 'GPS Signal Unavailable',
    message:
      'Unable to acquire hardware GPS coordinates. Check Android Location Settings or move to an open-sky view, then tap Retry GPS. SchoolRide will never invent fake coordinates.',
  };
}

type LocationListener = (status: GPSStatus) => void;
type GeofenceListener = (transition: GeofenceTransition) => void;

class LocationService {
  private isDemoMode = false;
  private status: GPSStatus = {
    isTracking: false,
    latitude: null,
    longitude: null,
    speedKmh: 0,
    accuracyMeters: null,
    heading: null,
    batteryPct: 100,
    batteryTempC: 34,
    isStale: false,
    isSimulated: false,
    lastFixTime: null,
    samplingMode: 'STATIONARY',
    failureCode: null,
    failureMessage: null,
  };

  public setDemoMode(enabled: boolean): void {
    this.isDemoMode = enabled;
  }

  private listeners = new Set<LocationListener>();
  private geofenceListeners = new Set<GeofenceListener>();
  private sampler = new AdaptiveSampler();
  private geofenceEngine = new GeofenceEngine();

  private activeStops: RouteStopInfo[] = [];
  private simInterval: ReturnType<typeof setInterval> | null = null;
  private staleTimer: ReturnType<typeof setTimeout> | null = null;
  private foregroundSub: Location.LocationSubscription | null = null;
  private batterySub: { remove: () => void } | null = null;
  private lastNativeFix: { lat: number; lng: number; timestampMs: number; receivedWallMs: number } | null = null;
  private speedLockoutThresholdKmh = 15;

  public subscribe(listener: LocationListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.status });
    return () => this.listeners.delete(listener);
  }

  public subscribeGeofence(listener: GeofenceListener): () => void {
    this.geofenceListeners.add(listener);
    return () => this.geofenceListeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((l) => l({ ...this.status }));
  }

  public setRouteStops(stops: RouteStopInfo[]): void {
    this.activeStops = [...stops].sort((a, b) => a.sequenceIndex - b.sequenceIndex);
    this.geofenceEngine.reset();
  }

  /**
   * Requests foreground + background location permission ONLY for Driver role when starting a trip.
   */
  public async requestDriverTrackingPermissions(): Promise<{
    granted: boolean;
    backgroundGranted: boolean;
    failureCode?: GPSFailureCode;
    settingsTarget?: 'LOCATION_SETTINGS' | 'APP_SETTINGS';
    message?: string;
  }> {
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status !== 'granted') {
        return {
          granted: false,
          backgroundGranted: false,
          failureCode: 'PERMISSION_DENIED',
          settingsTarget: 'APP_SETTINGS',
          message:
            'Precise GPS permission is required to detect bus stops and broadcast live bus location to parents.',
        };
      }

      if ((fg as any)?.android?.accuracy === 'coarse') {
        return {
          granted: false,
          backgroundGranted: false,
          failureCode: 'APPROXIMATE_ONLY',
          settingsTarget: 'APP_SETTINGS',
          message:
            'Approximate location (~2 km) is selected. Enable "Use precise location" in Android App Settings so bus stop arrivals and parent ETAs are accurate.',
        };
      }

      const bg = await Location.requestBackgroundPermissionsAsync();
      return {
        granted: true,
        backgroundGranted: bg.status === 'granted',
        message:
          bg.status === 'granted'
            ? undefined
            : 'Background location not granted; keep SchoolRide open while driving.',
      };
    } catch (err: any) {
      return {
        granted: false,
        backgroundGranted: false,
        failureCode: 'GPS_UNAVAILABLE',
        settingsTarget: 'APP_SETTINGS',
        message: err?.message || 'Unable to query location permissions.',
      };
    }
  }

  /**
   * Starts real Android Foreground Location Service (never fabricates coordinates when unavailable).
   */
  public async startTracking(
    tripId: string,
    stops: RouteStopInfo[] = [],
    options: { simulatePath?: LatLng[] } = {}
  ): Promise<{
    mode: 'HARDWARE_FGS' | 'SIMULATED' | 'UNAVAILABLE';
    error?: string;
    failureCode?: GPSFailureCode;
    settingsTarget?: 'LOCATION_SETTINGS' | 'APP_SETTINGS';
  }> {
    if (stops.length > 0) {
      this.setRouteStops(stops);
    }

    if (this.status.isTracking) {
      return { mode: this.status.isSimulated ? 'SIMULATED' : 'HARDWARE_FGS' };
    }

    this.sampler.reset();
    this.lastNativeFix = null;
    this.startBatteryMonitor();

    if (options.simulatePath && options.simulatePath.length >= 2) {
      this.status.isTracking = true;
      this.status.failureCode = null;
      this.status.failureMessage = null;
      this.status.lastFixTime = new Date().toISOString();
      this.resetStaleTimer();
      this.startSimulatedDrive(options.simulatePath);
      return { mode: 'SIMULATED' };
    }

    if (this.isDemoMode) {
      const demoPath =
        stops.length >= 2
          ? stops.map((s) => ({ latitude: s.latitude, longitude: s.longitude }))
          : [
              { latitude: 17.4294, longitude: 78.4126 },
              { latitude: 17.4352, longitude: 78.4048 },
              { latitude: 17.4418, longitude: 78.3965 },
              { latitude: 17.4485, longitude: 78.3908 },
            ];
      this.status.isTracking = true;
      this.status.failureCode = null;
      this.status.failureMessage = null;
      this.status.lastFixTime = new Date().toISOString();
      this.resetStaleTimer();
      this.startSimulatedDrive(demoPath);
      return { mode: 'SIMULATED' };
    }

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
      if (!servicesEnabled) {
        const info = classifyLocationFailure('Device GPS is turned off');
        this.status.isTracking = false;
        this.status.isSimulated = false;
        this.status.failureCode = info.failureCode;
        this.status.failureMessage = info.message;
        this.notify();
        return {
          mode: 'UNAVAILABLE',
          failureCode: info.failureCode,
          settingsTarget: info.settingsTarget,
          error: info.message,
        };
      }

      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        const info = classifyLocationFailure('Location permission denied');
        this.status.isTracking = false;
        this.status.isSimulated = false;
        this.status.failureCode = info.failureCode;
        this.status.failureMessage = info.message;
        this.notify();
        return {
          mode: 'UNAVAILABLE',
          failureCode: info.failureCode,
          settingsTarget: info.settingsTarget,
          error: info.message,
        };
      }

      if ((perm as any)?.android?.accuracy === 'coarse') {
        const info = classifyLocationFailure('Approximate coarse location only');
        this.status.isTracking = false;
        this.status.isSimulated = false;
        this.status.failureCode = info.failureCode;
        this.status.failureMessage = info.message;
        this.notify();
        return {
          mode: 'UNAVAILABLE',
          failureCode: info.failureCode,
          settingsTarget: info.settingsTarget,
          error: info.message,
        };
      }

      if (typeof (Location as any).enableNetworkProviderAsync === 'function') {
        await (Location as any).enableNetworkProviderAsync().catch(() => {});
      }

      this.status.isTracking = true;
      this.status.isSimulated = false;
      this.status.failureCode = null;
      this.status.failureMessage = null;
      this.status.lastFixTime = null;
      this.resetStaleTimer();

      registerBackgroundFixHandler((locations: Location.LocationObject[]) => {
        for (const loc of locations) {
          this.ingestNativeLocation(loc);
        }
      });

      const bgPerm = await Location.getBackgroundPermissionsAsync();
      if (bgPerm.status === 'granted') {
        const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(
          SCHOOLRIDE_BG_LOCATION_TASK
        );
        if (!alreadyStarted) {
          await Location.startLocationUpdatesAsync(SCHOOLRIDE_BG_LOCATION_TASK, {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 3000,
            distanceInterval: 10,
            showsBackgroundLocationIndicator: true,
            foregroundService: {
              notificationTitle: 'SchoolRide Bus Tracking Active',
              notificationBody: `Broadcasting live route coordinates (${tripId.slice(0, 8)}) to parents & dispatch.`,
              notificationColor: '#f59e0b',
            },
          });
        }
      }

      // Immediately seed initial fix when available on hardware/emulator
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
        .then((loc) => this.ingestNativeLocation(loc))
        .catch(() => {});

      // Keep high-frequency foreground watch while screen is open
      this.foregroundSub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 3000,
          distanceInterval: 5,
        },
        (loc) => this.ingestNativeLocation(loc)
      );

      this.notify();
      return { mode: 'HARDWARE_FGS' };
    } catch (err: any) {
      console.warn('[LocationService] Hardware GPS error:', err);
      const info = classifyLocationFailure(err?.message || String(err));
      await this.stopTracking();
      this.status.failureCode = info.failureCode;
      this.status.failureMessage = info.message;
      this.notify();
      return {
        mode: 'UNAVAILABLE',
        failureCode: info.failureCode,
        settingsTarget: info.settingsTarget,
        error: info.message,
      };
    }
  }

  /**
   * Re-evaluates permission & device location provider state (e.g. on AppState resume or Retry button)
   * and either cleanly stops tracking if permissions/GPS were revoked or restarts tracking if restored.
   */
  public async recheckOrRetryTracking(
    tripId: string,
    stops: RouteStopInfo[] = []
  ): Promise<{
    mode: 'HARDWARE_FGS' | 'SIMULATED' | 'UNAVAILABLE';
    error?: string;
    failureCode?: GPSFailureCode;
    settingsTarget?: 'LOCATION_SETTINGS' | 'APP_SETTINGS';
  }> {
    if (this.isDemoMode || this.status.isSimulated) {
      return { mode: 'SIMULATED' };
    }
    const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
    const perm = await Location.getForegroundPermissionsAsync().catch(() => ({ status: 'denied' as any }));
    const isCoarse = (perm as any)?.android?.accuracy === 'coarse';

    if (!servicesEnabled || perm.status !== 'granted' || isCoarse) {
      if (this.status.isTracking) {
        await this.stopTracking();
      }
      const rawReason = !servicesEnabled
        ? 'Device GPS is turned off'
        : isCoarse
          ? 'Approximate coarse location only'
          : 'Location permission denied';
      const info = classifyLocationFailure(rawReason);
      this.status.failureCode = info.failureCode;
      this.status.failureMessage = info.message;
      this.notify();
      return {
        mode: 'UNAVAILABLE',
        failureCode: info.failureCode,
        settingsTarget: info.settingsTarget,
        error: info.message,
      };
    }

    if (this.status.isTracking && !this.status.failureCode) {
      return { mode: 'HARDWARE_FGS' };
    }

    await this.stopTracking();
    return this.startTracking(tripId, stops);
  }

  private ingestNativeLocation(loc: Location.LocationObject): void {
    const fixTimestampMs = loc.timestamp || Date.now();
    const nowWallMs = Date.now();
    if (this.lastNativeFix) {
      const sameCoords =
        Math.abs(loc.coords.latitude - this.lastNativeFix.lat) < 1e-6 &&
        Math.abs(loc.coords.longitude - this.lastNativeFix.lng) < 1e-6;
      const sameOsTimestamp = fixTimestampMs === this.lastNativeFix.timestampMs;
      const withinDualWatcherWindow = nowWallMs - this.lastNativeFix.receivedWallMs < 1500;
      if (
        sameCoords &&
        (withinDualWatcherWindow || (sameOsTimestamp && nowWallMs - this.lastNativeFix.receivedWallMs < 2500))
      ) {
        return;
      }
    }

    const speedKmh = Math.max(0, (loc.coords.speed ?? 0) * 3.6);
    const fix = {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      speedKmh,
      heading: loc.coords.heading ?? this.status.heading ?? 0,
      accuracyMeters: loc.coords.accuracy ?? 8,
      timestampMs: fixTimestampMs,
      isMocked: Boolean((loc as any).mocked),
    };

    const validation = this.sampler.validateFix(fix, { allowMock: __DEV__ });
    if (!validation.accepted) {
      console.warn('[LocationService] Rejected fix:', validation.reason);
      return;
    }

    this.lastNativeFix = {
      lat: fix.latitude,
      lng: fix.longitude,
      timestampMs: fixTimestampMs,
      receivedWallMs: nowWallMs,
    };

    const config = this.sampler.computeSamplingConfig(
      speedKmh,
      Date.now(),
      this.status.batteryTempC
    );
    this.status.samplingMode = config.mode;
    this.updateLocation({
      latitude: fix.latitude,
      longitude: fix.longitude,
      speedKmh: fix.speedKmh,
      accuracyMeters: fix.accuracyMeters,
      heading: fix.heading,
      isSimulated: false,
    });
  }

  /**
   * Smoothly drives along an OSRM polyline so emulator/QA testers can verify live movement,
   * geofence stop arrivals, speed lockout (>15 km/h), and parent map updates.
   */
  public startSimulatedDrive(path: LatLng[], cruiseSpeedKmh = 28): void {
    if (this.simInterval) {
      clearInterval(this.simInterval);
      this.simInterval = null;
    }
    if (path.length === 0) return;

    let idx = 0;
    this.status.isTracking = true;
    this.status.isSimulated = true;
    this.status.samplingMode = cruiseSpeedKmh >= 15 ? 'CRUISING' : 'CONGESTED';

    this.simInterval = setInterval(() => {
      const curr = path[idx];
      const next = path[Math.min(idx + 1, path.length - 1)];
      const heading =
        idx < path.length - 1 ? calculateBearingDegrees(curr, next) : this.status.heading ?? 0;

      const atFinalPoint = idx >= path.length - 1;
      const effectiveSpeed = atFinalPoint ? 0 : cruiseSpeedKmh;

      this.updateLocation({
        latitude: curr.latitude,
        longitude: curr.longitude,
        speedKmh: effectiveSpeed,
        accuracyMeters: 4.5,
        heading,
        batteryPct: Math.max(15, this.status.batteryPct - 0.04),
        isSimulated: true,
      });

      if (!atFinalPoint) {
        idx += 1;
      }
    }, 2500);

    this.notify();
  }

  public updateLocation(data: {
    latitude: number;
    longitude: number;
    speedKmh: number;
    accuracyMeters: number;
    heading: number;
    batteryPct?: number;
    isSimulated?: boolean;
  }): void {
    this.status.latitude = data.latitude;
    this.status.longitude = data.longitude;
    this.status.speedKmh = data.speedKmh;
    this.status.accuracyMeters = data.accuracyMeters;
    this.status.heading = data.heading;
    if (data.batteryPct !== undefined) this.status.batteryPct = data.batteryPct;
    if (data.isSimulated !== undefined) this.status.isSimulated = data.isSimulated;
    this.status.isStale = false;
    this.status.failureCode = null;
    this.status.failureMessage = null;
    this.status.lastFixTime = new Date().toISOString();

    this.resetStaleTimer();
    this.notify();

    if (this.activeStops.length > 0) {
      const transitions = this.geofenceEngine.evaluate(
        { latitude: data.latitude, longitude: data.longitude },
        this.activeStops
      );
      for (const transition of transitions) {
        if (transition.status === 'APPROACHING') {
          speechService.announceStopApproaching(transition.stop.stopName);
        } else if (transition.status === 'ARRIVED') {
          speechService.announceStopArrived(transition.stop.stopName);
        }
        this.geofenceListeners.forEach((cb) => cb(transition));
      }
    }
  }

  public setSimulatedSpeed(speedKmh: number): void {
    this.status.speedKmh = speedKmh;
    this.status.samplingMode = speedKmh >= 15 ? 'CRUISING' : speedKmh >= 3 ? 'CONGESTED' : 'STATIONARY';
    this.notify();
  }

  public isTouchLockoutActive(): boolean {
    return this.status.speedKmh > this.speedLockoutThresholdKmh;
  }

  public isTrackingActive(): boolean {
    return this.status.isTracking;
  }

  private startBatteryMonitor(): void {
    try {
      Battery.getBatteryLevelAsync()
        .then((lvl) => {
          if (lvl >= 0 && lvl <= 1) {
            this.status.batteryPct = Math.round(lvl * 100);
            this.notify();
          }
        })
        .catch(() => {});

      if (!this.batterySub) {
        this.batterySub = Battery.addBatteryLevelListener(({ batteryLevel }) => {
          if (batteryLevel >= 0 && batteryLevel <= 1) {
            this.status.batteryPct = Math.round(batteryLevel * 100);
            this.notify();
          }
        });
      }
    } catch {
      // Safe no-op in non-native environments
    }
  }

  public async stopTracking(): Promise<void> {
    if (this.simInterval) {
      clearInterval(this.simInterval);
      this.simInterval = null;
    }
    if (this.staleTimer) {
      clearTimeout(this.staleTimer);
      this.staleTimer = null;
    }
    if (this.foregroundSub) {
      this.foregroundSub.remove();
      this.foregroundSub = null;
    }
    if (this.batterySub) {
      this.batterySub.remove();
      this.batterySub = null;
    }
    speechService.stop();
    registerBackgroundFixHandler(null);

    try {
      const started = await Location.hasStartedLocationUpdatesAsync(SCHOOLRIDE_BG_LOCATION_TASK);
      if (started) {
        await Location.stopLocationUpdatesAsync(SCHOOLRIDE_BG_LOCATION_TASK);
      }
    } catch {
      // Safe no-op in non-native/simulator environments
    }

    this.status.isTracking = false;
    this.status.speedKmh = 0;
    this.status.isSimulated = false;
    this.lastNativeFix = null;
    this.notify();
  }

  private resetStaleTimer(): void {
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.staleTimer = setTimeout(() => {
      this.status.isStale = true;
      speechService.announceGpsLost();
      this.notify();
    }, 15000);
  }

  public getStatus(): GPSStatus {
    return { ...this.status };
  }
}

export const locationService = new LocationService();
