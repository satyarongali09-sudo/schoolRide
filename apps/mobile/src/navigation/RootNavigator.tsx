/**
 * SchoolRide Root Navigator
 * Authoritatively directs users to the appropriate navigation stack based on
 * verified session and institutional role membership.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Text } from '../components/ChalkText';
import { useAuthStore } from '../stores/useAuthStore';
import * as Notifications from 'expo-notifications';
import { AuthNavigator } from './AuthNavigator';
import { DriverNavigator } from './DriverNavigator';
import { AttendantNavigator } from './AttendantNavigator';
import { ParentNavigator } from './ParentNavigator';
import { PendingApprovalScreen } from '../screens/auth/PendingApprovalScreen';
import { RoleSelectScreen } from '../screens/auth/RoleSelectScreen';
import { PermissionsOnboardingModal } from '../components/PermissionsOnboardingModal';
import { notificationService } from '../services/notification.service';
import { colors, spacing, typography } from '../theme';

export const RootNavigator: React.FC = () => {
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const user = useAuthStore((state) => state.user);
  const session = useAuthStore((state) => state.session);
  const membership = useAuthStore((state) => state.membership);
  const membershipStatus = useAuthStore((state) => state.membershipStatus);
  const activeRole = useAuthStore((state) => state.activeRole);
  const approvedRoles = useAuthStore((state) => state.approvedRoles);
  const isDemoMode = useAuthStore((state) => state.isDemoMode);
  const initializeAuth = useAuthStore((state) => state.initializeAuth);

  const [isSwitchingRole, setIsSwitchingRole] = useState(false);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  const profileId = user?.id || membership?.profileId || '';

  useEffect(() => {
    if (!profileId || isDemoMode || membershipStatus !== 'APPROVED') return;
    return notificationService.subscribeToRealtimeNotifications(profileId);
  }, [profileId, isDemoMode, membershipStatus]);

  useEffect(() => {
    let sub: { remove: () => void } | undefined;
    try {
      sub = Notifications.addNotificationResponseReceivedListener(() => {
        // Notification tap received; role navigator remains active and refreshed via realtime listener.
      });
    } catch {
      // Safe no-op in headless/test environments
    }
    return () => {
      sub?.remove();
    };
  }, []);

  // 1. Initializing Native Security State
  if (!isInitialized) {
    return (
      <View style={styles.splashContainer}>
        <View style={styles.splashCrest}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.splashLogo}
            resizeMode="contain"
            accessibilityLabel="SchoolRide Bus Crest"
          />
        </View>
        <Text style={styles.splashBrand}>SCHOOLRIDE</Text>
        <Text style={styles.splashSubtitle}>Transportation Management & Intelligence</Text>
        <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} />
        <Text style={styles.splashStatus}>Verifying secure environment...</Text>
      </View>
    );
  }

  const isAuthenticated = !!user || !!session;

  // 2. Unauthenticated -> Auth Stack
  if (!isAuthenticated) {
    return <AuthNavigator />;
  }

  // 3. Authenticated but lacks active institutional approval -> Gate Screen
  if (
    membershipStatus === 'PENDING' ||
    membershipStatus === 'DENIED' ||
    membershipStatus === 'UNLINKED' ||
    approvedRoles.length === 0
  ) {
    return <PendingApprovalScreen />;
  }

  // 4. Multi-role user requested persona switch or no active role chosen
  if (isSwitchingRole || !activeRole) {
    return (
      <RoleSelectScreen
        onRoleSelected={() => setIsSwitchingRole(false)}
      />
    );
  }

  // 5. Role-Specific Isolated Experiences
  if (activeRole === 'DRIVER') {
    return (
      <>
        <DriverNavigator onRoleSwitch={() => setIsSwitchingRole(true)} />
        <PermissionsOnboardingModal profileId={profileId} role="DRIVER" isDemoMode={isDemoMode} />
      </>
    );
  }

  if (activeRole === 'ATTENDANT') {
    return (
      <>
        <AttendantNavigator onRoleSwitch={() => setIsSwitchingRole(true)} />
        <PermissionsOnboardingModal profileId={profileId} role="ATTENDANT" isDemoMode={isDemoMode} />
      </>
    );
  }

  if (activeRole === 'PARENT') {
    return (
      <>
        <ParentNavigator onRoleSwitch={() => setIsSwitchingRole(true)} />
        <PermissionsOnboardingModal profileId={profileId} role="PARENT" isDemoMode={isDemoMode} />
      </>
    );
  }

  // Fallback to role selection
  return (
    <RoleSelectScreen
      onRoleSelected={() => setIsSwitchingRole(false)}
    />
  );
};

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  splashCrest: {
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
    overflow: 'hidden',
    shadowColor: colors.textPrimary,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  splashLogo: {
    width: 88,
    height: 88,
  },
  splashBrand: {
    ...typography.variants.brandHeader,
    color: colors.textPrimary,
    fontSize: 32,
    letterSpacing: 3,
  },
  splashSubtitle: {
    fontSize: typography.fontSize.bodySm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    fontWeight: typography.fontWeight.medium,
  },
  spinner: {
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  splashStatus: {
    fontSize: typography.fontSize.caption + 1,
    color: colors.textMuted,
  },
});
