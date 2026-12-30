import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { Header } from '../../components/Header';
import { OfflineBanner } from '../../components/OfflineBanner';
import { BigButton } from '../../components/BigButton';
import { studentBoardingService } from '../../services/student-boarding.service';
import { locationService } from '../../services/location.service';
import { TemporaryHandoverModal } from './TemporaryHandoverModal';
import { IncidentReportModal } from './IncidentReportModal';
import { NoShowTimerModal } from './NoShowTimerModal';
import { colors, radii, spacing, typography } from '../../theme';
import { maskPhoneNumber } from '../../utilities/formatters';
import type { StudentManifestItem, BoardingStatus } from '../../types';

interface StopRosterScreenProps {
  onBackToHome: () => void;
  onOpenExceptions: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const StopRosterScreen: React.FC<StopRosterScreenProps> = ({
  onBackToHome,
  onOpenExceptions,
  onLogout,
  onRoleSwitch,
}) => {
  const { isDemoMode } = useAuth();
  const [manifest, setManifest] = useState<StudentManifestItem[]>(studentBoardingService.getManifest());
  const [selectedStopId, setSelectedStopId] = useState<'ALL' | string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BoardingStatus>('ALL');
  const [selectedForHandover, setSelectedForHandover] = useState<StudentManifestItem | null>(null);
  const [selectedForNoShow, setSelectedForNoShow] = useState<StudentManifestItem | null>(null);
  const [isIncidentModalVisible, setIsIncidentModalVisible] = useState(false);

  useEffect(() => {
    return studentBoardingService.subscribe(setManifest);
  }, []);

  const stopGroups = Array.from(
    new Map(
      manifest.map((s) => [s.stopId, { stopId: s.stopId, stopName: s.stopName, stopSequence: s.stopSequence }])
    ).values()
  ).sort((a, b) => a.stopSequence - b.stopSequence);

  const filteredStudents = manifest.filter((s) => {
    const matchesStop = selectedStopId === 'ALL' || s.stopId === selectedStopId;
    const matchesStatus = statusFilter === 'ALL' || s.boardingStatus === statusFilter;
    return matchesStop && matchesStatus;
  });

  const pendingAtSelectedStop =
    selectedStopId === 'ALL'
      ? []
      : manifest.filter((s) => s.stopId === selectedStopId && s.boardingStatus === 'PENDING');

  const handleBoardAllAtStop = () => {
    if (pendingAtSelectedStop.length === 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const coords = currentCoords();
    for (const stu of pendingAtSelectedStop) {
      studentBoardingService.confirmBoarding(stu.id, stu.stopId, coords);
    }
  };

  const currentCoords = () => {
    const gps = locationService.getStatus();
    return gps.latitude && gps.longitude
      ? { latitude: gps.latitude, longitude: gps.longitude }
      : undefined;
  };

  const handleBoard = (student: StudentManifestItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    studentBoardingService.confirmBoarding(student.id, student.stopId, currentCoords());
  };

  const handleDropOff = (student: StudentManifestItem) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    studentBoardingService.confirmDropOff(student.id, student.stopId, undefined, currentCoords());
  };

  const handleToggleAbsence = (student: StudentManifestItem) => {
    const isNowAbsent = student.boardingStatus !== 'ABSENT';
    studentBoardingService.toggleAbsence(student.id, isNowAbsent);
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Curbside Boarding Roster"
        role="ATTENDANT"
        isDemoMode={isDemoMode}
        onLogout={onLogout}
        onRoleSwitch={onRoleSwitch}
      />
      <OfflineBanner />

      {/* Stop-by-Stop Selector Bar */}
      {stopGroups.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.stopFilterScroll}
          contentContainerStyle={styles.filterBar}
        >
          <TouchableOpacity
            style={[styles.stopChip, selectedStopId === 'ALL' && styles.stopChipActive]}
            onPress={() => setSelectedStopId('ALL')}
            accessibilityRole="tab"
            accessibilityState={{ selected: selectedStopId === 'ALL' }}
          >
            <Text style={[styles.stopChipText, selectedStopId === 'ALL' && styles.stopChipTextActive]}>
              All Stops ({manifest.length})
            </Text>
          </TouchableOpacity>
          {stopGroups.map((sg) => (
            <TouchableOpacity
              key={sg.stopId}
              style={[styles.stopChip, selectedStopId === sg.stopId && styles.stopChipActive]}
              onPress={() => setSelectedStopId(sg.stopId)}
              accessibilityRole="tab"
              accessibilityState={{ selected: selectedStopId === sg.stopId }}
            >
              <Text
                style={[
                  styles.stopChipText,
                  selectedStopId === sg.stopId && styles.stopChipTextActive,
                ]}
              >
                Stop #{sg.stopSequence}: {sg.stopName}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Filter Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterBar}>
        {(['ALL', 'PENDING', 'BOARDED', 'DROPPED', 'ABSENT', 'NO_SHOW'] as const).map((tab) => {
          const count = tab === 'ALL' ? manifest.length : manifest.filter((s) => s.boardingStatus === tab).length;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.filterTab, statusFilter === tab && styles.filterTabActive]}
              onPress={() => setStatusFilter(tab)}
              accessibilityRole="tab"
              accessibilityState={{ selected: statusFilter === tab }}
            >
              <Text style={[styles.filterTabText, statusFilter === tab && styles.filterTabTextActive]}>
                {tab} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.scroll}>
        {pendingAtSelectedStop.length > 0 && (
          <View style={styles.boardAllWrap}>
            <BigButton
              title={`Board All ${pendingAtSelectedStop.length} Waiting at This Stop`}
              icon="checkmark-done-circle"
              variant="success"
              compact
              onPress={handleBoardAllAtStop}
            />
          </View>
        )}

        {filteredStudents.map((student) => {
          const isBoarded = student.boardingStatus === 'BOARDED';
          const isDropped = student.boardingStatus === 'DROPPED';
          const isAbsent = student.boardingStatus === 'ABSENT' || student.boardingStatus === 'NO_SHOW';

          return (
            <View key={student.id} style={styles.studentCard}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {student.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part.charAt(0).toUpperCase())
                      .join('')}
                  </Text>
                </View>
                <View style={styles.studentInfo}>
                  <Text style={styles.studentName}>{student.name}</Text>
                  <Text style={styles.metaText}>
                    {student.grade} - {student.section} • {student.admissionNumber}
                  </Text>
                  <View style={styles.stopRow}>
                    <Ionicons name="location" size={12} color={colors.primaryLight} />
                    <Text style={styles.stopName}>
                      Stop #{student.stopSequence}: {student.stopName}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    isBoarded && styles.badgeBoarded,
                    isDropped && styles.badgeDropped,
                    isAbsent && styles.badgeAbsent,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      (isBoarded || isDropped || isAbsent) && styles.statusBadgeTextOnSolid,
                    ]}
                  >
                    {student.boardingStatus}
                  </Text>
                </View>
              </View>

              {/* Masked Guardian Contact (Zero raw phone number exposure) */}
              <View style={styles.guardianRow}>
                <Ionicons name="shield-checkmark-outline" size={14} color={colors.textMuted} />
                <Text style={styles.guardianVal}>
                  {student.primaryGuardianName} ({maskPhoneNumber(student.primaryGuardianPhone)})
                </Text>
              </View>

              {/* Temporary Handover Indicator */}
              {student.temporaryHandover && student.temporaryHandover.status !== 'VERIFIED' && (
                <View style={styles.handoverAlert}>
                  <Text style={styles.handoverAlertText}>
                    Handover PIN Registered: {student.temporaryHandover.authorizedName}
                  </Text>
                  <TouchableOpacity
                    style={styles.verifyPinBtn}
                    onPress={() => setSelectedForHandover(student)}
                    accessibilityRole="button"
                    accessibilityLabel={`Verify 4-digit handover PIN for ${student.name}`}
                  >
                    <Ionicons name="key" size={13} color={colors.textInverse} />
                    <Text style={styles.verifyPinText}>Verify 4-Digit PIN</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Curbside Action Controls */}
              <View style={styles.buttonRow}>
                {!isBoarded && !isDropped && !isAbsent && (
                  <BigButton
                    title="Confirm Boarded"
                    icon="checkmark-circle"
                    variant="success"
                    compact
                    onPress={() => handleBoard(student)}
                  />
                )}

                {isBoarded && (
                  <BigButton
                    title="Confirm Drop-Off"
                    icon="home"
                    variant="success"
                    compact
                    onPress={() => handleDropOff(student)}
                  />
                )}

                <View style={styles.secondaryRow}>
                  {!isBoarded && !isDropped && !isAbsent && (
                    <View style={styles.flex}>
                      <BigButton
                        title="90s No-Show"
                        icon="timer-outline"
                        variant="secondary"
                        compact
                        onPress={() => setSelectedForNoShow(student)}
                      />
                    </View>
                  )}
                  <View style={styles.flex}>
                    <BigButton
                      title={isAbsent ? 'Mark Pending' : 'Mark Absent'}
                      variant={isAbsent ? 'secondary' : 'danger'}
                      compact
                      onPress={() => handleToggleAbsence(student)}
                    />
                  </View>
                </View>
              </View>
            </View>
          );
        })}

        <View style={styles.bottomBar}>
          <BigButton
            title="Reconcile Pending Exceptions"
            icon="checkmark-done"
            variant="secondary"
            compact
            onPress={onOpenExceptions}
          />
          <BigButton
            title="Report In-Transit Incident"
            icon="warning"
            variant="danger"
            compact
            onPress={() => setIsIncidentModalVisible(true)}
          />
          <BigButton
            title="Back to Attendant Dashboard"
            icon="arrow-back-outline"
            variant="ghost"
            compact
            onPress={onBackToHome}
          />
        </View>
      </ScrollView>

      <TemporaryHandoverModal
        visible={!!selectedForHandover}
        student={selectedForHandover}
        onClose={() => setSelectedForHandover(null)}
        onSuccess={(recipient) => {
          Alert.alert('Custody Transferred', `Student safely handed over to ${recipient}.`);
        }}
      />

      <NoShowTimerModal
        visible={!!selectedForNoShow}
        student={selectedForNoShow}
        onClose={() => setSelectedForNoShow(null)}
        onBoarded={(stu) => handleBoard(stu)}
        onConfirmNoShow={(stu) =>
          studentBoardingService.markNoShow(stu.id, stu.stopId, currentCoords())
        }
      />

      <IncidentReportModal
        visible={isIncidentModalVisible}
        onClose={() => setIsIncidentModalVisible(false)}
        onSuccess={() => {
          Alert.alert('Incident Logged', 'School Transport Operations Control Centre notified.');
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 64,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stopFilterScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 64,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  stopChip: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopChipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  stopChipText: { fontSize: 12, fontWeight: typography.fontWeight.bold, color: colors.textSecondary, includeFontPadding: false },
  stopChipTextActive: { color: colors.textOnSolid, fontWeight: typography.fontWeight.black },
  boardAllWrap: { marginBottom: spacing.sm },
  filterBar: { paddingHorizontal: 14, paddingVertical: 8, gap: 8, alignItems: 'center' },
  filterTab: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterTabActive: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  filterTabText: { fontSize: 12, fontWeight: typography.fontWeight.bold, color: colors.textSecondary, includeFontPadding: false },
  filterTabTextActive: { color: colors.textInverse, fontWeight: typography.fontWeight.black },
  scroll: { padding: spacing.lg, paddingBottom: spacing.huge },
  studentCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { fontSize: 15, fontWeight: typography.fontWeight.black, color: colors.primaryContainerInk },
  studentInfo: { flex: 1 },
  studentName: { fontSize: 16, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  metaText: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  stopName: { fontSize: 11, color: colors.primaryLight, fontWeight: typography.fontWeight.semibold },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: colors.warningBackground },
  badgeBoarded: { backgroundColor: colors.info },
  badgeDropped: { backgroundColor: colors.success },
  badgeAbsent: { backgroundColor: colors.danger },
  statusBadgeText: { color: colors.primaryLight, fontSize: 10, fontWeight: typography.fontWeight.black },
  statusBadgeTextOnSolid: { color: colors.textOnSolid },
  guardianRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceElevated,
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  guardianVal: { fontSize: 12, color: colors.textSecondary, fontWeight: typography.fontWeight.semibold },
  handoverAlert: {
    backgroundColor: colors.warningBackground,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  handoverAlertText: { color: colors.primaryLight, fontSize: 12, fontWeight: typography.fontWeight.bold, marginBottom: 6 },
  verifyPinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  verifyPinText: { color: colors.textInverse, fontSize: 11, fontWeight: typography.fontWeight.black },
  buttonRow: { gap: 4 },
  secondaryRow: { flexDirection: 'row', gap: 8 },
  bottomBar: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.borderSubtle, gap: 4 },
});
