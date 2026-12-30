/**
 * SchoolRide Pending Approval Gate
 * Holds authenticated users who lack active institutional approvals, while allowing
 * Parents to claim their child immediately using their School Registration Token (SRT).
 */

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Text, TextInput } from '../../components/ChalkText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { parentService } from '../../services/parent.service';
import { supabase } from '../../services/supabase';
import { BigButton } from '../../components/BigButton';
import { colors, spacing, radii, typography, layout } from '../../theme';
import { displayPhoneNumber } from '../../utilities/formatters';

export const PendingApprovalScreen: React.FC = () => {
  const { membership, user, refreshMembership, logout, isLoading } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const [showClaim, setShowClaim] = useState(true);
  const [parentName, setParentName] = useState(
    membership?.fullName && membership.fullName !== 'SchoolRide User' ? membership.fullName : ''
  );
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [srtToken, setSrtToken] = useState('');
  const [claiming, setClaiming] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshMembership();
    setRefreshing(false);
  };

  const handleClaimStudent = async () => {
    if (!admissionNumber.trim() || !srtToken.trim()) {
      Alert.alert('Missing Details', 'Enter both the Student Admission Number and School Registration Token.');
      return;
    }
    setClaiming(true);
    if (parentName.trim().length >= 2) {
      await Promise.resolve(
        supabase.rpc('update_my_profile', { p_full_name: parentName.trim() })
      ).catch(() => {});
    }
    const res = await parentService.claimStudentWithSrt(admissionNumber, srtToken);
    setClaiming(false);

    if (res.success) {
      Alert.alert('Child Linked', res.message);
      await refreshMembership();
    } else {
      Alert.alert('Verification Failed', res.message);
    }
  };

  const isDenied = membership?.membershipStatus === 'DENIED';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.inner}>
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
              ? 'Your account has been deactivated by school administration. Contact your campus transport manager.'
              : 'Your account is verified, but no active Driver, Attendant, or Parent assignment is linked yet.'}
          </Text>

          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>User Name</Text>
              <Text style={styles.infoValue}>{membership?.fullName || 'Registered User'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mobile</Text>
              <Text style={styles.infoValue}>
                {displayPhoneNumber(membership?.phoneNumber || user?.phone || '')}
              </Text>
            </View>
            {membership?.schoolName && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>School</Text>
                <Text style={styles.infoValue}>{membership.schoolName}</Text>
              </View>
            )}
          </View>

          {!isDenied && (
            <View style={styles.claimSection}>
              <BigButton
                title={showClaim ? 'Hide Child Link Form' : 'Parent? Link Child with School Token'}
                icon="key-outline"
                variant="ghost"
                compact
                onPress={() => setShowClaim((v) => !v)}
              />

              {showClaim && (
                <View style={styles.claimBox}>
                  <Text style={styles.claimLabel}>Parent Full Name (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    value={parentName}
                    onChangeText={setParentName}
                    placeholder="e.g. Sunita Sharma"
                    placeholderTextColor={colors.textMuted}
                  />
                  <Text style={styles.claimLabel}>Student Admission Number</Text>
                  <TextInput
                    style={styles.input}
                    value={admissionNumber}
                    onChangeText={setAdmissionNumber}
                    placeholder="e.g. DPS-2024-0103"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                  />
                  <Text style={styles.claimLabel}>School Registration Token (SRT)</Text>
                  <TextInput
                    style={styles.input}
                    value={srtToken}
                    onChangeText={setSrtToken}
                    placeholder="e.g. SRT-103-VIHAAN"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                  />
                  <BigButton
                    title={claiming ? 'Linking Student...' : 'Verify Token & Link Child'}
                    icon="checkmark-circle-outline"
                    variant="success"
                    loading={claiming}
                    onPress={handleClaimStudent}
                  />
                </View>
              )}
            </View>
          )}

          <View style={styles.actionContainer}>
            <BigButton
              title={refreshing || isLoading ? 'Checking Approval...' : 'Check Approval Status'}
              icon="refresh"
              onPress={handleRefresh}
              loading={refreshing || isLoading}
            />

            <BigButton
              title="Sign Out"
              icon="log-out-outline"
              variant="secondary"
              compact
              onPress={logout}
              disabled={refreshing || isLoading}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  inner: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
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
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  badgePending: { backgroundColor: colors.warningBackground, borderColor: colors.warning, borderWidth: 1 },
  badgeDenied: { backgroundColor: colors.dangerBackground, borderColor: colors.danger, borderWidth: 1 },
  badgeText: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.heavy, letterSpacing: 1 },
  badgeTextPending: { color: colors.primaryLight },
  badgeTextDenied: { color: colors.dangerLight },
  title: { ...typography.variants.cardTitle, color: colors.textPrimary, marginBottom: spacing.sm },
  description: { fontSize: typography.fontSize.bodySm, lineHeight: 20, color: colors.textSecondary, marginBottom: spacing.lg },
  infoBox: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: spacing.lg,
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  infoLabel: { fontSize: typography.fontSize.caption + 1, color: colors.textMuted, fontWeight: typography.fontWeight.medium },
  infoValue: { fontSize: typography.fontSize.bodySm, color: colors.textPrimary, fontWeight: typography.fontWeight.bold },
  claimSection: { marginBottom: spacing.md },
  claimBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  claimLabel: { fontSize: typography.fontSize.caption + 1, color: colors.textSecondary, fontWeight: typography.fontWeight.bold, marginBottom: 4 },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    height: 46,
    fontFamily: typography.fontFamily.mono,
    marginBottom: spacing.sm,
  },
  actionContainer: { gap: spacing.xs },
});
