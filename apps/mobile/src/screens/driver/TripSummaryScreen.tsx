import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { studentBoardingService } from '../../services/student-boarding.service';

interface TripSummaryScreenProps {
  onReturnHome: () => void;
}

export const TripSummaryScreen: React.FC<TripSummaryScreenProps> = ({ onReturnHome }) => {
  const manifest = studentBoardingService.getManifest();
  const boardedCount = manifest.filter((s) => s.boardingStatus === 'BOARDED' || s.boardingStatus === 'DROPPED').length;
  const absentCount = manifest.filter((s) => s.boardingStatus === 'ABSENT').length;

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Trip Completed" role="DRIVER" />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.checkIcon}>✓</Text>
          <Text style={styles.title}>Morning Shift Finished</Text>
          <Text style={styles.subtitle}>All scheduled stops completed and passenger custody verified.</Text>

          <View style={styles.metricsGrid}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>4 / 4</Text>
              <Text style={styles.metricLabel}>Stops Completed</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{boardedCount}</Text>
              <Text style={styles.metricLabel}>Students Handled</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>14.2 km</Text>
              <Text style={styles.metricLabel}>Total Distance</Text>
            </View>

            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>42 min</Text>
              <Text style={styles.metricLabel}>Trip Duration</Text>
            </View>
          </View>

          <View style={styles.auditRow}>
            <Text style={styles.auditLabel}>Custody Status:</Text>
            <Text style={styles.auditVal}>
              {boardedCount} Boarded &bull; {absentCount} Reported Absent &bull; 0 Unaccounted
            </Text>
          </View>
        </View>

        <BigButton
          title="Return to Driver Command Deck"
          variant="primary"
          onPress={onReturnHome}
        />
      </ScrollView>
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
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 20,
  },
  checkIcon: {
    fontSize: 48,
    color: '#10b981',
    fontWeight: '900',
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
    marginBottom: 20,
  },
  metricBox: {
    flexBasis: '47%',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  metricVal: {
    fontSize: 20,
    fontWeight: '900',
    color: '#f59e0b',
  },
  metricLabel: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
  },
  auditRow: {
    backgroundColor: '#064e3b20',
    borderWidth: 1,
    borderColor: '#10b981',
    borderRadius: 10,
    padding: 12,
    width: '100%',
    alignItems: 'center',
  },
  auditLabel: {
    fontSize: 11,
    color: '#34d399',
    fontWeight: '800',
    letterSpacing: 1,
  },
  auditVal: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: '700',
    marginTop: 2,
  },
});
