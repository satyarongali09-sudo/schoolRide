import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Modal,
} from 'react-native';
import { Text, TextInput } from '../../components/ChalkText';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { studentBoardingService } from '../../services/student-boarding.service';
import { BigButton } from '../../components/BigButton';
import { colors, radii, typography } from '../../theme';
import { maskPhoneNumber } from '../../utilities/formatters';
import type { StudentManifestItem } from '../../types';

interface TemporaryHandoverModalProps {
  visible: boolean;
  student: StudentManifestItem | null;
  onClose: () => void;
  onSuccess: (recipientName: string) => void;
}

export const TemporaryHandoverModal: React.FC<TemporaryHandoverModalProps> = ({
  visible,
  student,
  onClose,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  if (!student) return null;

  const handleVerify = async () => {
    setErrorMsg(null);
    setVerifying(true);
    const result = await studentBoardingService.verifyHandoverPinAsync(student.id, pin.trim());
    setVerifying(false);

    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onSuccess(result.recipientName || 'Authorized Recipient');
      setPin('');
      onClose();
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMsg(result.message);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.badgeRow}>
            <Ionicons name="key" size={14} color={colors.primaryLight} />
            <Text style={styles.badge}>SINGLE-USE CUSTODY HANDOVER</Text>
          </View>
          <Text style={styles.title}>Temporary Pickup Verification</Text>
          <Text style={styles.studentName}>
            {student.name} ({student.admissionNumber})
          </Text>

          {student.temporaryHandover ? (
            <View style={styles.authInfoBox}>
              <Text style={styles.authInfoLabel}>AUTHORIZED RECIPIENT</Text>
              <Text style={styles.authInfoVal}>{student.temporaryHandover.authorizedName}</Text>
              <Text style={styles.authInfoSub}>
                Phone: {maskPhoneNumber(student.temporaryHandover.authorizedPhone)}
              </Text>
            </View>
          ) : (
            <View style={styles.noAuthBox}>
              <Text style={styles.noAuthText}>
                No temporary pickup authorization recorded for this student today.
              </Text>
            </View>
          )}

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <Text style={styles.pinLabel}>Enter 4-Digit Handover PIN from Collector</Text>
          <TextInput
            style={styles.pinInput}
            value={pin}
            onChangeText={setPin}
            placeholder="••••"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={4}
          />

          <BigButton
            title={verifying ? 'Verifying...' : 'Verify PIN & Release Child'}
            icon="shield-checkmark"
            variant="success"
            loading={verifying}
            onPress={handleVerify}
          />

          <BigButton
            title="Deny Custody / Cancel"
            variant="secondary"
            compact
            onPress={() => {
              setPin('');
              setErrorMsg(null);
              onClose();
            }}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(31, 41, 55, 0.45)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: 20, borderWidth: 1, borderColor: colors.border },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  badge: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.primaryLight, letterSpacing: 1 },
  title: { fontSize: 18, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  studentName: { fontSize: 13, color: colors.textSecondary, fontWeight: typography.fontWeight.bold, marginTop: 2, marginBottom: 14 },
  authInfoBox: { backgroundColor: colors.surfaceElevated, borderRadius: radii.md, padding: 12, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  authInfoLabel: { fontSize: 10, fontWeight: typography.fontWeight.heavy, color: colors.primaryLight, letterSpacing: 0.5 },
  authInfoVal: { fontSize: 15, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary, marginTop: 2 },
  authInfoSub: { fontSize: 12, color: colors.textSecondary, fontFamily: typography.fontFamily.mono, marginTop: 2 },
  noAuthBox: { backgroundColor: colors.dangerBackground, padding: 12, borderRadius: radii.md, marginBottom: 14 },
  noAuthText: { color: colors.dangerLight, fontSize: 12, fontWeight: typography.fontWeight.semibold },
  errorBox: { backgroundColor: colors.dangerBackground, padding: 10, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: colors.danger },
  errorText: { color: colors.dangerLight, fontSize: 12, fontWeight: typography.fontWeight.bold },
  pinLabel: { fontSize: 12, fontWeight: typography.fontWeight.bold, color: colors.textSecondary, marginBottom: 6 },
  pinInput: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    height: 54,
    fontSize: 26,
    fontWeight: typography.fontWeight.black,
    textAlign: 'center',
    letterSpacing: 12,
    marginBottom: 14,
    fontFamily: typography.fontFamily.mono,
  },
});
