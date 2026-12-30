/**
 * Unresolved Attendance Exception Reconciliation Screen
 * Ensures zero students remain in PENDING state before the trip can be archived.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { studentBoardingService } from '../../services/student-boarding.service';
import { colors, radii, spacing, typography } from '../../theme';
import type { StudentManifestItem } from '../../types';

interface UnresolvedExceptionsScreenProps {
  onDone: () => void;
}

export const UnresolvedExceptionsScreen: React.FC<UnresolvedExceptionsScreenProps> = ({
  onDone,
}) => {
  const [manifest, setManifest] = useState<StudentManifestItem[]>(studentBoardingService.getManifest());

  useEffect(() => {
    return studentBoardingService.subscribe(setManifest);
  }, []);

  const unresolved = manifest.filter((s) => s.boardingStatus === 'PENDING');

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header title="Attendance Reconciliation" role="ATTENDANT" />

      <ScrollView contentContainerStyle={styles.scroll}>
        {unresolved.length === 0 ? (
          <View style={styles.doneCard}>
            <Ionicons name="checkmark-circle" size={48} color={colors.successLight} />
            <Text style={styles.doneTitle}>All Students Accounted For</Text>
            <Text style={styles.doneDesc}>
              Zero unresolved passengers remain. The driver can safely complete and close the trip.
            </Text>
            <BigButton title="Return to Dashboard" icon="arrow-back" variant="success" onPress={onDone} />
          </View>
        ) : (
          <>
            <View style={styles.warnBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.primaryLight} />
              <Text style={styles.warnText}>
                {unresolved.length} student(s) still PENDING. Resolve each record below.
              </Text>
            </View>

            {unresolved.map((student) => (
              <View key={student.id} style={styles.card}>
                <Text style={styles.name}>{student.name}</Text>
                <Text style={styles.meta}>
                  {student.grade}-{student.section} • Stop #{student.stopSequence}: {student.stopName}
                </Text>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <BigButton
                      title="Mark Boarded"
                      variant="primary"
                      compact
                      onPress={() => studentBoardingService.confirmBoarding(student.id, student.stopId)}
                    />
                  </View>
                  <View style={styles.flex}>
                    <BigButton
                      title="Mark Absent"
                      variant="danger"
                      compact
                      onPress={() => studentBoardingService.toggleAbsence(student.id, true)}
                    />
                  </View>
                </View>
              </View>
            ))}

            <BigButton title="Back" variant="secondary" compact onPress={onDone} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge },
  flex: { flex: 1 },
  doneCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.success,
    gap: spacing.sm,
  },
  doneTitle: { fontSize: 20, fontWeight: typography.fontWeight.black, color: colors.textPrimary },
  doneDesc: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.md },
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningBackground,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  warnText: { flex: 1, color: colors.primaryLight, fontSize: 13, fontWeight: typography.fontWeight.bold },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { fontSize: 16, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  meta: { fontSize: 12, color: colors.textSecondary, marginTop: 2, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8 },
});
