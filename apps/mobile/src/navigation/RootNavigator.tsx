/**
 * SchoolRide Root Navigator
 * Authoritatively directs users to the appropriate navigation stack based on
 * verified session and institutional role membership.
 */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useAuthStore } from '../stores/useAuthStore';
import { AuthNavigator } from './AuthNavigator';
import { DriverNavigator } from './DriverNavigator';
import { AttendantNavigator } from './AttendantNavigator';
import { ParentNavigator } from './ParentNavigator';
import { PendingApprovalScreen } from '../screens/auth/PendingApprovalScreen';
import { RoleSelectScreen } from '../screens/auth/RoleSelectScreen';
import { colors, spacing, typography } from '../theme';

export const RootNavigator: React.FC = () => {
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const user = useAuthStore((state) => state.user);
  const session = useAuthStore((state) => state.session);
  const membershipStatus = useAuthStore((state) => state.membershipStatus);
  const activeRole = useAuthStore((state) => state.activeRole);
  const approvedRoles = useAuthStore((state) => state.approvedRoles);
  const initializeAuth = useAuthStore((state) => state.initializeAuth);

  const [isSwitchingRole, setIsSwitchingRole] = useState(false);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  // 1. Initializing Native Security State
  if (!isInitialized) {
    return (
      <View style={styles.splashContainer}>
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
      <DriverNavigator
        onRoleSwitch={() => setIsSwitchingRole(true)}
      />
    );
  }

  if (activeRole === 'ATTENDANT') {
    return (
      <AttendantNavigator
        onRoleSwitch={() => setIsSwitchingRole(true)}
      />
    );
  }

  if (activeRole === 'PARENT') {
    return (
      <ParentNavigator
        onRoleSwitch={() => setIsSwitchingRole(true)}
      />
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
  splashBrand: {
    ...typography.variants.brandHeader,
    color: colors.primary,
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
