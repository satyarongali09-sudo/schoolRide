/**
 * SchoolRide Pending Approval Screen
 * Directs authenticated users whose accounts lack verified institutional approvals.
 * Prevents unauthorized access to driver, attendant, or parent features.
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ActivityIndicator } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { BigButton } from '../../components/BigButton';
import { colors, spacing, radii, typography, layout } from '../../theme';
import { displayPhoneNumber } from '../../utilities/formatters';

export const PendingApprovalScreen: React.FC = () => {
  const { membership, user, refreshMembership, logout, isLoading } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshMembership();
    setRefreshing(false);
  };

  const isDenied = membership?.membershipStatus === 'DENIED';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <Text style={styles.brandTitle}>SCHOOLRIDE</Text>
          <Text style={styles.brandSubtitle}>Institutional Verification Gate</Text>
        </View>

        <View style={styles.card}>
          <View style={[styles.badge, isDenied ? styles.badgeDenied : styles.badgePending]}>
            <Text style={[styles.badgeText, isDenied ? styles.badgeTextDenied : styles.badgeTextPending]}>
              {isDenied ? 'ACCESS RESTRICTED' : 'AUTHORIZATION PENDING'}
            </Text>
          </View>

          <Text style={styles.title}>
            {isDenied ? 'Account Deactivated' : 'Institutional Approval Required'}
          </Text>

          <Text style={styles.description}>
            {isDenied
              ? 'Your account has been deactivated or suspended by school administration. Please contact your campus transport manager.'
              : 'Your phone number has been verified, but your account does not currently have an active, approved role for any participating school or fleet.'}
          </Text>

          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>User Name</Text>
              <Text style={styles.infoValue}>{membership?.fullName || 'Registered User'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mobile Number</Text>
              <Text style={styles.infoValue}>
                {displayPhoneNumber(membership?.phoneNumber || user?.phone || '')}
              </Text>
            </View>
            {membership?.organizationName && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Organization</Text>
                <Text style={styles.infoValue}>{membership.organizationName}</Text>
              </View>
            )}
            {membership?.schoolName && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>School Campus</Text>
                <Text style={styles.infoValue}>{membership.schoolName}</Text>
              </View>
            )}
          </View>

          <Text style={styles.guidance}>
            💡 If you are a Driver or Attendant, ensure your campus dispatcher has marked your profile as APPROVED.
            If you are a Parent, ensure the school administration has linked your phone number to your enrolled student.
          </Text>

          <View style={styles.actionContainer}>
            <BigButton
              title={refreshing || isLoading ? 'Checking Approval...' : '🔄 Check Approval Status'}
              onPress={handleRefresh}
              loading={refreshing || isLoading}
            />

            <BigButton
              title="Sign Out"
              variant="secondary"
              onPress={logout}
              disabled={refreshing || isLoading}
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
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  badgePending: {
    backgroundColor: colors.warningBackground,
    borderColor: colors.warning,
    borderWidth: 1,
  },
  badgeDenied: {
    backgroundColor: colors.dangerBackground,
    borderColor: colors.danger,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.heavy,
    letterSpacing: 1,
  },
  badgeTextPending: {
    color: colors.primaryLight,
  },
  badgeTextDenied: {
    color: colors.dangerLight,
  },
  title: {
    ...typography.variants.cardTitle,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  description: {
    fontSize: typography.fontSize.bodySm,
    lineHeight: typography.lineHeight.bodySm + 2,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  infoBox: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: spacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs + 2,
  },
  infoLabel: {
    fontSize: typography.fontSize.caption + 1,
    color: colors.textMuted,
    fontWeight: typography.fontWeight.medium,
  },
  infoValue: {
    fontSize: typography.fontSize.bodySm,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  guidance: {
    fontSize: typography.fontSize.caption,
    lineHeight: typography.lineHeight.caption + 4,
    color: colors.textMuted,
    marginBottom: spacing.xl,
  },
  actionContainer: {
    gap: spacing.sm,
  },
});
