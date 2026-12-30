import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { studentBoardingService } from '../../services/student-boarding.service';
import { tripService } from '../../services/trip.service';
import { locationService } from '../../services/location.service';
import { colors, radii, spacing, typography } from '../../theme';

interface TripSummaryScreenProps {
  onReturnHome: () => void;
}

export const TripSummaryScreen: React.FC<TripSummaryScreenProps> = ({ onReturnHome }) => {
  const trip = tripService.getCachedActiveTrip();
  const manifest = studentBoardingService.getManifest();
  const boardedOrDropped = manifest.filter(
    (s) => s.boardingStatus === 'BOARDED' || s.boardingStatus === 'DROPPED'
  ).length;
  const absentCount = manifest.filter(
    (s) => s.boardingStatus === 'ABSENT' || s.boardingStatus === 'NO_SHOW'
  ).length;
  const pendingCount = studentBoardingService.getUnresolvedCount();

  const [closingOdometer, setClosingOdometer] = useState('42195');
  const [completing, setCompleting] = useState(false);

  const handleCloseShift = async () => {
    setCompleting(true);
    await locationService.stopTracking();
    if (trip) {
      const res = await tripService.completeTrip(trip.id, pendingCount);
      setCompleting(false);
      if (!res.success) {
        Alert.alert('Reconciliation Required', res.message);
        return;
      }
      Alert.alert('Trip Archived', res.message, [{ text: 'Done', onPress: onReturnHome }]);
    } else {
      setCompleting(false);
      onReturnHome();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header title="Trip Summary & Closeout" role="DRIVER" />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Ionicons name="checkmark-circle" size={54} color={colors.successLight} />
          <Text style={styles.title}>Shift Summary</Text>
          <Text style={styles.subtitle}>
            Verify passenger custody tally and closing odometer reading.
          </Text>

          <View style={styles.metricsGrid}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{trip?.stops.length || 4}</Text>
              <Text style={styles.metricLabel}>Route Stops</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{boardedOrDropped}</Text>
              <Text style={styles.metricLabel}>Students Handled</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{absentCount}</Text>
              <Text style={styles.metricLabel}>Absent / No-Show</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={[styles.metricVal, pendingCount > 0 && { color: colors.dangerLight }]}>
                {pendingCount}
              </Text>
              <Text style={styles.metricLabel}>Pending</Text>
            </View>
          </View>

          <View style={styles.odoWrap}>
            <Text style={styles.odoLabel}>Closing Odometer (km)</Text>
            <TextInput
              style={styles.odoInput}
              value={closingOdometer}
              onChangeText={setClosingOdometer}
              keyboardType="numeric"
            />
          </View>
        </View>

        <BigButton
          title={completing ? 'Closing Trip...' : 'Complete Shift & Return Home'}
          icon="checkmark-done"
          variant="primary"
          loading={completing}
          onPress={handleCloseShift}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.huge },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: typography.fontWeight.black, color: colors.textPrimary, marginTop: 8 },
  subtitle: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', marginTop: 4, marginBottom: 20 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, width: '100%', marginBottom: 18 },
  metricBox: {
    flexBasis: '47%',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricVal: { fontSize: 22, fontWeight: typography.fontWeight.black, color: colors.primaryLight, fontVariant: ['tabular-nums'] },
  metricLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  odoWrap: { width: '100%' },
  odoLabel: { fontSize: 12, color: colors.textSecondary, fontWeight: typography.fontWeight.bold, marginBottom: 4 },
  odoInput: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    height: 46,
    paddingHorizontal: 14,
    fontFamily: typography.fontFamily.mono,
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
  },
});
