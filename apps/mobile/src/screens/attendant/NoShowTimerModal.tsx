/**
 * 90-Second Curbside No-Show Protocol Modal
 * Enforces standardized 90-second wait timer before marking a student NO_SHOW.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  Alert,
} from 'react-native';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography } from '../../theme';
import type { StudentManifestItem } from '../../types';

interface NoShowTimerModalProps {
  visible: boolean;
  student: StudentManifestItem | null;
  initialSeconds?: number;
  onClose: () => void;
  onBoarded: (student: StudentManifestItem) => void;
  onConfirmNoShow: (student: StudentManifestItem) => void;
}

export const NoShowTimerModal: React.FC<NoShowTimerModalProps> = ({
  visible,
  student,
  initialSeconds = 90,
  onClose,
  onBoarded,
  onConfirmNoShow,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    if (!visible) return;
    setSecondsLeft(initialSeconds);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, initialSeconds, student?.id]);

  if (!student) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.handle} />
          <View style={styles.badge}>
            <Ionicons name="timer" size={14} color={colors.primaryContainerInk} />
            <Text style={styles.badgeText}>90-SECOND NO-SHOW PROTOCOL</Text>
          </View>

          <Text style={styles.title}>{student.name}</Text>
          <Text style={styles.sub}>Stop #{student.stopSequence}: {student.stopName}</Text>

          <View style={styles.timerBox}>
            <Text style={styles.timerVal}>{mins}:{secs}</Text>
            <Text style={styles.timerLbl}>
              {secondsLeft > 0
                ? 'Wait at curb before departing'
                : 'Wait window complete — safe to log No-Show'}
            </Text>
          </View>

          <BigButton
            title="Request Masked Dispatch Call to Parent"
            icon="call-outline"
            variant="secondary"
            compact
            onPress={() =>
              Alert.alert(
                'Masked PBX Call Initiated',
                `Connecting via School Transport Bridge to ${student.primaryGuardianName} (number masked for privacy).`
              )
            }
          />

          <BigButton
            title="Student Arrived — Confirm Boarded"
            icon="checkmark-circle"
            variant="success"
            onPress={() => {
              onBoarded(student);
              onClose();
            }}
          />

          <BigButton
            title={
              secondsLeft > 0
                ? `Confirm No-Show (Wait ${secondsLeft}s)`
                : 'Confirm No-Show & Depart'
            }
            icon="close-circle"
            variant="danger"
            disabled={secondsLeft > 0}
            onPress={() => {
              onConfirmNoShow(student);
              onClose();
            }}
          />

          <BigButton title="Cancel" variant="ghost" compact onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(31, 41, 55, 0.45)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.full,
    marginBottom: 8,
  },
  badgeText: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.primaryContainerInk, letterSpacing: 0.8 },
  title: { fontSize: 20, fontWeight: typography.fontWeight.black, color: colors.textPrimary },
  sub: { fontSize: 13, color: colors.textSecondary, marginTop: 2, marginBottom: 16 },
  timerBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.lg,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primaryDark,
    marginBottom: 14,
  },
  timerVal: { fontSize: 44, fontWeight: typography.fontWeight.black, color: colors.primaryContainerInk, fontFamily: typography.fontFamily.mono },
  timerLbl: { fontSize: 12, color: colors.primaryContainerInk, marginTop: 4, textAlign: 'center', fontWeight: typography.fontWeight.semibold },
});
