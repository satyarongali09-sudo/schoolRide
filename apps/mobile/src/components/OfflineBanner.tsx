/**
 * Persistent Offline & Sync Queue Banner
 * Displays network offline state or pending SQLite sync events with a manual Sync Now tap.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Text } from './ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { offlineQueue } from '../services/offline-queue.service';
import { colors, radii, spacing, typography } from '../theme';

export const OfflineBanner: React.FC = () => {
  const { isConnected } = useNetworkStatus();
  const [pendingCount, setPendingCount] = useState(offlineQueue.getPendingCount());
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    return offlineQueue.subscribe((_, count) => setPendingCount(count));
  }, []);

  if (isConnected && pendingCount === 0) {
    return null;
  }

  const handleSyncNow = async () => {
    setSyncing(true);
    await offlineQueue.attemptSync();
    setSyncing(false);
  };

  return (
    <View style={[styles.banner, !isConnected ? styles.bannerOffline : styles.bannerPending]}>
      <Ionicons
        name={!isConnected ? 'cloud-offline' : 'sync'}
        size={16}
        color={colors.primaryLight}
      />
      <Text style={styles.text} numberOfLines={2}>
        {!isConnected
          ? `Operating Offline${pendingCount > 0 ? ` — ${pendingCount} event(s) saved in SQLite` : ' — cached mode active'}`
          : `${pendingCount} buffered event(s) waiting to sync`}
      </Text>
      {isConnected && pendingCount > 0 && (
        <TouchableOpacity
          onPress={handleSyncNow}
          disabled={syncing}
          style={styles.syncBtn}
        >
          <Text style={styles.syncBtnText}>{syncing ? 'Syncing...' : 'Sync'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  bannerOffline: {
    backgroundColor: colors.warningBackground,
    borderBottomColor: colors.warning,
  },
  bannerPending: {
    backgroundColor: colors.infoBackground,
    borderBottomColor: colors.info,
  },
  text: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: typography.fontSize.caption + 1,
    fontWeight: typography.fontWeight.semibold,
  },
  syncBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
  },
  syncBtnText: {
    color: colors.textInverse,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.heavy,
  },
});
