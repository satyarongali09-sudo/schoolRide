/**
 * SchoolRide Parent Absence Management Screen
 * Simple 3-step absence submission with 30-minute pre-departure cutoff enforcement.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { parentService } from '../../services/parent.service';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography } from '../../theme';
import type { AbsenceRecord, ParentChildView } from '../../types';

interface ParentAbsenceScreenProps {
  studentId?: string;
  onBack: () => void;
}

const REASONS = ['Sick / Unwell', 'Family Event', 'Doctor Appointment', 'Parent Dropping Off'];

export const ParentAbsenceScreen: React.FC<ParentAbsenceScreenProps> = ({
  studentId,
  onBack,
}) => {
  const { user, membership, isDemoMode } = useAuth();
  const [child, setChild] = useState<ParentChildView | null>(null);
  const [history, setHistory] = useState<AbsenceRecord[]>([]);
  const [dateOffset, setDateOffset] = useState<0 | 1>(1);
  const [session, setSession] = useState<'MORNING' | 'AFTERNOON' | 'BOTH'>('BOTH');
  const [reason, setReason] = useState(REASONS[0]);
  const [submitting, setSubmitting] = useState(false);

  const selectedDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + dateOffset);
    return d.toISOString().split('T')[0];
  })();

  const load = useCallback(async () => {
    if (!user) return;
    const list = await parentService.getMyChildren(user.id);
    const chosen = (studentId ? list.find((c) => c.studentId === studentId) : list[0]) || list[0] || null;
    setChild(chosen);
    if (chosen) {
      const abs = await parentService.getAbsences(chosen.studentId);
      setHistory(abs);
    }
  }, [user, studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async () => {
    if (!child || !membership?.guardian?.id) return;
    setSubmitting(true);
    const res = await parentService.submitAbsence({
      studentId: child.studentId,
      guardianId: membership.guardian.id,
      absenceDate: selectedDate,
      session,
      reason,
      scheduledDepartureTime: child.plannedArrivalTime || '07:15:00',
    });
    setSubmitting(false);

    if (res.success) {
      Alert.alert('Absence Confirmed', res.message);
      await load();
    } else {
      Alert.alert('Cannot Submit Absence', res.message);
    }
  };

  const handleCancel = async (absenceId: string) => {
    await parentService.cancelAbsence(absenceId);
    await load();
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Report Absence"
        subtitle={child ? `${child.fullName} (${child.grade})` : 'Student Transit Absence'}
        role="PARENT"
        isDemoMode={isDemoMode}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.label}>1. Select Date</Text>
          <View style={styles.pillRow}>
            <TouchableOpacity
              style={[styles.pill, dateOffset === 0 && styles.pillDateActive]}
              onPress={() => setDateOffset(0)}
            >
              <Text style={[styles.pillText, dateOffset === 0 && styles.pillDateTextActive]}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pill, dateOffset === 1 && styles.pillDateActive]}
              onPress={() => setDateOffset(1)}
            >
              <Text style={[styles.pillText, dateOffset === 1 && styles.pillDateTextActive]}>Tomorrow</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>2. Select Session</Text>
          <View style={styles.pillRow}>
            {(['MORNING', 'AFTERNOON', 'BOTH'] as const).map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.pill, session === s && styles.pillActive]}
                onPress={() => setSession(s)}
              >
                <Text style={[styles.pillText, session === s && styles.pillTextActive]}>
                  {s === 'BOTH' ? 'Full Day' : s}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>3. Reason</Text>
          <View style={styles.reasonGrid}>
            {REASONS.map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.reasonPill, reason === r && styles.pillReasonActive]}
                onPress={() => setReason(r)}
              >
                <Text style={[styles.pillText, reason === r && styles.pillReasonTextActive]}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.cutoffBox}>
            <Ionicons name="time-outline" size={16} color={colors.primaryContainerInk} />
            <Text style={styles.cutoffText}>
              Absences must be submitted at least 30 minutes before scheduled bus departure.
            </Text>
          </View>

          <BigButton
            title={submitting ? 'Submitting...' : `Confirm Absence (${selectedDate})`}
            icon="checkmark-circle"
            loading={submitting}
            onPress={handleSubmit}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Reported Absences</Text>
          {history.length === 0 ? (
            <Text style={styles.emptyText}>No absences reported yet.</Text>
          ) : (
            history.map((item) => (
              <View key={item.id} style={styles.historyRow}>
                <View style={styles.flex}>
                  <Text style={styles.historyDate}>
                    {item.absenceDate} • {item.session}
                  </Text>
                  <Text style={styles.historyReason}>{item.reason}</Text>
                </View>
                <TouchableOpacity onPress={() => handleCancel(item.id)} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.heavy, color: colors.textSecondary, marginBottom: spacing.sm, marginTop: spacing.sm },
  pillRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  pill: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  reasonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  reasonPill: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillDateActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  pillDateTextActive: { color: colors.textOnSolid, fontWeight: typography.fontWeight.heavy },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { color: colors.textSecondary, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.bold },
  pillTextActive: { color: colors.textInverse, fontWeight: typography.fontWeight.heavy },
  pillReasonActive: { backgroundColor: colors.dangerBackground, borderColor: colors.danger },
  pillReasonTextActive: { color: colors.dangerLight, fontWeight: typography.fontWeight.heavy },
  cutoffBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.25)',
    padding: spacing.md,
    borderRadius: radii.md,
    marginBottom: spacing.md,
  },
  cutoffText: { flex: 1, color: colors.primaryContainerInk, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.medium },
  sectionTitle: { ...typography.variants.cardTitle, color: colors.textPrimary, marginBottom: spacing.sm },
  emptyText: { color: colors.textMuted, fontSize: typography.fontSize.bodySm },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  historyDate: { color: colors.textPrimary, fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.bold },
  historyReason: { color: colors.textSecondary, fontSize: typography.fontSize.caption + 1, marginTop: 2 },
  cancelBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.dangerBackground, borderRadius: radii.sm },
  cancelText: { color: colors.dangerLight, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.bold },
});
