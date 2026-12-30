import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { Header } from '../../components/Header';
import { OfflineBanner } from '../../components/OfflineBanner';
import { BigButton } from '../../components/BigButton';
import { studentBoardingService } from '../../services/student-boarding.service';
import { tripService } from '../../services/trip.service';
import { IncidentReportModal } from './IncidentReportModal';
import { colors, radii, spacing, typography } from '../../theme';
import type { ActiveTripContext, StudentManifestItem } from '../../types';

interface AttendantHomeScreenProps {
  onOpenRoster: () => void;
  onOpenExceptions: () => void;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const AttendantHomeScreen: React.FC<AttendantHomeScreenProps> = ({
  onOpenRoster,
  onOpenExceptions,
  onOpenNotifications,
  onOpenProfile,
  onLogout,
  onRoleSwitch,
}) => {
  const { membership, isDemoMode } = useAuth();
  const [manifest, setManifest] = useState<StudentManifestItem[]>(studentBoardingService.getManifest());
  const [trip, setTrip] = useState<ActiveTripContext | null>(tripService.getCachedActiveTrip());
  const [isIncidentVisible, setIsIncidentVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadTripAndRoster = useCallback(async () => {
    const active = await tripService.loadActiveTripForAttendant(membership?.attendant?.id);
    setTrip(active);
    if (active) {
      await studentBoardingService.loadForTrip(active.id);
    }
  }, [membership?.attendant?.id]);

  useEffect(() => {
    loadTripAndRoster();
    return studentBoardingService.subscribe(setManifest);
  }, [loadTripAndRoster]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadTripAndRoster();
    setRefreshing(false);
  };

  const totalCount = manifest.length;
  const boardedCount = manifest.filter((s) => s.boardingStatus === 'BOARDED').length;
  const droppedCount = manifest.filter((s) => s.boardingStatus === 'DROPPED').length;
  const absentCount = manifest.filter(
    (s) => s.boardingStatus === 'ABSENT' || s.boardingStatus === 'NO_SHOW'
  ).length;
  const pendingCount = manifest.filter((s) => s.boardingStatus === 'PENDING').length;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Attendant Safety Deck"
        subtitle={trip?.schoolName || membership?.schoolName || 'Curbside Operations'}
        role="ATTENDANT"
        isDemoMode={isDemoMode}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        onLogout={onLogout}
        onRoleSwitch={onRoleSwitch}
      />
      <OfflineBanner />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        <View style={styles.card}>
          <Text style={styles.cardBadge}>{trip?.sessionType || 'MORNING'} BUS MONITOR</Text>
          <Text style={styles.title}>{trip?.routeName || 'Route 101 — Jubilee Hills Express'}</Text>
          <Text style={styles.subtitle}>
            Driver: {trip?.driverName || 'Ramesh Kumar'} • Bus {trip?.vehiclePlate || 'TS09UA0001'}
          </Text>

          <View style={styles.tallyGrid}>
            <View style={styles.tallyBox}>
              <Text style={styles.tallyVal}>{totalCount}</Text>
              <Text style={styles.tallyLabel}>Total Students</Text>
            </View>

            <View style={[styles.tallyBox, styles.tallyPending]}>
              <Text style={[styles.tallyVal, styles.textAmber]}>{pendingCount}</Text>
              <Text style={styles.tallyLabel}>Awaiting Pickup</Text>
            </View>

            <View style={[styles.tallyBox, styles.tallyBoarded]}>
              <Text style={[styles.tallyVal, styles.textBlue]}>{boardedCount}</Text>
              <Text style={styles.tallyLabel}>Onboard Cabin</Text>
            </View>

            <View style={[styles.tallyBox, styles.tallyDropped]}>
              <Text style={[styles.tallyVal, styles.textGreen]}>{droppedCount}</Text>
              <Text style={styles.tallyLabel}>Dropped Safely</Text>
            </View>
          </View>

          {absentCount > 0 && (
            <View style={styles.absentNotice}>
              <Ionicons name="information-circle" size={16} color={colors.dangerLight} />
              <Text style={styles.absentText}>
                {absentCount} student(s) marked absent or no-show for this shift.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.actions}>
          <BigButton
            title="Open Curbside Boarding Roster"
            icon="clipboard"
            variant="primary"
            onPress={onOpenRoster}
          />

          {pendingCount > 0 && (
            <BigButton
              title={`Reconcile ${pendingCount} Pending Student(s)`}
              icon="checkmark-done-circle-outline"
              variant="secondary"
              onPress={onOpenExceptions}
            />
          )}

          <BigButton
            title="Log Incident / Traffic Delay"
            icon="warning-outline"
            variant="danger"
            onPress={() => setIsIncidentVisible(true)}
          />
        </View>
      </ScrollView>

      <IncidentReportModal
        visible={isIncidentVisible}
        onClose={() => setIsIncidentVisible(false)}
        onSuccess={() => {}}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.huge },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg + 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  cardBadge: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.infoLight, letterSpacing: 1, marginBottom: 4 },
  title: { fontSize: 20, fontWeight: typography.fontWeight.black, color: colors.textPrimary },
  subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 2, marginBottom: 18 },
  tallyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tallyBox: {
    flexBasis: '47%',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  tallyPending: { backgroundColor: colors.warningBackground, borderColor: colors.primary },
  tallyBoarded: { backgroundColor: colors.infoBackground, borderColor: colors.info },
  tallyDropped: { backgroundColor: colors.successBackground, borderColor: colors.success },
  tallyVal: { fontSize: 28, fontWeight: typography.fontWeight.black, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  tallyLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 4, fontWeight: typography.fontWeight.semibold },
  textAmber: { color: colors.primaryLight },
  textBlue: { color: colors.infoLight },
  textGreen: { color: colors.successLight },
  absentNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.dangerBackground,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    padding: 10,
    marginTop: 14,
  },
  absentText: { flex: 1, color: colors.dangerLight, fontSize: 12, fontWeight: typography.fontWeight.semibold },
  actions: { gap: 4 },
});
