import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, SafeAreaView } from 'react-native';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { studentBoardingService } from '../../services/student-boarding.service';
import { IncidentReportModal } from './IncidentReportModal';
import type { StudentManifestItem } from '../../types';

interface AttendantHomeScreenProps {
  onOpenRoster: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const AttendantHomeScreen: React.FC<AttendantHomeScreenProps> = ({
  onOpenRoster,
  onLogout,
  onRoleSwitch,
}) => {
  const [manifest, setManifest] = useState<StudentManifestItem[]>(studentBoardingService.getManifest());
  const [isIncidentVisible, setIsIncidentVisible] = useState(false);

  useEffect(() => {
    return studentBoardingService.subscribe(setManifest);
  }, []);

  const totalCount = manifest.length;
  const boardedCount = manifest.filter((s) => s.boardingStatus === 'BOARDED').length;
  const droppedCount = manifest.filter((s) => s.boardingStatus === 'DROPPED').length;
  const absentCount = manifest.filter((s) => s.boardingStatus === 'ABSENT').length;
  const pendingCount = manifest.filter((s) => s.boardingStatus === 'PENDING').length;

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Attendant Safety Deck"
        role="ATTENDANT"
        onLogout={onLogout}
        onRoleSwitch={onRoleSwitch}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.cardBadge}>MORNING BUS MONITOR</Text>
          <Text style={styles.title}>Route 101 — Jubilee Hills Express</Text>
          <Text style={styles.subtitle}>Driver: Ramesh Kumar &bull; Bus TS09UA0001</Text>

          {/* Passenger Tally Grid */}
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
              <Text style={styles.absentText}>ℹ️ {absentCount} student(s) reported absent for this morning shift.</Text>
            </View>
          )}
        </View>

        <View style={styles.actions}>
          <BigButton
            title="📋 Open Passenger Boarding Roster"
            variant="primary"
            onPress={onOpenRoster}
          />

          <BigButton
            title="⚠️ Log Incident / Traffic Delay"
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
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  scroll: {
    padding: 16,
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 20,
  },
  cardBadge: {
    fontSize: 10,
    fontWeight: '900',
    color: '#6366f1',
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
    marginBottom: 20,
  },
  tallyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tallyBox: {
    flexBasis: '47%',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  tallyPending: {
    borderColor: '#f59e0b',
  },
  tallyBoarded: {
    borderColor: '#0284c7',
  },
  tallyDropped: {
    borderColor: '#10b981',
  },
  tallyVal: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
  },
  tallyLabel: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
    fontWeight: '600',
  },
  textAmber: {
    color: '#f59e0b',
  },
  textBlue: {
    color: '#38bdf8',
  },
  textGreen: {
    color: '#34d399',
  },
  absentNotice: {
    backgroundColor: '#7f1d1d25',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 10,
    padding: 10,
    marginTop: 16,
  },
  absentText: {
    color: '#fca5a5',
    fontSize: 11,
    fontWeight: '600',
  },
  actions: {
    marginTop: 8,
  },
});
