/**
 * SchoolRide SQLite WAL Sync Queue Diagnostic Modal
 * Displays local persistence status, pending FIFO safety/telemetry counts,
 * recent queued events, and a manual Force Sync button.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  ScrollView,
} from 'react-native';
import { Text } from './ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { databaseService } from '../services/database.service';
import { offlineQueue } from '../services/offline-queue.service';
import { BigButton } from './BigButton';
import { colors, radii, spacing, typography } from '../theme';
import { formatTimeDisplay } from '../utilities/formatters';
import type { QueuedSafetyEvent } from '../types';

interface SyncQueueModalProps {
  visible: boolean;
  onClose: () => void;
}

export const SyncQueueModal: React.FC<SyncQueueModalProps> = ({ visible, onClose }) => {
  const [events, setEvents] = useState<QueuedSafetyEvent[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!visible) return;
    return offlineQueue.subscribe((list, count) => {
      setEvents([...list].reverse().slice(0, 12));
      setPendingCount(count);
    });
  }, [visible]);

  const handleForceSync = async () => {
    setSyncing(true);
    await offlineQueue.attemptSync();
    setSyncing(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Ionicons name="server" size={18} color={colors.primaryLight} />
            <Text style={styles.title}>Offline SQLite Sync Inspector</Text>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{databaseService.isSqliteBacked() ? 'WAL' : 'MEM'}</Text>
              <Text style={styles.metricLbl}>Storage Engine</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={[styles.metricVal, pendingCount > 0 && { color: colors.primaryLight }]}>
                {pendingCount}
              </Text>
              <Text style={styles.metricLbl}>Pending Items</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{databaseService.getTelemetryQueueCount()}</Text>
              <Text style={styles.metricLbl}>GPS Buffered</Text>
            </View>
          </View>

          <ScrollView style={styles.list}>
            {events.length === 0 ? (
              <Text style={styles.emptyText}>All events synced with cloud.</Text>
            ) : (
              events.map((evt) => (
                <View key={evt.id} style={styles.evtRow}>
                  <View style={styles.flex}>
                    <Text style={styles.evtType}>
                      #{evt.sequenceNumber} • {evt.eventType}
                    </Text>
                    <Text style={styles.evtTime}>{formatTimeDisplay(evt.timestamp)}</Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      evt.syncStatus === 'SYNCED'
                        ? styles.badgeSynced
                        : evt.syncStatus === 'FAILED'
                          ? styles.badgeFailed
                          : styles.badgePending,
                    ]}
                  >
                    <Text style={styles.badgeText}>{evt.syncStatus}</Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          <BigButton
            title={syncing ? 'Syncing...' : 'Force Sync Now'}
            icon="sync"
            variant="primary"
            compact
            loading={syncing}
            onPress={handleForceSync}
          />
          <BigButton
            title="Clear Synced History"
            variant="secondary"
            compact
            onPress={() => offlineQueue.clearSynced()}
          />
          <BigButton title="Close" variant="ghost" compact onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31, 41, 55, 0.45)', justifyContent: 'center', padding: spacing.xl },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, maxHeight: '80%' },
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.md },
  title: { fontSize: typography.fontSize.titleSm, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  metricsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  metricBox: { flex: 1, backgroundColor: colors.surfaceElevated, borderRadius: radii.md, padding: spacing.sm + 2, alignItems: 'center', borderWidth: 1, borderColor: colors.borderSubtle },
  metricVal: { fontSize: 18, fontWeight: typography.fontWeight.black, color: colors.successLight, fontVariant: ['tabular-nums'] },
  metricLbl: { fontSize: 10, color: colors.textMuted, marginTop: 2 },
  list: { maxHeight: 210, marginBottom: spacing.md },
  emptyText: { color: colors.textMuted, fontSize: typography.fontSize.bodySm, textAlign: 'center', paddingVertical: 18 },
  evtRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  evtType: { color: colors.textPrimary, fontSize: 12, fontWeight: typography.fontWeight.bold },
  evtTime: { color: colors.textMuted, fontSize: 11, fontFamily: typography.fontFamily.mono },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.xs },
  badgeSynced: { backgroundColor: colors.successBackground },
  badgePending: { backgroundColor: colors.warningBackground },
  badgeFailed: { backgroundColor: colors.dangerBackground },
  badgeText: { color: colors.textPrimary, fontSize: 10, fontWeight: typography.fontWeight.black },
});
