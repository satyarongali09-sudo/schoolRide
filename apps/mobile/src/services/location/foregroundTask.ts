/**
 * Headless Android Foreground Location Task Definition
 * Registered at app module root so Android 14+ Foreground Service survives screen lock & app backgrounding.
 */

import * as TaskManager from 'expo-task-manager';
import type { LocationObject } from 'expo-location';

export const SCHOOLRIDE_BG_LOCATION_TASK = 'SCHOOLRIDE_BG_LOCATION_TASK';

type BackgroundFixHandler = (locations: LocationObject[]) => void;
let activeHandler: BackgroundFixHandler | null = null;

export function registerBackgroundFixHandler(handler: BackgroundFixHandler | null): void {
  activeHandler = handler;
}

if (!TaskManager.isTaskDefined(SCHOOLRIDE_BG_LOCATION_TASK)) {
  TaskManager.defineTask(SCHOOLRIDE_BG_LOCATION_TASK, async ({ data, error }) => {
    if (error) {
      console.warn('[BackgroundLocationTask] Task error:', error.message);
      return;
    }
    const payload = data as { locations?: LocationObject[] } | undefined;
    if (payload?.locations && payload.locations.length > 0 && activeHandler) {
      activeHandler(payload.locations);
    }
  });
}
