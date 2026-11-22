import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, SafeAreaView } from 'react-native';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { DrivingLockoutOverlay } from '../../components/DrivingLockoutOverlay';
import { locationService } from '../../services/location.service';
import { telemetryService } from '../../services/telemetry.service';
import { safetyIncidentService } from '../../services/safety-incident.service';
import type { GPSStatus } from '../../types';

interface ActiveTripScreenProps {
  onCompleteTrip: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

const STOPS = [
  { id: 'st-1', name: 'Road No. 10 Junction', eta: '07:15', status: 'COMPLETED' },
  { id: 'st-2', name: 'Journalist Colony', eta: '07:25', status: 'NEXT' },
  { id: 'st-3', name: 'Road No. 36 Circle', eta: '07:38', status: 'PENDING' },
  { id: 'st-4', name: 'DPS Madhapur Campus Gate 2', eta: '08:00', status: 'PENDING' },
];

export const ActiveTripScreen: React.FC<ActiveTripScreenProps> = ({
  onCompleteTrip,
  onLogout,
  onRoleSwitch,
}) => {
  const [gpsStatus, setGpsStatus] = useState<GPSStatus>(locationService.getStatus());
  const [currentStopIndex, setCurrentStopIndex] = useState(1); // 0-based; index 1 is next
  const tripId = 'trip-active-001';

  useEffect(() => {
    // Start continuous Android foreground service tracking
    locationService.startTracking(tripId);

    const unsub = locationService.subscribe((status) => {
      setGpsStatus(status);
      telemetryService.recordPoint(status, tripId);
    });

    return () => {
      unsub();
      locationService.stopTracking();
    };
  }, []);

  const handleNextStop = () => {
    if (currentStopIndex < STOPS.length - 1) {
      setCurrentStopIndex((prev) => prev + 1);
    } else {
      Alert.alert('Final Stop Reached', 'Arrived at DPS Madhapur Campus Gate 2. Complete morning trip?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Complete Trip', onPress: onCompleteTrip },
      ]);
    }
  };

  const handleSos = () => {
    safetyIncidentService.triggerSos(tripId, {
      lat: gpsStatus.latitude || 17.4325,
      lng: gpsStatus.longitude || 78.4071,
    });
    Alert.alert('🚨 SOS DISPATCHED', 'Control Centre alerted with GPS coordinates.');
  };

  const isLockoutActive = locationService.isTouchLockoutActive();
  const nextStop = STOPS[currentStopIndex];

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Active Morning Trip"
        role="DRIVER"
        onLogout={onLogout}
        onRoleSwitch={onRoleSwitch}
      />

      {/* Driver Safety Feature: Driving Lockout Overlay (> 15 km/h) */}
      {isLockoutActive && (
        <DrivingLockoutOverlay
          speedKmh={gpsStatus.speedKmh}
          nextStopName={nextStop?.name}
          onSosTrigger={handleSos}
        />
      )}

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Speedometer & Live HUD */}
        <View style={styles.hudCard}>
          <View style={styles.hudTopRow}>
            <View>
              <Text style={styles.hudLabel}>LIVE CABIN SPEEDOMETER</Text>
              <View style={styles.speedRow}>
                <Text style={styles.speedVal}>{Math.round(gpsStatus.speedKmh)}</Text>
                <Text style={styles.speedUnit}>KM/H</Text>
              </View>
            </View>

            <View style={styles.lockoutBadge}>
              <Text style={styles.lockoutBadgeText}>
                {gpsStatus.speedKmh > 15 ? '🔒 TOUCH LOCKED' : '🔓 TOUCH UNLOCKED'}
              </Text>
              <Text style={styles.lockoutLimit}>Limit: 15 km/h</Text>
            </View>
          </View>

          {/* Test Speed Toggle Controls (Simulate stationary vs driving) */}
          <View style={styles.speedSimRow}>
            <Text style={styles.simLabel}>Speed Sim:</Text>
            <BigButton
              title="Stop (0 km/h)"
              variant="secondary"
              onPress={() => locationService.setSimulatedSpeed(0)}
            />
            <BigButton
              title="Drive (25 km/h)"
              variant="primary"
              onPress={() => locationService.setSimulatedSpeed(25)}
            />
          </View>
        </View>

        {/* Current Next Stop Card */}
        <View style={styles.nextStopCard}>
          <Text style={styles.nextStopBadge}>NEXT SCHEDULED STOP</Text>
          <Text style={styles.nextStopName}>{nextStop?.name}</Text>
          <View style={styles.nextStopDetails}>
            <Text style={styles.nextStopTime}>Planned Arrival: {nextStop?.eta} AM</Text>
            <Text style={styles.nextStopDist}>&bull; Approx 450m away</Text>
          </View>
          <BigButton
            title={`Arrive at ${nextStop?.name}`}
            variant="primary"
            onPress={handleNextStop}
          />
        </View>

        {/* Sequenced Stops Progression */}
        <View style={styles.stopsCard}>
          <Text style={styles.stopsHeader}>Route Corridor Progression</Text>
          {STOPS.map((stop, index) => {
            const isDone = index < currentStopIndex;
            const isCurrent = index === currentStopIndex;

            return (
              <View
                key={stop.id}
                style={[
                  styles.stopRow,
                  isCurrent && styles.stopRowCurrent,
                  isDone && styles.stopRowDone,
                ]}
              >
                <View style={[styles.stopSeqCircle, isDone && styles.circleDone, isCurrent && styles.circleCurrent]}>
                  <Text style={styles.seqText}>{isDone ? '✓' : index + 1}</Text>
                </View>
                <View style={styles.stopInfo}>
                  <Text style={[styles.stopNameText, isCurrent && styles.stopNameCurrent]}>{stop.name}</Text>
                  <Text style={styles.stopEtaText}>ETA: {stop.eta} AM</Text>
                </View>
                <Text style={[styles.stopStatusTag, isDone && styles.tagDone, isCurrent && styles.tagCurrent]}>
                  {isDone ? 'DEPARTED' : isCurrent ? 'APPROACHING' : 'UPCOMING'}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.bottomActions}>
          <BigButton
            title="Complete & Archive Trip"
            variant="secondary"
            onPress={onCompleteTrip}
          />
          <BigButton
            title="🚨 Cabin Emergency SOS"
            variant="danger"
            onPress={handleSos}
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
  hudCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  hudTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hudLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1,
  },
  speedRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  speedVal: {
    fontSize: 48,
    fontWeight: '900',
    color: '#f59e0b',
  },
  speedUnit: {
    fontSize: 14,
    fontWeight: '800',
    color: '#94a3b8',
  },
  lockoutBadge: {
    alignItems: 'flex-end',
  },
  lockoutBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#ffffff',
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  lockoutLimit: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  speedSimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  simLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  nextStopCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#f59e0b',
    marginBottom: 16,
  },
  nextStopBadge: {
    fontSize: 11,
    fontWeight: '900',
    color: '#f59e0b',
    letterSpacing: 1,
    marginBottom: 4,
  },
  nextStopName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
  },
  nextStopDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 12,
  },
  nextStopTime: {
    fontSize: 12,
    color: '#cbd5e1',
    fontFamily: 'monospace',
  },
  nextStopDist: {
    fontSize: 12,
    color: '#94a3b8',
  },
  stopsCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  stopsHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  stopRowCurrent: {
    backgroundColor: '#1e293b50',
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  stopRowDone: {
    opacity: 0.5,
  },
  stopSeqCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  circleDone: {
    backgroundColor: '#10b981',
  },
  circleCurrent: {
    backgroundColor: '#f59e0b',
  },
  seqText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#090d16',
  },
  stopInfo: {
    flex: 1,
  },
  stopNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  stopNameCurrent: {
    color: '#ffffff',
    fontWeight: '900',
  },
  stopEtaText: {
    fontSize: 11,
    color: '#64748b',
    fontFamily: 'monospace',
  },
  stopStatusTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
  },
  tagDone: {
    color: '#10b981',
  },
  tagCurrent: {
    color: '#f59e0b',
  },
  bottomActions: {
    marginTop: 8,
  },
});
