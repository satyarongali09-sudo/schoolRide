/**
 * SchoolRide Parent Home Screen (Phase 1 Native Foundation)
 * Role-isolated portal for parents and guardians.
 * Displays linked students, commute status preview, and secure role switcher.
 */

import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { colors, spacing, radii, typography, layout } from '../../theme';

interface ParentHomeScreenProps {
  onLogout?: () => void;
  onRoleSwitch?: () => void;
}

export const ParentHomeScreen: React.FC<ParentHomeScreenProps> = ({
  onLogout,
  onRoleSwitch,
}) => {
  const { membership, hasMultipleRoles, logout } = useAuth();

  const handleLogout = () => {
    logout();
    onLogout?.();
  };

  const studentCount = membership?.guardian?.linkedStudentsCount || 1;

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Parent Portal"
        subtitle={membership?.schoolName || 'School Transportation'}
        status="ONLINE"
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Profile Card */}
        <View style={styles.card}>
          <View style={styles.profileHeader}>
            <View>
              <Text style={styles.welcomeText}>Welcome,</Text>
              <Text style={styles.parentName}>{membership?.fullName || 'Parent / Guardian'}</Text>
            </View>
            <View style={styles.parentBadge}>
              <Text style={styles.parentBadgeText}>PARENT</Text>
            </View>
          </View>

          <Text style={styles.linkedInfo}>
            {studentCount} student{studentCount > 1 ? 's' : ''} enrolled in daily school transit.
          </Text>

          {hasMultipleRoles && onRoleSwitch && (
            <View style={styles.roleSwitchSection}>
              <BigButton
                title="🔄 Switch to Staff Workspace"
                variant="secondary"
                onPress={onRoleSwitch}
              />
            </View>
          )}
        </View>

        {/* Live Commute Preview Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardSectionTitle}>Active Commute Tracking</Text>
            <View style={styles.liveIndicator}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>STANDBY</Text>
            </View>
          </View>

          <View style={styles.mapPreviewPlaceholder}>
            <Text style={styles.mapPlaceholderIcon}>🗺️</Text>
            <Text style={styles.mapPlaceholderTitle}>Live Bus Tracking</Text>
            <Text style={styles.mapPlaceholderDesc}>
              Real-time vehicle telemetry and ETA notifications will activate when the driver starts the morning or afternoon route.
            </Text>
          </View>
        </View>

        {/* Student Transit Cards */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Registered Student Passengers</Text>

          <View style={styles.studentCard}>
            <View style={styles.studentAvatar}>
              <Text style={styles.studentAvatarText}>👦</Text>
            </View>
            <View style={styles.studentDetails}>
              <Text style={styles.studentName}>Aarav Kumar</Text>
              <Text style={styles.studentMeta}>Grade 4-B • Adm #SR-2024-042</Text>
              <View style={styles.studentStatusRow}>
                <Text style={styles.statusLabel}>Morning Route:</Text>
                <Text style={styles.statusValue}>Route 101 — Stop #4</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Quick Safety Actions */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Safety & Attendance</Text>
          <View style={styles.actionGrid}>
            <TouchableOpacity style={styles.actionItem} activeOpacity={0.8}>
              <Text style={styles.actionIcon}>📅</Text>
              <Text style={styles.actionTitle}>Report Absence</Text>
              <Text style={styles.actionDesc}>Notify attendant in advance</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem} activeOpacity={0.8}>
              <Text style={styles.actionIcon}>🔑</Text>
              <Text style={styles.actionTitle}>Pickup Passcode</Text>
              <Text style={styles.actionDesc}>Single-day handover PIN</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sign Out Button */}
        <View style={styles.footer}>
          <BigButton
            title="Sign Out"
            variant="secondary"
            onPress={handleLogout}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.huge,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  welcomeText: {
    fontSize: typography.fontSize.caption + 1,
    color: colors.textMuted,
    fontWeight: typography.fontWeight.medium,
  },
  parentName: {
    fontSize: typography.fontSize.title,
    fontWeight: typography.fontWeight.heavy,
    color: colors.textPrimary,
  },
  parentBadge: {
    backgroundColor: colors.successBackground,
    borderColor: colors.success,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.xs,
  },
  parentBadgeText: {
    color: colors.successLight,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.heavy,
  },
  linkedInfo: {
    fontSize: typography.fontSize.bodySm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  roleSwitchSection: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardSectionTitle: {
    ...typography.variants.cardTitle,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.full,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textMuted,
  },
  liveText: {
    fontSize: typography.fontSize.caption - 1,
    fontWeight: typography.fontWeight.bold,
    color: colors.textMuted,
  },
  mapPreviewPlaceholder: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.xxl,
    alignItems: 'center',
  },
  mapPlaceholderIcon: {
    fontSize: 36,
    marginBottom: spacing.sm,
  },
  mapPlaceholderTitle: {
    fontSize: typography.fontSize.bodyLg,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  mapPlaceholderDesc: {
    fontSize: typography.fontSize.caption + 1,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: typography.lineHeight.caption + 3,
  },
  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  studentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  studentAvatarText: {
    fontSize: 22,
  },
  studentDetails: {
    flex: 1,
  },
  studentName: {
    fontSize: typography.fontSize.body,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  studentMeta: {
    fontSize: typography.fontSize.caption,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  studentStatusRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  statusLabel: {
    fontSize: typography.fontSize.caption,
    color: colors.textSecondary,
  },
  statusValue: {
    fontSize: typography.fontSize.caption,
    color: colors.primaryLight,
    fontWeight: typography.fontWeight.semibold,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionItem: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  actionIcon: {
    fontSize: 24,
    marginBottom: spacing.xs,
  },
  actionTitle: {
    fontSize: typography.fontSize.bodySm,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  actionDesc: {
    fontSize: typography.fontSize.caption - 1,
    color: colors.textMuted,
  },
  footer: {
    marginTop: spacing.md,
  },
});
