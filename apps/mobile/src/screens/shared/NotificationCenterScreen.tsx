/**
 * SchoolRide Notification Center Screen
 * Chronological feed of stop arrivals, boarding/drop-off custody alerts, and emergencies.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { parentService } from '../../services/parent.service';
import { demoBusService } from '../../services/demo-bus.service';
import { notificationService } from '../../services/notification.service';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography } from '../../theme';
import { formatTimeDisplay } from '../../utilities/formatters';
import type { AppNotificationItem } from '../../types';

interface NotificationCenterScreenProps {
  onBack?: () => void;
  showHeader?: boolean;
}

const CATEGORY_ICON: Record<
  AppNotificationItem['category'],
  { name: React.ComponentProps<typeof Ionicons>['name']; color: string }
> = {
  TRANSIT: { name: 'bus', color: colors.primaryLight },
  CUSTODY: { name: 'shield-checkmark', color: colors.successLight },
  EMERGENCY: { name: 'warning', color: colors.dangerLight },
  ANNOUNCEMENT: { name: 'megaphone', color: colors.info },
};

export const NotificationCenterScreen: React.FC<NotificationCenterScreenProps> = ({
  onBack,
  showHeader = true,
}) => {
  const { user, activeRole, isDemoMode } = useAuth();
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const rows = await parentService.getNotifications(user.id);
    setItems(rows);
  }, [user]);

  useEffect(() => {
    load();
    const unsubRealtime = notificationService.addRealtimeListener((incoming) => {
      setItems((prev) => (prev.some((n) => n.id === incoming.id) ? prev : [incoming, ...prev]));
    });
    const unsubDemo = isDemoMode
      ? demoBusService.subscribe(() => {
          setItems(demoBusService.getNotifications());
        })
      : () => {};
    return () => {
      unsubRealtime();
      unsubDemo();
    };
  }, [load, isDemoMode]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleTap = async (item: AppNotificationItem) => {
    if (!item.isRead) {
      await parentService.markNotificationRead(item.id);
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
    }
  };

  const handleMarkAllRead = () => {
    if (isDemoMode) {
      demoBusService.markAllNotificationsRead();
    } else {
      items.filter((i) => !i.isRead).forEach((i) => parentService.markNotificationRead(i.id));
    }
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const unreadCount = items.filter((i) => !i.isRead).length;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {showHeader && (
        <Header
          title="Alerts & Updates"
          subtitle={unreadCount > 0 ? `${unreadCount} unread notification(s)` : 'All caught up'}
          role={activeRole || 'PARENT'}
          isDemoMode={isDemoMode}
        />
      )}

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.topRow}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          {unreadCount > 0 && (
            <TouchableOpacity
              onPress={handleMarkAllRead}
              style={styles.markAllBtn}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
            >
              <Text style={styles.markAllText}>Mark All Read</Text>
            </TouchableOpacity>
          )}
        </View>

        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="notifications-off-outline" size={38} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No alerts yet</Text>
            <Text style={styles.emptyDesc}>
              Stop arrivals, child boarding confirmations, and school announcements will appear here automatically.
            </Text>
          </View>
        ) : (
          items.map((item) => {
            const meta = CATEGORY_ICON[item.category];
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.card, !item.isRead && styles.cardUnread]}
                onPress={() => handleTap(item)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}. ${item.body}`}
                accessibilityState={{ selected: !item.isRead }}
              >
                <View style={styles.iconWrap}>
                  <Ionicons name={meta.name} size={20} color={meta.color} />
                </View>
                <View style={styles.contentCol}>
                  <View style={styles.titleRow}>
                    <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
                    {!item.isRead && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.itemBody}>{item.body}</Text>
                  <Text style={styles.itemTime}>{formatTimeDisplay(item.sentAt)}</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        {onBack && (
          <BigButton title="Back" icon="arrow-back-outline" variant="secondary" compact onPress={onBack} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: typography.fontSize.bodyLg, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  markAllBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.sm,
  },
  markAllText: { color: colors.primaryLight, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.bold },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  emptyTitle: { fontSize: typography.fontSize.bodyLg, fontWeight: typography.fontWeight.bold, color: colors.textPrimary },
  emptyDesc: { fontSize: typography.fontSize.bodySm, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  cardUnread: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentCol: { flex: 1 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  itemTitle: { flex: 1, fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.bold, color: colors.textPrimary },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  itemBody: { fontSize: typography.fontSize.bodySm, color: colors.textSecondary, marginTop: 3, lineHeight: 19 },
  itemTime: { fontSize: typography.fontSize.caption, color: colors.textMuted, marginTop: 6, fontFamily: typography.fontFamily.mono },
});
