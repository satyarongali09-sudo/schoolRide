import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, SafeAreaView } from 'react-native';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { studentBoardingService } from '../../services/student-boarding.service';
import { TemporaryHandoverModal } from './TemporaryHandoverModal';
import { IncidentReportModal } from './IncidentReportModal';
import type { StudentManifestItem, BoardingStatus } from '../../types';

interface StopRosterScreenProps {
  onBackToHome: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const StopRosterScreen: React.FC<StopRosterScreenProps> = ({
  onBackToHome,
  onLogout,
  onRoleSwitch,
}) => {
  const [manifest, setManifest] = useState<StudentManifestItem[]>(studentBoardingService.getManifest());
  const [statusFilter, setStatusFilter] = useState<'ALL' | BoardingStatus>('ALL');
  const [selectedStudentForHandover, setSelectedStudentForHandover] = useState<StudentManifestItem | null>(null);
  const [isIncidentModalVisible, setIsIncidentModalVisible] = useState(false);

  useEffect(() => {
    return studentBoardingService.subscribe(setManifest);
  }, []);

  const filteredStudents = manifest.filter((s) =>
    statusFilter === 'ALL' ? true : s.boardingStatus === statusFilter
  );

  const handleBoard = (student: StudentManifestItem) => {
    studentBoardingService.confirmBoarding(student.id, student.stopId);
  };

  const handleDropOff = (student: StudentManifestItem) => {
    studentBoardingService.confirmDropOff(student.id, student.stopId);
  };

  const handleToggleAbsence = (student: StudentManifestItem) => {
    const isNowAbsent = student.boardingStatus !== 'ABSENT';
    studentBoardingService.toggleAbsence(student.id, isNowAbsent);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Student Safety Manifest"
        role="ATTENDANT"
        onLogout={onLogout}
        onRoleSwitch={onRoleSwitch}
      />

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        {(['ALL', 'PENDING', 'BOARDED', 'DROPPED', 'ABSENT'] as const).map((tab) => {
          const count = tab === 'ALL' ? manifest.length : manifest.filter((s) => s.boardingStatus === tab).length;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.filterTab, statusFilter === tab && styles.filterTabActive]}
              onPress={() => setStatusFilter(tab)}
            >
              <Text style={[styles.filterTabText, statusFilter === tab && styles.filterTabTextActive]}>
                {tab} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {filteredStudents.map((student) => {
          const isPending = student.boardingStatus === 'PENDING';
          const isBoarded = student.boardingStatus === 'BOARDED';
          const isDropped = student.boardingStatus === 'DROPPED';
          const isAbsent = student.boardingStatus === 'ABSENT';

          return (
            <View key={student.id} style={styles.studentCard}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{student.name.charAt(0)}</Text>
                </View>
                <View style={styles.studentInfo}>
                  <Text style={styles.studentName}>{student.name}</Text>
                  <Text style={styles.metaText}>
                    {student.grade} - Sec {student.section} &bull; {student.admissionNumber}
                  </Text>
                  <Text style={styles.stopName}>📍 Stop {student.stopSequence}: {student.stopName}</Text>
                </View>

                {/* Status Badge */}
                <View
                  style={[
                    styles.statusBadge,
                    isBoarded && styles.badgeBoarded,
                    isDropped && styles.badgeDropped,
                    isAbsent && styles.badgeAbsent,
                  ]}
                >
                  <Text style={styles.statusBadgeText}>{student.boardingStatus}</Text>
                </View>
              </View>

              {/* Authorized Guardian Details */}
              <View style={styles.guardianRow}>
                <Text style={styles.guardianLabel}>Primary Contact:</Text>
                <Text style={styles.guardianVal}>{student.primaryGuardianName} ({student.primaryGuardianPhone})</Text>
              </View>

              {/* Temporary Handover Indicator if registered */}
              {student.temporaryHandover && (
                <View style={styles.handoverAlert}>
                  <Text style={styles.handoverAlertText}>
                    🔑 Temporary Handover Registered: {student.temporaryHandover.authorizedName}
                  </Text>
                  <TouchableOpacity
                    style={styles.verifyPinBtn}
                    onPress={() => setSelectedStudentForHandover(student)}
                  >
                    <Text style={styles.verifyPinText}>Verify 4-Digit PIN</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Verification Action Buttons */}
              <View style={styles.buttonRow}>
                {!isBoarded && !isDropped && !isAbsent && (
                  <BigButton
                    title="✓ Confirm Boarded"
                    variant="primary"
                    onPress={() => handleBoard(student)}
                  />
                )}

                {isBoarded && (
                  <BigButton
                    title="🏠 Confirm Drop-Off"
                    variant="success"
                    onPress={() => handleDropOff(student)}
                  />
                )}

                <BigButton
                  title={isAbsent ? "Mark Attending" : "Mark Absent"}
                  variant={isAbsent ? "secondary" : "danger"}
                  onPress={() => handleToggleAbsence(student)}
                />
              </View>
            </View>
          );
        })}

        <View style={styles.bottomBar}>
          <BigButton
            title="⚠️ Report In-Transit Incident"
            variant="danger"
            onPress={() => setIsIncidentModalVisible(true)}
          />
          <BigButton
            title="Return to Attendant Dashboard"
            variant="secondary"
            onPress={onBackToHome}
          />
        </View>
      </ScrollView>

      {/* Temporary Handover PIN Modal */}
      <TemporaryHandoverModal
        visible={!!selectedStudentForHandover}
        student={selectedStudentForHandover}
        onClose={() => setSelectedStudentForHandover(null)}
        onSuccess={(recipient) => {
          Alert.alert('Custody Transferred', `Student successfully handed over to ${recipient}.`);
        }}
      />

      {/* Incident Report Modal */}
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
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    gap: 6,
  },
  filterTab: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#1e293b',
  },
  filterTabActive: {
    backgroundColor: '#6366f1',
  },
  filterTabText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94a3b8',
  },
  filterTabTextActive: {
    color: '#ffffff',
    fontWeight: '900',
  },
  scroll: {
    padding: 16,
  },
  studentCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 14,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f59e0b',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#090d16',
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  metaText: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 1,
  },
  stopName: {
    fontSize: 11,
    color: '#f59e0b',
    fontWeight: '600',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#334155',
  },
  badgeBoarded: {
    backgroundColor: '#0284c7',
  },
  badgeDropped: {
    backgroundColor: '#059669',
  },
  badgeAbsent: {
    backgroundColor: '#b91c1c',
  },
  statusBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  guardianRow: {
    backgroundColor: '#1e293b',
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  guardianLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '700',
  },
  guardianVal: {
    fontSize: 12,
    color: '#cbd5e1',
    fontWeight: '600',
    marginTop: 1,
  },
  handoverAlert: {
    backgroundColor: '#78350f30',
    borderWidth: 1,
    borderColor: '#d97706',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  handoverAlertText: {
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  verifyPinBtn: {
    backgroundColor: '#d97706',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  verifyPinText: {
    color: '#090d16',
    fontSize: 11,
    fontWeight: '900',
  },
  buttonRow: {
    marginTop: 4,
    gap: 4,
  },
  bottomBar: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
});
