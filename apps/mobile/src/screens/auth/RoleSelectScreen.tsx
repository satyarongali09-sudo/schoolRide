/**
 * SchoolRide Role Select Screen
 * Presented to verified multi-role users (e.g. Driver who is also a Parent).
 * Users can ONLY choose from their authoritatively approved roles.
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { BigButton } from '../../components/BigButton';
import { colors, spacing, radii, typography, layout } from '../../theme';
import type { MobileRole } from '../../types';

interface RoleSelectScreenProps {
  onRoleSelected?: (role: MobileRole) => void;
}

const ROLE_METADATA: Record<
  MobileRole,
  { title: string; subtitle: string; icon: string; accentColor: string }
> = {
  DRIVER: {
    title: 'Driver Cabin',
    subtitle: 'Pre-trip inspections, route navigation & student transit controls',
    icon: '🚌',
    accentColor: colors.primary,
  },
  ATTENDANT: {
    title: 'Attendant Terminal',
    subtitle: 'Student passenger rosters, boarding confirmation & safety incidents',
    icon: '📋',
    accentColor: colors.info,
  },
  PARENT: {
    title: 'Parent & Guardian Portal',
    subtitle: 'Real-time student transit tracking, arrival ETA & absence requests',
    icon: '👨‍👩‍👦',
    accentColor: colors.success,
  },
};

export const RoleSelectScreen: React.FC<RoleSelectScreenProps> = ({ onRoleSelected }) => {
  const { approvedRoles, activeRole, switchRole, logout } = useAuth();
  const [switching, setSwitching] = useState(false);

  const handleSelectRole = async (role: MobileRole) => {
    setSwitching(true);
    const success = await switchRole(role);
    setSwitching(false);
    if (success) {
      onRoleSelected?.(role);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <Text style={styles.brandTitle}>SCHOOLRIDE</Text>
          <Text style={styles.brandSubtitle}>Select Operating Persona</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Authorized Roles</Text>
          <Text style={styles.cardDesc}>
            Your verified account has access to multiple roles. Select the workspace you wish to enter for this session.
          </Text>

          <View style={styles.roleList}>
            {approvedRoles.map((role) => {
              const meta = ROLE_METADATA[role];
              const isCurrent = activeRole === role;

              return (
                <TouchableOpacity
                  key={role}
                  style={[
                    styles.roleCard,
                    isCurrent && { borderColor: meta.accentColor, borderWidth: 2 },
                  ]}
                  onPress={() => handleSelectRole(role)}
                  disabled={switching}
                  activeOpacity={0.8}
                >
                  <View style={styles.roleIconContainer}>
                    <Text style={styles.roleIcon}>{meta.icon}</Text>
                  </View>
                  <View style={styles.roleContent}>
                    <View style={styles.roleHeader}>
                      <Text style={styles.roleTitle}>{meta.title}</Text>
                      {isCurrent && (
                        <View style={[styles.activeTag, { backgroundColor: meta.accentColor }]}>
                          <Text style={styles.activeTagText}>CURRENT</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.roleSubtitle}>{meta.subtitle}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.footer}>
            <BigButton
              title="Sign Out"
              variant="secondary"
              onPress={logout}
              disabled={switching}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  brandTitle: {
    ...typography.variants.brandHeader,
    color: colors.primary,
  },
  brandSubtitle: {
    fontSize: typography.fontSize.bodySm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    ...typography.variants.cardTitle,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  cardDesc: {
    fontSize: typography.fontSize.caption + 1,
    lineHeight: typography.lineHeight.caption + 4,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  roleList: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  roleIconContainer: {
    width: 48,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  roleIcon: {
    fontSize: 24,
  },
  roleContent: {
    flex: 1,
  },
  roleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xxs,
  },
  roleTitle: {
    fontSize: typography.fontSize.bodyLg,
    fontWeight: typography.fontWeight.heavy,
    color: colors.textPrimary,
  },
  activeTag: {
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radii.xs,
  },
  activeTagText: {
    fontSize: typography.fontSize.caption - 1,
    fontWeight: typography.fontWeight.black,
    color: colors.textInverse,
  },
  roleSubtitle: {
    fontSize: typography.fontSize.caption + 1,
    color: colors.textSecondary,
    lineHeight: typography.lineHeight.caption + 3,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
