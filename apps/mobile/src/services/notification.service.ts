/**
 * SchoolRide Android Push & Local Notification Service
 * Configures the 4 Android notification channels, registers device tokens in Supabase,
 * and fires immediate local alerts on stop arrivals, boarding, and emergencies.
 */

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { supabase } from './supabase';
import { APP_CONFIG } from '../constants/config';
import { usePreferencesStore } from '../stores/usePreferencesStore';
import type { AppNotificationItem } from '../types';

const EAS_PROJECT_ID = '1d9ead0c-968d-444c-8c9d-e5f9122e8dd3';

export const NOTIFICATION_CHANNELS = {
  EMERGENCY: 'schoolride_emergencies',
  TRANSIT: 'schoolride_student_transit',
  DRIVER_TRACKING: 'schoolride_driver_tracking',
  ANNOUNCEMENTS: 'schoolride_announcements',
  OTP: 'schoolride_otp_verification',
  CUSTODY: 'schoolride_custody',
} as const;

export function classifyNotificationCategory(
  metadata?: Record<string, any> | null
): AppNotificationItem['category'] {
  const eventType = String(metadata?.event_type || metadata?.status || '').toUpperCase();
  if (
    eventType.includes('SOS') ||
    eventType.includes('EMERGENCY') ||
    eventType.includes('ACCIDENT') ||
    eventType.includes('MEDICAL')
  ) {
    return 'EMERGENCY';
  }
  if (
    eventType.includes('HANDOVER') ||
    eventType.includes('BOARD') ||
    eventType.includes('DROP') ||
    eventType.includes('CUSTODY')
  ) {
    return 'CUSTODY';
  }
  if (metadata?.route_stop_id || eventType.includes('TRIP') || eventType.includes('APPROACH') || eventType.includes('ARRIV')) {
    return 'TRANSIT';
  }
  return 'ANNOUNCEMENT';
}

export function shouldDeliverRealtimeAlert(
  category: AppNotificationItem['category'],
  prefs: { notifyApproaching: boolean; notifyAnnouncements: boolean },
  metadata?: Record<string, any> | null
): boolean {
  if (category === 'EMERGENCY' || category === 'CUSTODY') {
    return true;
  }
  if (category === 'ANNOUNCEMENT') {
    return prefs.notifyAnnouncements;
  }
  const status = String(metadata?.status || '').toUpperCase();
  if (status === 'APPROACHING') {
    return prefs.notifyApproaching;
  }
  return true;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

class NotificationService {
  private configured = false;
  private currentDeviceToken: string | null = null;
  private pushUnavailableReason: string | null = null;
  private recentNotifCache = new Map<string, number>();
  private realtimeListeners = new Set<(item: AppNotificationItem) => void>();

  public getPushRegistrationState(): {
    registered: boolean;
    hasToken: boolean;
    reason: string | null;
  } {
    return {
      registered: Boolean(this.currentDeviceToken),
      hasToken: Boolean(this.currentDeviceToken),
      reason: this.pushUnavailableReason,
    };
  }

  public addRealtimeListener(listener: (item: AppNotificationItem) => void): () => void {
    this.realtimeListeners.add(listener);
    return () => this.realtimeListeners.delete(listener);
  }

  public async configureChannels(): Promise<void> {
    if (this.configured) return;
    this.configured = true;

    if (Platform.OS !== 'android') return;

    try {
      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.EMERGENCY, {
        name: 'Emergency & SOS Alerts',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 400, 200, 400],
        lightColor: '#ef4444',
        enableLights: true,
        enableVibrate: true,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.TRANSIT, {
        name: 'Student Boarding & Bus Stops',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
        lightColor: '#f59e0b',
        enableVibrate: true,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.DRIVER_TRACKING, {
        name: 'Driver Background Tracking',
        importance: Notifications.AndroidImportance.DEFAULT,
        enableVibrate: false,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.ANNOUNCEMENTS, {
        name: 'School Transport Announcements',
        importance: Notifications.AndroidImportance.DEFAULT,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.OTP, {
        name: 'Login Verification OTP Codes',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 200, 100, 200],
        lightColor: '#F6BD41',
        enableLights: true,
        enableVibrate: true,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.CUSTODY, {
        name: 'Child Boarding & Custody Alerts',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 150, 300],
        lightColor: '#2E9E76',
        enableLights: true,
        enableVibrate: true,
      });
    } catch (err) {
      console.warn('[NotificationService] Channel setup skipped:', err);
    }
  }

  public async registerDeviceToken(profileId: string, isDemoMode = false): Promise<string | null> {
    await this.configureChannels();
    if (isDemoMode || !profileId) return null;

    try {
      const existing = await Notifications.getPermissionsAsync();
      let finalStatus = existing.status;
      if (finalStatus !== 'granted') {
        const req = await Notifications.requestPermissionsAsync();
        finalStatus = req.status;
      }
      if (finalStatus !== 'granted') return null;

      const tokenRes = await Notifications.getExpoPushTokenAsync({
        projectId: EAS_PROJECT_ID,
      }).catch((err: any) => {
        this.pushUnavailableReason = err?.message || 'Remote FCM credentials (google-services.json) not configured.';
        return null;
      });
      const token = tokenRes?.data;
      if (!token) {
        if (!this.pushUnavailableReason) {
          this.pushUnavailableReason = 'Remote push token unavailable (FCM not configured).';
        }
        return null;
      }

      await supabase.from('device_push_tokens').upsert(
        {
          profile_id: profileId,
          device_token: token,
          platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'profile_id,device_token' }
      );

      this.currentDeviceToken = token;
      this.pushUnavailableReason = null;
      return token;
    } catch (err: any) {
      this.pushUnavailableReason = err?.message || 'Push registration failed.';
      return null;
    }
  }

  public async unregisterDeviceToken(profileId?: string | null): Promise<void> {
    if (!profileId) return;
    try {
      let query = supabase
        .from('device_push_tokens')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('profile_id', profileId);
      // Only deactivate this device's token so other family devices keep receiving alerts
      if (this.currentDeviceToken) {
        query = query.eq('device_token', this.currentDeviceToken);
      } else {
        return;
      }
      await query;
      this.currentDeviceToken = null;
    } catch {
      // Safe best-effort cleanup
    }
  }

  public async sendLocalNotification(
    title: string,
    body: string,
    channel: keyof typeof NOTIFICATION_CHANNELS = 'TRANSIT',
    data?: Record<string, any>
  ): Promise<void> {
    try {
      // Suppress identical duplicate alerts fired within 5 seconds
      const dedupeKey = `${channel}:${title}:${body}`;
      const now = Date.now();
      const prev = this.recentNotifCache.get(dedupeKey);
      if (prev && now - prev < 5000) return;
      this.recentNotifCache.set(dedupeKey, now);
      if (this.recentNotifCache.size > 50) {
        const cutoff = now - 30000;
        for (const [k, ts] of this.recentNotifCache.entries()) {
          if (ts < cutoff) this.recentNotifCache.delete(k);
        }
      }

      await this.configureChannels();
      const channelId = NOTIFICATION_CHANNELS[channel];
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          data: data || {},
          ...(Platform.OS === 'android' ? { channelId } : {}),
        },
        // BUG-031 FIX: Pass Android channelId in trigger so Expo routes away from fallback channel
        trigger: Platform.OS === 'android' ? ({ channelId } as any) : null,
      });
    } catch {
      // Safe no-op in headless/test runtimes
    }
  }

  public subscribeToRealtimeNotifications(
    profileId: string,
    onNewNotification?: (item: AppNotificationItem) => void
  ): () => void {
    if (!profileId) return () => {};

    const channel = supabase
      .channel(`user-notifications:${profileId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_profile_id=eq.${profileId}`,
        },
        ({ new: row }: any) => {
          if (!row?.id) return;
          const category = classifyNotificationCategory(row.metadata);
          const item: AppNotificationItem = {
            id: String(row.id),
            title: String(row.title || 'SchoolRide Alert'),
            body: String(row.body || ''),
            category,
            sentAt: String(row.sent_at || new Date().toISOString()),
            isRead: row.delivery_status === 'DELIVERED',
            metadata: row.metadata || undefined,
          };

          const prefs = usePreferencesStore.getState();
          if (shouldDeliverRealtimeAlert(category, prefs, row.metadata)) {
            const androidChannel: keyof typeof NOTIFICATION_CHANNELS =
              category === 'EMERGENCY'
                ? 'EMERGENCY'
                : category === 'CUSTODY'
                  ? 'CUSTODY'
                  : category === 'ANNOUNCEMENT'
                    ? 'ANNOUNCEMENTS'
                    : 'TRANSIT';
            this.sendLocalNotification(item.title, item.body, androidChannel, {
              ...row.metadata,
              screen: 'Notifications',
            }).catch(() => {});
          }

          onNewNotification?.(item);
          this.realtimeListeners.forEach((fn) => fn(item));
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {
        // Ignore cleanup failures
      }
    };
  }

  public async dispatchTripPush(params: {
    tripId?: string;
    title: string;
    body: string;
    channel?: keyof typeof NOTIFICATION_CHANNELS;
    eventType?: string;
    selfTest?: boolean;
  }): Promise<{ dispatched: number }> {
    try {
      const { data, error } = await supabase.rpc('get_trip_guardian_push_tokens', {
        p_trip_id: params.selfTest ? null : params.tripId || null,
      });

      const tokens: string[] =
        !error && data?.success && Array.isArray(data?.tokens)
          ? (data.tokens as string[]).filter(Boolean)
          : [];

      if (tokens.length === 0 || typeof fetch !== 'function') {
        return { dispatched: 0 };
      }

      const channelId = NOTIFICATION_CHANNELS[params.channel || 'TRANSIT'];
      const messages = tokens.slice(0, 100).map((to) => ({
        to,
        sound: 'default',
        title: params.title.slice(0, 120),
        body: params.body.slice(0, 400),
        channelId,
        priority: channelId === NOTIFICATION_CHANNELS.EMERGENCY ? 'high' : 'default',
        data: { tripId: params.tripId, type: params.eventType || 'TRANSIT_UPDATE' },
      }));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(messages),
        signal: controller.signal,
      });
      clearTimeout(timer);
      return { dispatched: resp.ok ? messages.length : 0 };
    } catch {
      return { dispatched: 0 };
    }
  }
}

export const notificationService = new NotificationService();
