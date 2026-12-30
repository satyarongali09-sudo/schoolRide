/**
 * SchoolRide Parent Single-Use Handover PIN & QR Pass Screen
 * Generates a cryptographic 4-digit PIN + zero-cost Digital Pickup QR Pass (`api.qrserver.com`)
 * for temporary afternoon custody handover.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { parentService } from '../../services/parent.service';
import { buildPickupPassQrUrl } from '../../services/free-apis.service';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography, layout } from '../../theme';
import { formatIndianPhoneNumber } from '../../utilities/formatters';
import type { HandoverPinRecord, ParentChildView } from '../../types';

interface ParentHandoverPinScreenProps {
  studentId?: string;
  onBack: () => void;
}

export const ParentHandoverPinScreen: React.FC<ParentHandoverPinScreenProps> = ({
  studentId,
  onBack,
}) => {
  const { user, isDemoMode } = useAuth();
  const [child, setChild] = useState<ParentChildView | null>(null);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('+91');
  const [generatedPin, setGeneratedPin] = useState<string | null>(null);
  const [records, setRecords] = useState<HandoverPinRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const list = await parentService.getMyChildren(user.id);
    const chosen = (studentId ? list.find((c) => c.studentId === studentId) : list[0]) || list[0] || null;
    setChild(chosen);
    if (chosen) {
      const pins = await parentService.getHandoverPins(chosen.studentId);
      setRecords(pins);
    }
  }, [user, studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const activePassRecord = records.find((r) => r.status === 'PENDING' && r.pin);
  const displayPin = generatedPin || activePassRecord?.pin || null;
  const displayRecipient =
    (generatedPin ? recipientName.trim() : activePassRecord?.recipientName) || 'Authorized Collector';
  const displayDate =
    (generatedPin ? new Date().toISOString().split('T')[0] : activePassRecord?.authorizedDate) ||
    new Date().toISOString().split('T')[0];

  const qrUrl =
    displayPin && child
      ? buildPickupPassQrUrl({
          studentName: child.fullName,
          admissionNumber: child.admissionNumber,
          recipientName: displayRecipient,
          pin: displayPin,
          authorizedDate: displayDate,
        })
      : null;

  const handleGenerate = async () => {
    if (!child) return;
    if (!recipientName.trim()) {
      Alert.alert('Missing Name', 'Enter the name of the trusted adult picking up your child.');
      return;
    }
    const phoneCheck = formatIndianPhoneNumber(recipientPhone);
    if (!phoneCheck.valid) {
      Alert.alert('Invalid Phone', phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSubmitting(true);
    const today = new Date().toISOString().split('T')[0];
    const res = await parentService.generateHandoverPin({
      studentId: child.studentId,
      authorizedDate: today,
      recipientName: recipientName.trim(),
      recipientPhone: phoneCheck.formatted,
    });
    setSubmitting(false);

    if (res.success && res.pin) {
      setGeneratedPin(res.pin);
      await load();
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleSharePass = async () => {
    if (!displayPin || !child) return;
    try {
      await Share.share({
        message: `SchoolRide Pickup Pass (${displayDate})\nChild: ${child.fullName}\nAuthorized Collector: ${displayRecipient}\nSingle-Use 4-Digit PIN: ${displayPin}\nShow this PIN to the Bus Attendant at curbside handover.`,
      });
    } catch {
      // Dismissed
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Pickup Handover PIN & QR"
        subtitle={child ? `Custody Pass for ${child.fullName}` : 'Single-Use Custody PIN'}
        role="PARENT"
        isDemoMode={isDemoMode}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {displayPin && (
          <View style={styles.pinBanner}>
            <View style={styles.passTopRow}>
              <View style={styles.passStudentPill}>
                <Text style={styles.passStudentText}>
                  {child ? `${child.firstName} · ${child.grade}` : 'Student Pass'}
                </Text>
              </View>
              <View style={styles.activePassPill}>
                <Text style={styles.activePassText}>ACTIVE PASS</Text>
              </View>
            </View>
            <Text style={styles.pinBannerLabel}>4-DIGIT HANDOVER PIN</Text>
            <View style={styles.pinDigitBox}>
              <Text style={styles.pinBannerValue}>{displayPin}</Text>
            </View>
            {qrUrl && (
              <View style={styles.qrFrame}>
                <Image
                  source={{ uri: qrUrl }}
                  style={styles.qrImage}
                  accessibilityLabel="Digital pickup pass QR code"
                />
              </View>
            )}
            <Text style={styles.pinBannerSub}>
              Authorized for <Text style={styles.bold}>{displayRecipient}</Text> ({displayDate}). Attendant verifies this PIN or QR before releasing your child.
            </Text>
            <View style={styles.shareWrap}>
              <BigButton
                title="Share Pickup Pass"
                icon="share-social-outline"
                variant="success"
                compact
                onPress={handleSharePass}
              />
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Authorize Today&apos;s Pickup</Text>
          <Text style={styles.label}>Collector Full Name</Text>
          <TextInput
            style={styles.input}
            value={recipientName}
            onChangeText={setRecipientName}
            placeholder="e.g. Kavita Verma (Neighbor)"
            placeholderTextColor={colors.textMuted}
          />

          <Text style={styles.label}>Collector Mobile (+91)</Text>
          <TextInput
            style={styles.input}
            value={recipientPhone}
            onChangeText={setRecipientPhone}
            placeholder="+919876543299"
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
          />

          <BigButton
            title={submitting ? 'Generating PIN...' : 'Generate 4-Digit Handover PIN'}
            icon="key"
            variant="primary"
            loading={submitting}
            onPress={handleGenerate}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Recent Handover Authorizations</Text>
          {records.length === 0 ? (
            <Text style={styles.emptyText}>No temporary handover PINs generated yet.</Text>
          ) : (
            records.map((r) => (
              <View key={r.id} style={styles.recRow}>
                <View style={styles.flex}>
                  <Text style={styles.recName}>{r.recipientName}</Text>
                  <Text style={styles.recMeta}>
                    {r.authorizedDate} • {r.recipientPhone}
                  </Text>
                </View>
                <View style={[styles.statusBadge, r.status === 'VERIFIED' && styles.statusVerified]}>
                  <Text
                    style={[
                      styles.statusText,
                      { color: r.status === 'VERIFIED' ? colors.successLight : colors.primaryLight },
                    ]}
                  >
                    {r.status}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        <BigButton title="Back to Home" icon="arrow-back-outline" variant="secondary" compact onPress={onBack} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge },
  flex: { flex: 1 },
  bold: { fontWeight: typography.fontWeight.heavy },
  pinBanner: {
    backgroundColor: colors.successBackground,
    borderRadius: radii.lg,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(46, 158, 118, 0.35)',
    gap: spacing.sm,
  },
  passTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  passStudentPill: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  passStudentText: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  activePassPill: {
    backgroundColor: colors.success,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  activePassText: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.heavy,
    color: colors.textOnSolid,
  },
  pinBannerLabel: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.heavy, color: colors.successLight, letterSpacing: 1 },
  pinDigitBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(46, 158, 118, 0.3)',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs + 2,
  },
  pinBannerValue: { fontSize: 38, fontWeight: typography.fontWeight.black, color: colors.textPrimary, letterSpacing: 6, fontFamily: typography.fontFamily.mono },
  qrFrame: {
    backgroundColor: colors.surface,
    padding: spacing.sm + 2,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: spacing.sm,
  },
  qrImage: { width: 156, height: 156 },
  pinBannerSub: { fontSize: typography.fontSize.bodySm, color: colors.textPrimary, textAlign: 'center', lineHeight: 19 },
  shareWrap: { width: '100%', marginTop: spacing.xs },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  sectionTitle: { ...typography.variants.cardTitle, color: colors.textPrimary, marginBottom: spacing.md },
  label: { fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.bold, color: colors.textSecondary, marginBottom: spacing.xs },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
    fontSize: typography.fontSize.body,
    marginBottom: spacing.md,
  },
  emptyText: { color: colors.textMuted, fontSize: typography.fontSize.bodySm },
  recRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm + 2, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  recName: { color: colors.textPrimary, fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.bold },
  recMeta: { color: colors.textSecondary, fontSize: typography.fontSize.caption + 1, marginTop: 2 },
  statusBadge: { backgroundColor: colors.warningBackground, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.xs },
  statusVerified: { backgroundColor: colors.successBackground },
  statusText: { fontSize: 10, fontWeight: typography.fontWeight.black },
});
