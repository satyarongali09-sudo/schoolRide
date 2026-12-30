/**
 * OEM Battery Killer Whitelisting Helper (India Budget Android Matrix)
 * Detects device manufacturer and provides actionable steps so background GPS
 * survives HyperOS / MIUI, FuntouchOS, ColorOS, and One UI.
 */

import { Linking } from 'react-native';
import * as Device from 'expo-device';

export interface OemBatteryGuide {
  manufacturer: string;
  osLabel: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  steps: string[];
}

export function resolveOemBatteryGuide(rawManufacturer?: string | null): OemBatteryGuide {
  const mfg = (rawManufacturer || 'Android').trim().toLowerCase();

  if (mfg.includes('xiaomi') || mfg.includes('redmi') || mfg.includes('poco')) {
    return {
      manufacturer: 'Xiaomi / Redmi / Poco',
      osLabel: 'MIUI / HyperOS',
      severity: 'HIGH',
      steps: [
        'Open App Info -> Battery Saver -> Select "No restrictions".',
        'Enable "Autostart" for SchoolRide so GPS resumes after lock.',
        'Lock SchoolRide in Recent Apps (swipe down -> tap padlock icon).',
      ],
    };
  }

  if (mfg.includes('vivo') || mfg.includes('iqoo')) {
    return {
      manufacturer: 'Vivo / iQOO',
      osLabel: 'Funtouch OS',
      severity: 'HIGH',
      steps: [
        'Open Settings -> Battery -> Background Power Consumption Management.',
        'Set SchoolRide to "Allow high background power usage".',
        'Enable Autostart inside iManager -> App Manager.',
      ],
    };
  }

  if (mfg.includes('oppo') || mfg.includes('realme') || mfg.includes('oneplus')) {
    return {
      manufacturer: 'Oppo / Realme / OnePlus',
      osLabel: 'ColorOS / OxygenOS',
      severity: 'HIGH',
      steps: [
        'Open App Info -> Battery Usage -> Allow Background Activity.',
        'Enable "Allow Auto-Launch" so foreground service is never suspended.',
      ],
    };
  }

  if (mfg.includes('samsung')) {
    return {
      manufacturer: 'Samsung',
      osLabel: 'One UI',
      severity: 'MEDIUM',
      steps: [
        'Open Device Care -> Battery -> Background Usage Limits.',
        'Add SchoolRide to "Never sleeping apps".',
        'In App Info -> Battery, select "Unrestricted".',
      ],
    };
  }

  return {
    manufacturer: rawManufacturer || 'Android Device',
    osLabel: 'Stock Android',
    severity: 'LOW',
    steps: [
      'Open App Info -> App Battery Usage -> Select "Unrestricted".',
      'Grant "Allow all the time" location permission for continuous route tracking.',
    ],
  };
}

class OemBatteryService {
  public getDeviceGuide(): OemBatteryGuide {
    return resolveOemBatteryGuide(Device.manufacturer || Device.brand);
  }

  public async openAppBatterySettings(): Promise<void> {
    try {
      await Linking.openSettings();
    } catch {
      // Ignore if settings intent unavailable
    }
  }
}

export const oemBatteryService = new OemBatteryService();
