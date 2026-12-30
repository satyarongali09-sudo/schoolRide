/**
 * SchoolRide Role Select Screen
 * Presented to verified multi-role users (e.g. Driver who is also a Parent).
 */

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Text } from '../../components/ChalkText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { BigButton } from '../../components/BigButton';
import { colors, spacing, radii, typography, layout } from '../../theme';
import type { MobileRole } from '../../types';

interface RoleSelectScreenProps {
  onRoleSelected?: (role: MobileRole) => void;
}

const ROLE_METADATA: Record<
  MobileRole,
  { title: string; subtitle: string; icon: React.ComponentProps<typeof Ionicons>['name']; accentColor: string; softBg: string; fgOnAccent: string }
> = {
  DRIVER: {
    title: 'Driver Cabin',
    subtitle: 'Pre-trip safety audit, live route GPS & stop arrival broadcast',
    icon: 'bus',
    accentColor: colors.primaryLight,
    softBg: colors.primarySoft,
    fgOnAccent: colors.textInverse,
  },
  ATTENDANT: {
    title: 'Attendant Terminal',
    subtitle: 'Curbside boarding checklist, 90s no-show & handover PIN verification',
    icon: 'clipboard',
    accentColor: colors.infoLight,
    softBg: colors.infoBackground,
    fgOnAccent: colors.textOnSolid,
  },
  PARENT: {
    title: 'Parent Portal',
    subtitle: 'Live bus map, stop alerts, absence reporting & custody PINs',
    icon: 'shield-checkmark',
    accentColor: colors.successLight,
    softBg: colors.successBackground,
    fgOnAccent: colors.textOnSolid,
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
          <Text style={styles.brandSubtitle}>Select Workspace</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Verified Roles</Text>
          <Text style={styles.cardDesc}>
            Choose the workspace you want to open for this session.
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
                  <View style={[styles.roleIconContainer, { borderColor: meta.accentColor, backgroundColor: meta.softBg }]}>
                    <Ionicons name={meta.icon} size={24} color={meta.accentColor} />
                  </View>
                  <View style={styles.roleContent}>
                    <View style={styles.roleHeader}>
                      <Text style={styles.roleTitle}>{meta.title}</Text>
                      {isCurrent && (
                        <View style={[styles.activeTag, { backgroundColor: role === 'DRIVER' ? colors.primary : meta.accentColor }]}>
                          <Text style={[styles.activeTagText, { color: meta.fgOnAccent }]}>ACTIVE</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.roleSubtitle}>{meta.subtitle}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              );
            })}
          </View>

          <BigButton
            title="Sign Out"
            icon="log-out-outline"
            variant="secondary"
            compact
            onPress={logout}
            disabled={switching}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  inner: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  brandTitle: { ...typography.variants.brandHeader, color: colors.primaryLight },
  brandSubtitle: { fontSize: typography.fontSize.bodySm, color: colors.textSecondary, marginTop: spacing.xs },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { ...typography.variants.cardTitle, color: colors.textPrimary, marginBottom: spacing.xs },
  cardDesc: { fontSize: typography.fontSize.bodySm, color: colors.textSecondary, marginBottom: spacing.lg },
  roleList: { gap: spacing.md, marginBottom: spacing.lg },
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
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  roleContent: { flex: 1, marginRight: spacing.sm },
  roleHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 2 },
  roleTitle: { fontSize: typography.fontSize.bodyLg, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  activeTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: radii.xs },
  activeTagText: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.textInverse },
  roleSubtitle: { fontSize: typography.fontSize.caption + 1, color: colors.textSecondary, lineHeight: 17 },
});
