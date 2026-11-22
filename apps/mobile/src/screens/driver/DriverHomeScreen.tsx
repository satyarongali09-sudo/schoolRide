import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, SafeAreaView } from 'react-native';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { authService } from '../../services/auth.service';
import { safetyIncidentService } from '../../services/safety-incident.service';
import { studentBoardingService } from '../../services/student-boarding.service';
import type { TripStatus } from '@schoolride/types';

interface DriverHomeScreenProps {
  onStartPreTrip: () => void;
  onBeginTrip: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const DriverHomeScreen: React.FC<DriverHomeScreenProps> = ({
  onStartPreTrip,
  onBeginTrip,
  onLogout,
  onRoleSwitch,
}) => {
  const session = authService.getMobileSession();
  const [tripStatus, setTripStatus] = useState<TripStatus>('SCHEDULED');
  const isPreTripCertified = safetyIncidentService.isChecklistComplete();
  const manifest = studentBoardingService.getManifest();

  const handleStartTripClick = () => {
    if (!isPreTripCertified) {
      Alert.alert(
        'Pre-Trip Safety Inspection Required',
        'Motor Vehicle Regulations require completing the 4-point safety checklist before moving vehicle.',
        [{ text: 'Complete Checklist Now', onPress: onStartPreTrip }]
      );
      return;
    }
    setTripStatus('IN_PROGRESS');
    onBeginTrip();
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Driver Command Deck"
        role="DRIVER"
        onLogout={onLogout}
        onRoleSwitch={onRoleSwitch}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Active Shift Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardBadge}>MORNING SHIFT</Text>
            <View style={[styles.statusTag, tripStatus === 'IN_PROGRESS' ? styles.statusActive : styles.statusScheduled]}>
              <Text style={styles.statusTagText}>{tripStatus}</Text>
            </View>
          </View>

          <Text style={styles.routeName}>{session?.assignedRouteName || 'Route 101 — Jubilee Hills Express'}</Text>
          <Text style={styles.scheduleText}>Scheduled Departure: 07:15 AM &bull; Campus Gate 2 Arrival: 08:00 AM</Text>

          <View style={styles.detailsGrid}>
            <View style={styles.detailBox}>
              <Text style={styles.detailLabel}>Assigned Bus</Text>
              <Text style={styles.detailValue}>{session?.assignedVehicleNumber || 'TS09UA0001'}</Text>
              <Text style={styles.compliancePill}>✓ Fitness & Insurance Valid</Text>
            </View>

            <View style={styles.detailBox}>
              <Text style={styles.detailLabel}>Attendant</Text>
              <Text style={styles.detailValue}>Lakshmi Devi</Text>
              <Text style={styles.detailSub}>+919877770002</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{manifest.length}</Text>
              <Text style={styles.statLabel}>Assigned Students</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>4</Text>
              <Text style={styles.statLabel}>Sequenced Stops</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>14.2 km</Text>
              <Text style={styles.statLabel}>Route Length</Text>
            </View>
          </View>
        </View>

        {/* Safety Inspection Status Banner */}
        <View style={[styles.safetyBanner, isPreTripCertified ? styles.safetyBannerPassed : styles.safetyBannerPending]}>
          <View style={styles.safetyBannerTextCol}>
            <Text style={styles.safetyTitle}>
              {isPreTripCertified ? '✓ Pre-Trip Safety Certified' : '⚠️ Inspection Required'}
            </Text>
            <Text style={styles.safetySubtitle}>
              {isPreTripCertified
                ? 'Brakes, Emergency Exit, First Aid & Fire Extinguisher verified'
                : 'All 4 vehicle safety checks must be verified prior to starting'}
            </Text>
          </View>
          <BigButton
            title={isPreTripCertified ? 'Review' : 'Inspect'}
            variant={isPreTripCertified ? 'secondary' : 'primary'}
            onPress={onStartPreTrip}
          />
        </View>

        {/* Action Controls */}
        <View style={styles.actionSection}>
          <BigButton
            title="Start Morning Route Trip"
            variant="success"
            onPress={handleStartTripClick}
          />

          <BigButton
            title="🚨 Dispatch Cabin SOS Alert"
            variant="danger"
            onPress={() => {
              safetyIncidentService.triggerSos(session?.assignedRouteId || 'trip-1', { lat: 17.4325, lng: 78.4071 });
              Alert.alert('SOS Dispatched', 'Transport Operations Control Centre notified with high priority alert.');
            }}
          />
        </View>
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
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardBadge: {
    color: '#f59e0b',
    fontWeight: '900',
    fontSize: 11,
    letterSpacing: 1,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusScheduled: {
    backgroundColor: '#1e293b',
  },
  statusActive: {
    backgroundColor: '#064e3b',
  },
  statusTagText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  routeName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
  },
  scheduleText: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 16,
  },
  detailsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  detailBox: {
    flex: 1,
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  detailLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '800',
    marginTop: 2,
  },
  detailSub: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  compliancePill: {
    fontSize: 10,
    color: '#34d399',
    fontWeight: '700',
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingVertical: 12,
    borderRadius: 10,
  },
  statItem: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: 18,
    fontWeight: '900',
    color: '#f59e0b',
  },
  statLabel: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#334155',
  },
  safetyBanner: {
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    borderWidth: 1,
  },
  safetyBannerPending: {
    backgroundColor: '#451a03',
    borderColor: '#b45309',
  },
  safetyBannerPassed: {
    backgroundColor: '#064e3b',
    borderColor: '#059669',
  },
  safetyBannerTextCol: {
    flex: 1,
    marginRight: 12,
  },
  safetyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  safetySubtitle: {
    fontSize: 11,
    color: '#cbd5e1',
    marginTop: 2,
  },
  actionSection: {
    marginTop: 8,
  },
});
