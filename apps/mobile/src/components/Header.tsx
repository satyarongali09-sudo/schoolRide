import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { locationService } from '../services/location.service';
import { offlineQueue } from '../services/offline-queue.service';
import type { GPSStatus, UserRole } from '../types';

interface HeaderProps {
  title: string;
  role?: UserRole;
  subtitle?: string;
  status?: string;
  onLogout?: () => void;
  onRoleSwitch?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  role = 'DRIVER',
  subtitle,
  status,
  onLogout,
  onRoleSwitch,
}) => {
  const [gpsStatus, setGpsStatus] = useState<GPSStatus>(locationService.getStatus());
  const [pendingSync, setPendingSync] = useState(offlineQueue.getPendingCount());

  useEffect(() => {
    const unsubLocation = locationService.subscribe(setGpsStatus);
    const unsubQueue = offlineQueue.subscribe((_, pending) => setPendingSync(pending));
    return () => {
      unsubLocation();
      unsubQueue();
    };
  }, []);

  const getBadgeStyle = () => {
    if (role === 'DRIVER') return styles.driverBadge;
    if (role === 'ATTENDANT') return styles.attendantBadge;
    return styles.parentBadge;
  };

  const getBadgeLabel = () => {
    if (role === 'DRIVER') return '🚌 DRIVER CABIN';
    if (role === 'ATTENDANT') return '📋 ATTENDANT';
    return '👨‍👩‍👦 PARENT PORTAL';
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.title}>{title}</Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          <View style={styles.roleBadgeContainer}>
            <View style={[styles.roleBadge, getBadgeStyle()]}>
              <Text style={styles.roleText}>{getBadgeLabel()}</Text>
            </View>
            {onRoleSwitch && (
              <TouchableOpacity onPress={onRoleSwitch} style={styles.switchButton}>
                <Text style={styles.switchText}>Switch Role</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.rightActions}>
          {/* Sync indicator */}
          <View style={[styles.statusPill, pendingSync > 0 ? styles.pillPending : styles.pillSynced]}>
            <Text style={styles.statusPillText}>
              {pendingSync > 0 ? `⏳ Sync: ${pendingSync}` : (status || '☁ Synced')}
            </Text>
          </View>

          {onLogout && (
            <TouchableOpacity onPress={onLogout} style={styles.logoutButton}>
              <Text style={styles.logoutText}>Exit</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* GPS Telemetry Bar (Shown for fleet roles) */}
      {role !== 'PARENT' && (
        <>
          <View style={styles.gpsBar}>
            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>GPS Fix:</Text>
              <Text style={[styles.gpsValue, gpsStatus.isTracking ? styles.gpsActive : styles.gpsInactive]}>
                {gpsStatus.isTracking ? 'LOCKED' : 'OFFLINE'}
              </Text>
            </View>

            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>Speed:</Text>
              <Text style={styles.gpsValue}>{gpsStatus.speedKmh} km/h</Text>
            </View>

            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>Accuracy:</Text>
              <Text style={styles.gpsValue}>&plusmn;{gpsStatus.accuracyMeters}m</Text>
            </View>

            <View style={styles.gpsMetric}>
              <Text style={styles.gpsLabel}>Battery:</Text>
              <Text style={styles.gpsValue}>{Math.round(gpsStatus.batteryPct)}%</Text>
            </View>
          </View>

          {/* Stale GPS Warning Banner */}
          {gpsStatus.isStale && gpsStatus.isTracking && (
            <View style={styles.staleBanner}>
              <Text style={styles.staleText}>⚠️ GPS Signal Stale (&gt; 15s without satellite fix)</Text>
            </View>
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0f172a',
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  roleBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  driverBadge: {
    backgroundColor: '#f59e0b',
  },
  attendantBadge: {
    backgroundColor: '#3b82f6',
  },
  parentBadge: {
    backgroundColor: '#10b981',
  },
  roleText: {
    color: '#090d16',
    fontWeight: '900',
    fontSize: 11,
  },
  switchButton: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#1e293b',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#475569',
  },
  switchText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pillSynced: {
    backgroundColor: '#064e3b',
  },
  pillPending: {
    backgroundColor: '#78350f',
  },
  statusPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  logoutButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#334155',
    borderRadius: 6,
  },
  logoutText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '700',
  },
  gpsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  gpsMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gpsLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600',
  },
  gpsValue: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  gpsActive: {
    color: '#34d399',
  },
  gpsInactive: {
    color: '#f87171',
  },
  staleBanner: {
    backgroundColor: '#7f1d1d',
    padding: 6,
    borderRadius: 4,
    marginTop: 6,
    alignItems: 'center',
  },
  staleText: {
    color: '#fecaca',
    fontSize: 11,
    fontWeight: '700',
  },
});
