/**
 * SchoolRide Android Runtime Permissions Service
 * Requests Android 13+ POST_NOTIFICATIONS, Fine GPS, and Background Location cleanly,
 * evaluates readiness per role, and opens system settings when needed.
 */

import { Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Location from 'expo-location';
import { notificationService } from './notification.service';
import type { MobileRole } from '../types';

export interface PermissionSnapshot {
  notificationsGranted: boolean;
  notificationsCanAskAgain: boolean;
  locationForegroundGranted: boolean;
  locationForegroundCanAskAgain: boolean;
  locationBackgroundGranted: boolean;
  locationBackgroundCanAskAgain: boolean;
  locationAccuracy?: 'fine' | 'coarse' | 'none';
}

export interface PermissionsReadiness {
  allRequiredGranted: boolean;
  missingLabels: string[];
}

export function evaluatePermissionsReadiness(
  snapshot: PermissionSnapshot,
  role?: MobileRole | null
): PermissionsReadiness {
  const missingLabels: string[] = [];

  if (!snapshot.notificationsGranted) {
    missingLabels.push('Android Notifications');
  }

  if (role === 'DRIVER') {
    if (!snapshot.locationForegroundGranted) {
      missingLabels.push('Precise Bus GPS Location');
    } else if (snapshot.locationAccuracy === 'coarse') {
      missingLabels.push('Precise Location (Currently Approximate Only)');
    }
    if (!snapshot.locationBackgroundGranted) {
      missingLabels.push('Background Route Location');
    }
  }

  return {
    allRequiredGranted: missingLabels.length === 0,
    missingLabels,
  };
}

class PermissionsService {
  public async getSnapshot(): Promise<PermissionSnapshot> {
    let notifStatus = 'undetermined';
    let notifCanAskAgain = true;
    let fgStatus = 'undetermined';
    let fgCanAskAgain = true;
    let bgStatus = 'undetermined';
    let bgCanAskAgain = true;
    let locationAccuracy: 'fine' | 'coarse' | 'none' = 'none';

    try {
      const notif = await Notifications.getPermissionsAsync();
      notifStatus = notif.status;
      notifCanAskAgain = notif.canAskAgain ?? true;
    } catch {
      // Headless/test environment
    }

    try {
      const fg = await Location.getForegroundPermissionsAsync();
      fgStatus = fg.status;
      fgCanAskAgain = fg.canAskAgain ?? true;
      const androidAcc = (fg as any)?.android?.accuracy;
      if (fgStatus === 'granted') {
        locationAccuracy = androidAcc === 'coarse' ? 'coarse' : 'fine';
      }
      const bg = await Location.getBackgroundPermissionsAsync();
      bgStatus = bg.status;
      bgCanAskAgain = bg.canAskAgain ?? true;
    } catch {
      // Headless/test environment
    }

    return {
      notificationsGranted: notifStatus === 'granted',
      notificationsCanAskAgain: notifCanAskAgain,
      locationForegroundGranted: fgStatus === 'granted',
      locationForegroundCanAskAgain: fgCanAskAgain,
      locationBackgroundGranted: bgStatus === 'granted',
      locationBackgroundCanAskAgain: bgCanAskAgain,
      locationAccuracy,
    };
  }

  /**
   * Ensures Android notification channels exist before prompting (required on Android 13+
   * so POST_NOTIFICATIONS dialog reliably triggers).
   */
  public async ensureNotificationPermission(): Promise<{
    granted: boolean;
    canAskAgain: boolean;
  }> {
    await notificationService.configureChannels();
    try {
      const current = await Notifications.getPermissionsAsync();
      if (current.status === 'granted') {
        return { granted: true, canAskAgain: current.canAskAgain ?? true };
      }
      const requested = await Notifications.requestPermissionsAsync();
      return {
        granted: requested.status === 'granted',
        canAskAgain: requested.canAskAgain ?? true,
      };
    } catch {
      return { granted: false, canAskAgain: false };
    }
  }

  public async requestAllForRole(role?: MobileRole | null): Promise<PermissionSnapshot> {
    await this.ensureNotificationPermission();

    if (role === 'DRIVER') {
      try {
        const fg = await Location.requestForegroundPermissionsAsync();
        if (fg.status === 'granted') {
          await Location.requestBackgroundPermissionsAsync();
        }
      } catch {
        // Safe fallback on simulators without GPS
      }
    }

    return this.getSnapshot();
  }

  public async openAppSettings(): Promise<void> {
    try {
      if (Platform.OS === 'ios' || Platform.OS === 'android') {
        await Linking.openSettings();
      }
    } catch {
      // Ignore unsupported environments
    }
  }

  /**
   * Opens Android system Location Services / Google Location Accuracy settings directly,
   * falling back to App Settings if the platform intent is unavailable.
   */
  public async openLocationSettings(): Promise<void> {
    try {
      if (Platform.OS === 'android' && typeof (Linking as any).sendIntent === 'function') {
        await (Linking as any).sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
        return;
      }
    } catch {
      // Fall back to App Settings below
    }
    await this.openAppSettings();
  }
}

export const permissionsService = new PermissionsService();
