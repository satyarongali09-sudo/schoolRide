import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { studentBoardingService } from '../../services/student-boarding.service';
import { BigButton } from '../../components/BigButton';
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

  if (!student) return null;

  const handleVerify = () => {
    setErrorMsg(null);
    const result = studentBoardingService.verifyTemporaryHandoverPin(student.id, pin);
    if (result.success) {
      onSuccess(result.recipientName || 'Authorized Recipient');
      setPin('');
      onClose();
    } else {
      setErrorMsg(result.message);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.badge}>🔐 ONE-TIME CUSTODY HANDOVER</Text>
          <Text style={styles.title}>Temporary Pickup Authorization</Text>
          <Text style={styles.studentName}>Student: {student.name} ({student.admissionNumber})</Text>

          {student.temporaryHandover ? (
            <View style={styles.authInfoBox}>
              <Text style={styles.authInfoLabel}>REGISTERED TEMPORARY RECIPIENT:</Text>
              <Text style={styles.authInfoVal}>{student.temporaryHandover.authorizedName}</Text>
              <Text style={styles.authInfoSub}>Phone: {student.temporaryHandover.authorizedPhone}</Text>
              <Text style={styles.authInfoHint}>Parent generated 4-digit PIN for single-day custody handover.</Text>
            </View>
          ) : (
            <View style={styles.noAuthBox}>
              <Text style={styles.noAuthText}>⚠️ No temporary pickup authorization recorded for this student today.</Text>
            </View>
          )}

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
            </View>
          )}

          <Text style={styles.pinLabel}>Enter 4-Digit Handover PIN from Recipient</Text>
          <TextInput
            style={styles.pinInput}
            value={pin}
            onChangeText={setPin}
            placeholder="****"
            placeholderTextColor="#64748b"
            keyboardType="number-pad"
            maxLength={4}
          />

          <BigButton
            title="Verify PIN & Authorize Drop-off"
            variant="success"
            onPress={handleVerify}
          />

          <BigButton
            title="Cancel"
            variant="secondary"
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  badge: {
    fontSize: 10,
    fontWeight: '900',
    color: '#f59e0b',
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  studentName: {
    fontSize: 13,
    color: '#cbd5e1',
    fontWeight: '700',
    marginTop: 2,
    marginBottom: 14,
  },
  authInfoBox: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#475569',
    marginBottom: 14,
  },
  authInfoLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f59e0b',
    letterSpacing: 0.5,
  },
  authInfoVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 2,
  },
  authInfoSub: {
    fontSize: 12,
    color: '#94a3b8',
    fontFamily: 'monospace',
    marginTop: 2,
  },
  authInfoHint: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
  },
  noAuthBox: {
    backgroundColor: '#7f1d1d',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  noAuthText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: '#7f1d1d',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '600',
  },
  pinLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#cbd5e1',
    marginBottom: 6,
  },
  pinInput: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#475569',
    color: '#ffffff',
    height: 52,
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 10,
    marginBottom: 14,
  },
});
