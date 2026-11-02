import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { locationService } from '../services/location.service';
import { offlineQueue } from '../services/offline-queue.service';
import type { GPSStatus, UserRole } from '../types';

interface HeaderProps {
  title: string;
  role: UserRole;
  onLogout?: () => void;
  onRoleSwitch?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ title, role, onLogout, onRoleSwitch }) => {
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

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.roleBadgeContainer}>
            <View style={[styles.roleBadge, role === 'DRIVER' ? styles.driverBadge : styles.attendantBadge]}>
              <Text style={styles.roleText}>{role === 'DRIVER' ? '🚌 DRIVER CABIN' : '📋 ATTENDANT'}</Text>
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
              {pendingSync > 0 ? `⏳ Sync: ${pendingSync}` : '☁ Synced'}
            </Text>
          </View>

          {onLogout && (
            <TouchableOpacity onPress={onLogout} style={styles.logoutButton}>
              <Text style={styles.logoutText}>Exit</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* GPS Telemetry Bar */}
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
    backgroundColor: '#6366f1',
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#334155',
    borderRadius: 6,
  },
  logoutText: {
    color: '#f87171',
    fontWeight: '700',
    fontSize: 12,
  },
  gpsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  gpsMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gpsLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  gpsValue: {
    fontSize: 11,
    color: '#e2e8f0',
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  gpsActive: {
    color: '#34d399',
  },
  gpsInactive: {
    color: '#94a3b8',
  },
  staleBanner: {
    backgroundColor: '#7f1d1d',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  staleText: {
    color: '#fca5a5',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
});
