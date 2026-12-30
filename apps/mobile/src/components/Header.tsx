import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
} from 'react-native';
import { Text } from './ChalkText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { locationService } from '../services/location.service';
import { offlineQueue } from '../services/offline-queue.service';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { SyncQueueModal } from './SyncQueueModal';
import { colors, radii, spacing, typography } from '../theme';
import type { GPSStatus, UserRole } from '../types';

interface HeaderProps {
  title: string;
  role?: UserRole;
  subtitle?: string;
  status?: string;
  isDemoMode?: boolean;
  onLogout?: () => void;
  onRoleSwitch?: () => void;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  role = 'DRIVER',
  subtitle,
  status,
  isDemoMode = false,
  onLogout,
  onRoleSwitch,
  onOpenNotifications,
  onOpenProfile,
}) => {
  const insets = useSafeAreaInsets();
  const topPad = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 12 : 12) + 6;
  const { isConnected } = useNetworkStatus();
  const [gpsStatus, setGpsStatus] = useState<GPSStatus>(locationService.getStatus());
  const [pendingSync, setPendingSync] = useState(offlineQueue.getPendingCount());
  const [syncModalVisible, setSyncModalVisible] = useState(false);

  const syncPillState = !isConnected
    ? {
        label: pendingSync > 0 ? `Offline · ${pendingSync}` : 'Offline',
        icon: 'cloud-offline' as const,
        style: styles.pillOffline,
        color: colors.dangerLight,
      }
    : pendingSync > 0
      ? {
          label: `Syncing · ${pendingSync}`,
          icon: 'sync' as const,
          style: styles.pillPending,
          color: colors.primaryLight,
        }
      : {
          label: status || 'Synced',
          icon: 'cloud-done' as const,
          style: styles.pillSynced,
          color: colors.successLight,
        };

  useEffect(() => {
    const unsubLocation = locationService.subscribe(setGpsStatus);
    const unsubQueue = offlineQueue.subscribe((_, pending) => setPendingSync(pending));
    return () => {
      unsubLocation();
      unsubQueue();
    };
  }, []);

  const badgeMeta =
    role === 'DRIVER'
      ? { label: 'DRIVER CABIN', icon: 'bus' as const, bg: colors.roleDriver, fg: colors.textInverse }
      : role === 'ATTENDANT'
        ? { label: 'ATTENDANT', icon: 'clipboard' as const, bg: colors.roleAttendant, fg: colors.textOnSolid }
        : { label: 'PARENT PORTAL', icon: 'shield-checkmark' as const, bg: colors.roleParent, fg: colors.textOnSolid };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.topRow}>
        <View style={styles.titleCol}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
          ) : null}

          <View style={styles.roleBadgeContainer}>
            <View style={[styles.roleBadge, { backgroundColor: badgeMeta.bg }]}>
              <Ionicons name={badgeMeta.icon} size={11} color={badgeMeta.fg} />
              <Text style={[styles.roleText, { color: badgeMeta.fg }]}>{badgeMeta.label}</Text>
            </View>

            {isDemoMode && (
              <View style={styles.demoBadge}>
                <Text style={styles.demoText}>OFFLINE DEMO</Text>
              </View>
            )}

            {onRoleSwitch && (
              <TouchableOpacity
                onPress={onRoleSwitch}
                style={styles.switchButton}
                accessibilityRole="button"
                accessibilityLabel="Switch active role"
              >
                <Ionicons name="swap-horizontal" size={12} color={colors.textSecondary} />
                <Text style={styles.switchText}>Switch</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.rightActions}>
          <TouchableOpacity
            onPress={() => setSyncModalVisible(true)}
            style={[styles.statusPill, syncPillState.style]}
            accessibilityRole="button"
            accessibilityLabel={`Sync status: ${syncPillState.label}. Tap to inspect offline queue`}
          >
            <Ionicons
              name={syncPillState.icon}
              size={12}
              color={syncPillState.color}
            />
            <Text style={[styles.statusPillText, { color: syncPillState.color }]}>
              {syncPillState.label}
            </Text>
          </TouchableOpacity>

          {onOpenNotifications && (
            <TouchableOpacity
              onPress={onOpenNotifications}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          )}

          {onOpenProfile && (
            <TouchableOpacity
              onPress={onOpenProfile}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
            >
              <Ionicons name="person-circle-outline" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          )}

          {onLogout && (
            <TouchableOpacity
              onPress={onLogout}
              style={styles.logoutButton}
              accessibilityRole="button"
              accessibilityLabel="Sign out"
            >
              <Ionicons name="log-out-outline" size={18} color={colors.dangerLight} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {role !== 'PARENT' && (
        <>
          <View style={styles.gpsBar}>
            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>GPS:</Text>
              <Text
                style={[
                  styles.gpsValue,
                  !gpsStatus.isTracking || gpsStatus.isStale
                    ? styles.gpsInactive
                    : !gpsStatus.lastFixTime || (gpsStatus.accuracyMeters ?? 0) > 65
                      ? styles.gpsWarning
                      : styles.gpsActive,
                ]}
              >
                {!gpsStatus.isTracking
                  ? 'STANDBY'
                  : !gpsStatus.lastFixTime
                    ? 'ACQUIRING'
                    : gpsStatus.isStale
                      ? 'SIGNAL LOST'
                      : (gpsStatus.accuracyMeters ?? 0) > 65
                        ? 'WEAK GPS'
                        : gpsStatus.isSimulated
                          ? 'SIMULATED'
                          : 'LOCKED'}
              </Text>
            </View>

            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>Speed:</Text>
              <Text style={styles.gpsValue}>
                {gpsStatus.isStale ? '--' : `${Math.round(gpsStatus.speedKmh)} km/h`}
              </Text>
            </View>

            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>Acc:</Text>
              <Text style={styles.gpsValue}>
                {gpsStatus.accuracyMeters != null && !gpsStatus.isStale
                  ? `±${Math.round(gpsStatus.accuracyMeters)}m`
                  : '--'}
              </Text>
            </View>

            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>Bat:</Text>
              <Text style={styles.gpsValue}>{Math.round(gpsStatus.batteryPct)}%</Text>
            </View>
          </View>

          {gpsStatus.isStale && gpsStatus.isTracking && (
            <View style={styles.staleBanner}>
              <Ionicons name="warning" size={14} color={colors.dangerLight} />
              <Text style={styles.staleText}>GPS Signal Stale (&gt; 15s without satellite fix)</Text>
            </View>
          )}
        </>
      )}

      <SyncQueueModal
        visible={syncModalVisible}
        onClose={() => setSyncModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  titleCol: {
    flex: 1,
  },
  title: {
    fontSize: typography.fontSize.titleSm,
    fontWeight: typography.fontWeight.heavy,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: typography.fontSize.caption + 1,
    color: colors.textSecondary,
    marginTop: 2,
  },
  roleBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 6,
    gap: 6,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.xs,
  },
  roleText: {
    color: colors.textInverse,
    fontWeight: typography.fontWeight.black,
    fontSize: 10,
    letterSpacing: 0.4,
  },
  demoBadge: {
    backgroundColor: colors.warningBackground,
    borderColor: colors.warning,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
  },
  demoText: {
    color: colors.primaryLight,
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
    minWidth: 64,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  switchText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: typography.fontWeight.semibold,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
    minWidth: 68,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  pillSynced: {
    backgroundColor: colors.successBackground,
  },
  pillPending: {
    backgroundColor: colors.warningBackground,
  },
  pillOffline: {
    backgroundColor: colors.dangerBackground,
  },
  statusPillText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoutButton: {
    width: 48,
    height: 48,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  gpsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 4,
    columnGap: 8,
    backgroundColor: colors.surfaceElevated,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radii.sm,
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  gpsMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gpsLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: typography.fontWeight.semibold,
  },
  gpsValue: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  gpsActive: {
    color: colors.successLight,
  },
  gpsWarning: {
    color: colors.primaryLight,
  },
  gpsInactive: {
    color: colors.dangerLight,
  },
  staleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.dangerBackground,
    padding: 6,
    borderRadius: radii.xs,
    marginTop: 6,
  },
  staleText: {
    color: colors.dangerLight,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
  },
});
