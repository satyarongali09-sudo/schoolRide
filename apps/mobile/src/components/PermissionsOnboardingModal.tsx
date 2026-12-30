/**
 * SchoolRide Android Permissions Onboarding Sheet
 * Requests Android Notifications (all roles) and Precise + Background GPS (Driver role),
 * explaining each permission clearly in the Stitch Sunlit Pastel aesthetic.
 */

import React, { useEffect, useState } from 'react';
import { Modal, View, StyleSheet, AppState } from 'react-native';
import { Text } from './ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { BigButton } from './BigButton';
import {
  evaluatePermissionsReadiness,
  permissionsService,
  type PermissionSnapshot,
} from '../services/permissions.service';
import { notificationService } from '../services/notification.service';
import { SecureStorageAdapter } from '../utilities/storage';
import { colors, radii, spacing, typography } from '../theme';
import type { MobileRole } from '../types';

interface PermissionsOnboardingModalProps {
  profileId: string;
  role: MobileRole;
  isDemoMode?: boolean;
}

const PROMPT_KEY_PREFIX = 'schoolride_perms_prompted_v1_';

export const PermissionsOnboardingModal: React.FC<PermissionsOnboardingModalProps> = ({
  profileId,
  role,
  isDemoMode = false,
}) => {
  const [visible, setVisible] = useState(false);
  const [snapshot, setSnapshot] = useState<PermissionSnapshot | null>(null);
  const [requesting, setRequesting] = useState(false);

  const storageKey = `${PROMPT_KEY_PREFIX}${role}`;

  useEffect(() => {
    let active = true;
    const refreshSnapshot = async () => {
      const snap = await permissionsService.getSnapshot();
      if (!active) return;
      setSnapshot(snap);

      const readiness = evaluatePermissionsReadiness(snap, role);
      if (readiness.allRequiredGranted) {
        setVisible(false);
        return;
      }

      const dismissed = await SecureStorageAdapter.getItem(storageKey);
      if (active && dismissed !== '1') {
        setVisible(true);
      }
    };
    refreshSnapshot();
    const timer = setTimeout(refreshSnapshot, 900);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshSnapshot();
    });
    return () => {
      active = false;
      clearTimeout(timer);
      appStateSub.remove();
    };
  }, [role, storageKey]);

  const handleGrant = async () => {
    setRequesting(true);
    const updated = await permissionsService.requestAllForRole(role);
    setSnapshot(updated);
    if (!isDemoMode && updated.notificationsGranted && profileId) {
      await notificationService.registerDeviceToken(profileId, false);
    }
    await SecureStorageAdapter.setItem(storageKey, '1');
    setRequesting(false);

    const readiness = evaluatePermissionsReadiness(updated, role);
    if (readiness.allRequiredGranted) {
      setVisible(false);
    }
  };

  const handleSkip = async () => {
    await SecureStorageAdapter.setItem(storageKey, '1');
    setVisible(false);
  };

  if (!visible || !snapshot) return null;

  const isDriver = role === 'DRIVER';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleSkip}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.badge}>
            <Ionicons name="shield-checkmark" size={14} color={colors.successLight} />
            <Text style={styles.badgeText}>SAFETY PERMISSIONS SETUP</Text>
          </View>

          <Text style={styles.title}>Enable Live Alerts &amp; Safety</Text>
          <Text style={styles.subtitle}>
            SchoolRide uses native Android alerts so you never miss boarding confirmations, bus stop arrivals, or login OTP codes.
          </Text>

          <View style={styles.permCard}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="notifications" size={20} color={colors.primaryContainerInk} />
            </View>
            <View style={styles.permInfo}>
              <Text style={styles.permTitle}>Android Push &amp; Sound Alerts</Text>
              <Text style={styles.permDesc}>
                Child boarding, drop-off custody PINs, stop ETAs &amp; emergency SOS.
              </Text>
            </View>
            <View
              style={[
                styles.statePill,
                snapshot.notificationsGranted ? styles.stateGranted : styles.statePending,
              ]}
            >
              <Text
                style={[
                  styles.stateText,
                  snapshot.notificationsGranted ? styles.stateTextGranted : styles.stateTextPending,
                ]}
              >
                {snapshot.notificationsGranted ? 'ON' : 'NEEDED'}
              </Text>
            </View>
          </View>

          {isDriver && (
            <View style={styles.permCard}>
              <View style={[styles.iconCircle, { backgroundColor: colors.infoBackground }]}>
                <Ionicons name="navigate" size={20} color={colors.infoLight} />
              </View>
              <View style={styles.permInfo}>
                <Text style={styles.permTitle}>Precise &amp; Background GPS</Text>
                <Text style={styles.permDesc}>
                  Streams live bus coordinates during active trips even when screen locks.
                </Text>
              </View>
              <View
                style={[
                  styles.statePill,
                  snapshot.locationForegroundGranted && snapshot.locationBackgroundGranted
                    ? styles.stateGranted
                    : styles.statePending,
                ]}
              >
                <Text
                  style={[
                    styles.stateText,
                    snapshot.locationForegroundGranted && snapshot.locationBackgroundGranted
                      ? styles.stateTextGranted
                      : styles.stateTextPending,
                  ]}
                >
                  {snapshot.locationForegroundGranted ? 'READY' : 'NEEDED'}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.actions}>
            <BigButton
              title={requesting ? 'Requesting Permissions...' : 'Allow Safety Permissions'}
              icon="checkmark-circle"
              variant="primary"
              loading={requesting}
              onPress={handleGrant}
            />
            {(!snapshot.notificationsCanAskAgain || (isDriver && !snapshot.locationForegroundCanAskAgain)) && (
              <BigButton
                title="Open Android App Settings"
                icon="settings-outline"
                variant="secondary"
                compact
                onPress={() => permissionsService.openAppSettings()}
              />
            )}
            <BigButton title="Maybe Later" variant="ghost" compact onPress={handleSkip} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(31, 41, 55, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.successBackground,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.full,
    marginBottom: spacing.sm,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: typography.fontWeight.black,
    color: colors.successLight,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: typography.fontSize.title,
    fontWeight: typography.fontWeight.heavy,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: typography.fontSize.bodySm,
    color: colors.textSecondary,
    lineHeight: 19,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  permCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  permInfo: { flex: 1 },
  permTitle: {
    fontSize: typography.fontSize.bodySm,
    fontWeight: typography.fontWeight.heavy,
    color: colors.textPrimary,
  },
  permDesc: {
    fontSize: typography.fontSize.caption,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  statePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  stateGranted: { backgroundColor: colors.successBackground },
  statePending: { backgroundColor: colors.warningBackground },
  stateText: { fontSize: 10, fontWeight: typography.fontWeight.black },
  stateTextGranted: { color: colors.successLight },
  stateTextPending: { color: colors.primaryContainerInk },
  actions: { marginTop: spacing.md, gap: spacing.xs },
});
