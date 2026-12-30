/**
 * Deep Link & Notification Tap Router (SR-AND-NOTIF-010)
 * Maps `schoolride://trips/{id}/live-map`, `schoolride://notifications`, and notification taps
 * to verified role-scoped screens using a NavigationContainerRef.
 */

import { createNavigationContainerRef, type LinkingOptions } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';

export const navigationRef = createNavigationContainerRef<any>();

export const APP_LINKING_CONFIG: LinkingOptions<any> = {
  prefixes: ['schoolride://', 'exp+schoolride://'],
  config: {
    screens: {
      ParentTabs: {
        screens: {
          ParentHomeTab: 'home',
          ParentLiveMapTab: 'live-map',
          ParentAlertsTab: 'notifications',
          ParentFamilyTab: 'family',
        },
      },
      ParentLiveMap: 'trips/:tripId/live-map',
      ParentAbsence: 'absences',
      ParentHandoverPin: 'handover-pin',
    },
  },
};

export function parseNotificationTarget(data: Record<string, any> | undefined): {
  screen: 'ParentLiveMap' | 'ParentAlertsTab' | null;
  params?: Record<string, any>;
} {
  if (!data || typeof data !== 'object') return { screen: null };
  const deepLink = String(data.deep_link || data.deepLink || '');
  const tripId = data.trip_id || data.tripId;
  const studentId = data.student_id || data.studentId;
  const explicitScreen = String(data.screen || '');
  const eventType = String(data.event_type || data.eventType || data.type || '').toUpperCase();

  if (deepLink.includes('live-map') || Boolean(tripId)) {
    return {
      screen: 'ParentLiveMap',
      params: studentId ? { studentId: String(studentId) } : undefined,
    };
  }
  if (
    deepLink.includes('notifications') ||
    explicitScreen === 'Notifications' ||
    explicitScreen === 'ParentAlertsTab' ||
    Boolean(eventType)
  ) {
    return { screen: 'ParentAlertsTab' };
  }
  return { screen: null };
}

function navigateToTarget(data: Record<string, any> | undefined, attempt = 0): void {
  const target = parseNotificationTarget(data);
  if (!target.screen) return;

  if (!navigationRef.isReady()) {
    if (attempt < 10) {
      setTimeout(() => navigateToTarget(data, attempt + 1), 350);
    }
    return;
  }

  try {
    (navigationRef.navigate as (screen: string, params?: Record<string, any>) => void)(
      target.screen,
      target.params
    );
  } catch {
    // Ignore if active role stack does not expose target screen
  }
}

export function attachNotificationTapListener(): () => void {
  let active = true;
  let lastHandledId: string | null = null;

  // Cold-start tap recovery when app was terminated and opened via notification tap
  if (typeof (Notifications as any).getLastNotificationResponseAsync === 'function') {
    (Notifications as any)
      .getLastNotificationResponseAsync()
      .then((initial: any) => {
        if (!active || !initial?.notification) return;
        const id = String(initial.notification.request?.identifier || '');
        if (id && id === lastHandledId) return;
        lastHandledId = id || null;
        const data = initial.notification.request?.content?.data as Record<string, any> | undefined;
        navigateToTarget(data);
      })
      .catch(() => {});
  }

  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const id = String(response?.notification?.request?.identifier || '');
    if (id && id === lastHandledId) return;
    lastHandledId = id || null;
    const data = response.notification.request.content.data as Record<string, any> | undefined;
    navigateToTarget(data);
  });

  return () => {
    active = false;
    sub.remove();
  };
}
