import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { Header } from '../../components/Header';
import { OfflineBanner } from '../../components/OfflineBanner';
import { BigButton } from '../../components/BigButton';
import { DrivingLockoutOverlay } from '../../components/DrivingLockoutOverlay';
import { SchoolBusLiveMap } from '../../components/SchoolBusLiveMap';
import { DriverIncidentModal } from './DriverIncidentModal';
import { usePreferencesStore } from '../../stores/usePreferencesStore';
import { classifyLocationFailure, locationService } from '../../services/location.service';
import { permissionsService } from '../../services/permissions.service';
import { telemetryService } from '../../services/telemetry.service';
import { tripService } from '../../services/trip.service';
import { freeApisService } from '../../services/free-apis.service';
import { safetyIncidentService } from '../../services/safety-incident.service';
import { studentBoardingService } from '../../services/student-boarding.service';
import { DEMO_STOPS, DEMO_TRIP_ID } from '../../services/demo-bus.service';
import { colors, radii, spacing, typography } from '../../theme';
import { formatSqlTime } from '../../utilities/formatters';
import type {
  GPSFailureCode,
  GPSStatus,
  LatLng,
  RouteStopInfo,
  StopArrivalStatus,
  TripStopArrival,
} from '../../types';

interface ActiveTripScreenProps {
  onCompleteTrip: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const ActiveTripScreen: React.FC<ActiveTripScreenProps> = ({
  onCompleteTrip,
  onLogout,
  onRoleSwitch,
}) => {
  const { isDemoMode } = useAuth();
  const cachedTrip = tripService.getCachedActiveTrip();
  const tripId = cachedTrip?.id || DEMO_TRIP_ID;
  const stops: RouteStopInfo[] = cachedTrip?.stops?.length ? cachedTrip.stops : DEMO_STOPS;

  const [gpsStatus, setGpsStatus] = useState<GPSStatus>(locationService.getStatus());
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsFailureCode, setGpsFailureCode] = useState<GPSFailureCode | null>(null);
  const [gpsSettingsTarget, setGpsSettingsTarget] = useState<'LOCATION_SETTINGS' | 'APP_SETTINGS'>('LOCATION_SETTINGS');
  const [retryingGps, setRetryingGps] = useState(false);
  const [polyline, setPolyline] = useState<LatLng[]>([]);
  const [stopArrivals, setStopArrivals] = useState<Record<string, TripStopArrival>>(
    cachedTrip?.stopArrivals || {}
  );
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [simulatingRoute, setSimulatingRoute] = useState(false);
  const [incidentVisible, setIncidentVisible] = useState(false);
  const spokenAudioCues = usePreferencesStore((s) => s.spokenAudioCues);
  const setSpokenAudioCues = usePreferencesStore((s) => s.setSpokenAudioCues);

  const stopsRef = useRef(stops);
  stopsRef.current = stops;

  const applyTrackingResult = useCallback(
    (res: {
      mode: 'HARDWARE_FGS' | 'SIMULATED' | 'UNAVAILABLE';
      error?: string;
      failureCode?: GPSFailureCode;
      settingsTarget?: 'LOCATION_SETTINGS' | 'APP_SETTINGS';
    }) => {
      if (res.mode === 'UNAVAILABLE') {
        const classified = classifyLocationFailure(res.error);
        setGpsFailureCode(res.failureCode || classified.failureCode);
        setGpsSettingsTarget(res.settingsTarget || classified.settingsTarget);
        setGpsError(res.error || classified.message);
      } else {
        setGpsError(null);
        setGpsFailureCode(null);
      }
    },
    []
  );

  const handleRetryGps = useCallback(async () => {
    setRetryingGps(true);
    try {
      const res = await locationService.recheckOrRetryTracking(tripId, stopsRef.current);
      applyTrackingResult(res);
    } finally {
      setRetryingGps(false);
    }
  }, [tripId, applyTrackingResult]);

  useEffect(() => {
    let mounted = true;
    telemetryService.prewarmChannel(tripId);

    freeApisService
      .fetchOsrmRoute(stops.map((s) => ({ latitude: s.latitude, longitude: s.longitude })))
      .then((res) => {
        if (mounted) setPolyline(res.coordinates);
      });

    locationService.startTracking(tripId, stops).then((res) => {
      if (!mounted) return;
      applyTrackingResult(res);
    });

    const unsubLoc = locationService.subscribe((status) => {
      if (!mounted) return;
      setGpsStatus(status);
      if (status.isTracking && status.lastFixTime && !status.isStale) {
        setGpsError(null);
        setGpsFailureCode(null);
      } else if (status.failureMessage) {
        setGpsError(status.failureMessage);
        setGpsFailureCode(status.failureCode || null);
      }
      telemetryService.recordPoint(status, tripId);
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && mounted) {
        locationService.recheckOrRetryTracking(tripId, stopsRef.current).then((res) => {
          if (mounted) applyTrackingResult(res);
        });
      }
    });

    const unsubGeo = locationService.subscribeGeofence((transition) => {
      if (!mounted) return;
      setStopArrivals((prev) => ({
        ...prev,
        [transition.stop.id]: {
          routeStopId: transition.stop.id,
          status: transition.status,
          reachedAt: new Date().toISOString(),
        },
      }));
      tripService.recordStopEvent(tripId, transition.stop, transition.status, {
        latitude: transition.stop.latitude,
        longitude: transition.stop.longitude,
      });
      if (transition.status === 'ARRIVED') {
        const idx = stopsRef.current.findIndex((s) => s.id === transition.stop.id);
        if (idx >= 0 && idx + 1 < stopsRef.current.length) {
          setCurrentStopIndex(idx + 1);
        }
      }
    });

    return () => {
      mounted = false;
      appStateSub.remove();
      unsubLoc();
      unsubGeo();
      telemetryService.flush(tripId, locationService.getStatus().batteryPct).catch(() => {});
      telemetryService.releaseTripChannel(tripId);
      locationService.stopTracking();
    };
  }, [tripId, applyTrackingResult]);

  const handleManualStopArrive = async (stop: RouteStopInfo, idx: number) => {
    const status: StopArrivalStatus = 'ARRIVED';
    setStopArrivals((prev) => ({
      ...prev,
      [stop.id]: {
        routeStopId: stop.id,
        status,
        reachedAt: new Date().toISOString(),
      },
    }));

    await tripService.recordStopEvent(tripId, stop, 'ARRIVED', {
      latitude: gpsStatus.latitude ?? stop.latitude,
      longitude: gpsStatus.longitude ?? stop.longitude,
    });

    if (idx < stops.length - 1) {
      setCurrentStopIndex(idx + 1);
    } else {
      handleAttemptCompleteTrip();
    }
  };

  const handleToggleRouteSimulation = () => {
    if (simulatingRoute) {
      locationService.setSimulatedSpeed(0);
      setSimulatingRoute(false);
    } else {
      const path =
        polyline.length >= 2
          ? polyline
          : stops.map((s) => ({ latitude: s.latitude, longitude: s.longitude }));
      locationService.startSimulatedDrive(path, 26);
      setSimulatingRoute(true);
    }
  };

  const handleAttemptCompleteTrip = () => {
    const pendingStudents = studentBoardingService.getUnresolvedCount();
    if (pendingStudents > 0) {
      Alert.alert(
        'Unresolved Students on Roster',
        `${pendingStudents} student(s) are still marked PENDING. Have the Bus Attendant mark all students Boarded/Dropped/Absent before closing the trip.`,
        [
          { text: 'Wait for Attendant', style: 'cancel' },
          ...(isDemoMode
            ? [
                {
                  text: 'Auto-Resolve in Demo & Finish',
                  onPress: () => {
                    studentBoardingService.getManifest().forEach((s) => {
                      if (s.boardingStatus === 'PENDING') {
                        studentBoardingService.confirmDropOff(s.id, s.stopId);
                      }
                    });
                    onCompleteTrip();
                  },
                },
              ]
            : []),
        ]
      );
      return;
    }

    Alert.alert('Complete Trip?', 'Confirm all students have exited safely at campus.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Complete Trip', onPress: onCompleteTrip },
    ]);
  };

  const handleSos = () => {
    safetyIncidentService.triggerSos(tripId, {
      lat: gpsStatus.latitude ?? stops[0]?.latitude ?? 0,
      lng: gpsStatus.longitude ?? stops[0]?.longitude ?? 0,
    });
    Alert.alert('SOS DISPATCHED', 'School Transport Operations Control Centre alerted with live GPS.');
  };

  const isLockoutActive = locationService.isTouchLockoutActive();
  const nextStop = stops[currentStopIndex] || stops[stops.length - 1];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Active Route Tracking"
        subtitle={cachedTrip?.routeName || 'Route 101 — Jubilee Hills Express'}
        role="DRIVER"
        isDemoMode={isDemoMode}
        onLogout={onLogout}
        onRoleSwitch={onRoleSwitch}
      />
      <OfflineBanner />

      {gpsError && (
        <View style={styles.gpsRecoveryCard} accessibilityRole="alert">
          <View style={styles.gpsRecoveryHeader}>
            <Ionicons name="warning" size={18} color={colors.dangerLight} />
            <Text style={styles.gpsRecoveryTitle}>
              {gpsFailureCode === 'HIGH_ACCURACY_SETTINGS_NEEDED'
                ? 'Google Location Accuracy Disabled'
                : gpsFailureCode === 'LOCATION_SERVICES_DISABLED'
                  ? 'Device Location Turned Off'
                  : gpsFailureCode === 'APPROXIMATE_ONLY'
                    ? 'Precise Location Required'
                    : gpsFailureCode === 'PERMISSION_DENIED'
                      ? 'Location Permission Denied'
                      : 'GPS Signal Unavailable'}
            </Text>
          </View>
          <Text style={styles.gpsErrorText}>{gpsError}</Text>
          <View style={styles.gpsRecoveryActions}>
            <View style={styles.flex}>
              <BigButton
                title={
                  gpsSettingsTarget === 'APP_SETTINGS'
                    ? 'Open App Settings'
                    : 'Location Settings'
                }
                icon="settings-outline"
                variant="secondary"
                compact
                onPress={() =>
                  gpsSettingsTarget === 'APP_SETTINGS'
                    ? permissionsService.openAppSettings()
                    : permissionsService.openLocationSettings()
                }
              />
            </View>
            <View style={styles.flex}>
              <BigButton
                title="Retry GPS"
                icon="refresh"
                variant="primary"
                compact
                loading={retryingGps}
                onPress={handleRetryGps}
              />
            </View>
          </View>
        </View>
      )}

      {!gpsError &&
        gpsStatus.isTracking &&
        !gpsStatus.isStale &&
        (gpsStatus.accuracyMeters ?? 0) > 65 && (
          <View style={styles.weakGpsBanner} accessibilityRole="alert">
            <Ionicons name="radio-outline" size={16} color={colors.primaryContainerInk} />
            <Text style={styles.weakGpsText}>
              Weak GPS Signal (±{Math.round(gpsStatus.accuracyMeters ?? 0)}m) — Move to an open-sky view for sharper stop detection.
            </Text>
          </View>
        )}

      {isLockoutActive && (
        <DrivingLockoutOverlay
          speedKmh={gpsStatus.speedKmh}
          nextStopName={nextStop?.stopName}
          onSosTrigger={handleSos}
          isSimulated={simulatingRoute}
          onPauseSimulation={handleToggleRouteSimulation}
        />
      )}

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Embedded Live Route Map */}
        <SchoolBusLiveMap
          height={230}
          stops={stops}
          routePolyline={polyline}
          busLocation={
            gpsStatus.latitude && gpsStatus.longitude
              ? {
                  latitude: gpsStatus.latitude,
                  longitude: gpsStatus.longitude,
                  speedKmh: gpsStatus.speedKmh,
                  heading: gpsStatus.heading ?? 0,
                  accuracyMeters: gpsStatus.accuracyMeters ?? 5,
                  batteryPct: gpsStatus.batteryPct,
                  deviceTimestamp: gpsStatus.lastFixTime || new Date().toISOString(),
                }
              : null
          }
          stopArrivals={stopArrivals}
          highlightedStopId={nextStop?.id}
        />

        {/* Speedometer & QA Simulator Controls */}
        <View style={styles.hudCard}>
          <View style={styles.hudTopRow}>
            <View>
              <Text style={styles.hudLabel}>CABIN SPEEDOMETER</Text>
              <View style={styles.speedRow}>
                <Text style={styles.speedVal}>{Math.round(gpsStatus.speedKmh)}</Text>
                <Text style={styles.speedUnit}>KM/H</Text>
              </View>
            </View>

            <View style={styles.lockoutBadge}>
              <View style={[styles.lockRow, gpsStatus.speedKmh <= 15 && styles.lockRowUnlocked]}>
                <Ionicons
                  name={gpsStatus.speedKmh > 15 ? 'lock-closed' : 'lock-open'}
                  size={13}
                  color={gpsStatus.speedKmh > 15 ? colors.dangerLight : colors.successLight}
                />
                <Text
                  style={[
                    styles.lockoutBadgeText,
                    { color: gpsStatus.speedKmh > 15 ? colors.dangerLight : colors.successLight },
                  ]}
                >
                  {gpsStatus.speedKmh > 15 ? 'LOCKED (>15)' : 'TOUCH UNLOCKED (<15)'}
                </Text>
              </View>
              <Text style={styles.lockoutLimit}>
                Mode: {gpsStatus.samplingMode || 'CRUISING'}
              </Text>
            </View>
          </View>

          <View style={styles.speedSimWrap}>
            <BigButton
              title={simulatingRoute ? 'Pause Sim (0 km/h)' : 'Simulate Route Drive'}
              icon={simulatingRoute ? 'pause' : 'play'}
              variant={simulatingRoute ? 'secondary' : 'primary'}
              compact
              onPress={handleToggleRouteSimulation}
            />
            <View style={styles.speedSecondaryRow}>
              <View style={styles.flex}>
                <BigButton
                  title="Stop (0)"
                  variant="secondary"
                  compact
                  onPress={() => {
                    setSimulatingRoute(false);
                    locationService.setSimulatedSpeed(0);
                  }}
                />
              </View>
              <View style={styles.flex}>
                <BigButton
                  title={spokenAudioCues ? 'Voice On' : 'Voice Off'}
                  icon={spokenAudioCues ? 'volume-high' : 'volume-mute'}
                  variant="ghost"
                  compact
                  onPress={() => setSpokenAudioCues(!spokenAudioCues)}
                />
              </View>
            </View>
          </View>
        </View>

        {/* Next Stop Card */}
        {nextStop && (
          <View style={styles.nextStopCard}>
            <Text style={styles.nextStopBadge}>NEXT SCHEDULED STOP #{nextStop.sequenceIndex}</Text>
            <Text style={styles.nextStopName}>{nextStop.stopName}</Text>
            <Text style={styles.nextStopTime}>
              Planned: {formatSqlTime(nextStop.plannedArrivalTime)}
            </Text>
            <BigButton
              title={`Confirm Arrived at ${nextStop.stopName}`}
              icon="checkmark-circle"
              variant="success"
              onPress={() => handleManualStopArrive(nextStop, currentStopIndex)}
            />
          </View>
        )}

        {/* Stop List */}
        <View style={styles.stopsCard}>
          <Text style={styles.stopsHeader}>Route Stops & Geofence Status</Text>
          {stops.map((stop, index) => {
            const arrival = stopArrivals[stop.id];
            const isDone = arrival?.status === 'ARRIVED' || arrival?.status === 'DEPARTED';
            const isCurrent = index === currentStopIndex;

            return (
              <View
                key={stop.id}
                style={[styles.stopRow, isCurrent && styles.stopRowCurrent, isDone && styles.stopRowDone]}
              >
                <View style={[styles.stopSeqCircle, isDone && styles.circleDone, isCurrent && styles.circleCurrent]}>
                  <Text style={[styles.seqText, isDone && { color: colors.textOnSolid }]}>
                    {isDone ? '✓' : stop.sequenceIndex}
                  </Text>
                </View>
                <View style={styles.stopInfo}>
                  <Text style={styles.stopNameText}>{stop.stopName}</Text>
                  <Text style={styles.stopEtaText}>Planned {formatSqlTime(stop.plannedArrivalTime)}</Text>
                </View>
                <Text style={[styles.stopStatusTag, isDone && styles.tagDone, isCurrent && styles.tagCurrent]}>
                  {arrival?.status || (isCurrent ? 'NEXT' : 'UPCOMING')}
                </Text>
              </View>
            );
          })}
        </View>

        <BigButton
          title="Complete & Archive Trip"
          icon="flag"
          variant="success"
          onPress={handleAttemptCompleteTrip}
        />
        <View style={styles.bottomActionsRow}>
          <View style={styles.flex}>
            <BigButton
              title="Breakdown"
              icon="construct"
              variant="secondary"
              compact
              onPress={() => setIncidentVisible(true)}
            />
          </View>
          <View style={styles.flex}>
            <BigButton
              title="Cabin SOS"
              icon="alert-circle"
              variant="danger"
              compact
              onPress={handleSos}
            />
          </View>
        </View>
      </ScrollView>

      <DriverIncidentModal
        visible={incidentVisible}
        tripId={tripId}
        onClose={() => setIncidentVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  gpsRecoveryCard: {
    backgroundColor: colors.dangerBackground,
    borderBottomWidth: 1,
    borderBottomColor: colors.danger,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: 6,
  },
  gpsRecoveryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsRecoveryTitle: {
    color: colors.dangerLight,
    fontSize: 14,
    fontWeight: typography.fontWeight.black,
  },
  gpsRecoveryActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  gpsErrorText: { color: colors.dangerLight, fontSize: 12, lineHeight: 17, fontWeight: typography.fontWeight.semibold },
  weakGpsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningBackground,
    borderBottomWidth: 1,
    borderBottomColor: colors.warning,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  weakGpsText: {
    flex: 1,
    color: colors.primaryContainerInk,
    fontSize: 12,
    fontWeight: typography.fontWeight.semibold,
  },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge },
  hudCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hudTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hudLabel: { fontSize: 10, fontWeight: typography.fontWeight.heavy, color: colors.textMuted, letterSpacing: 1 },
  speedRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  flex: { flex: 1 },
  speedVal: { fontSize: 44, fontWeight: typography.fontWeight.black, color: colors.primaryDark, fontVariant: ['tabular-nums'] },
  speedUnit: { fontSize: 13, fontWeight: typography.fontWeight.heavy, color: colors.textSecondary },
  lockoutBadge: { alignItems: 'flex-end' },
  lockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.dangerBackground,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  lockRowUnlocked: {
    backgroundColor: colors.successBackground,
  },
  lockoutBadgeText: { fontSize: 11, fontWeight: typography.fontWeight.black },
  bottomActionsRow: { flexDirection: 'row', gap: spacing.sm },
  lockoutLimit: { fontSize: 10, color: colors.textMuted, marginTop: 4 },
  speedSimWrap: {
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  speedSecondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  nextStopCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  nextStopBadge: { fontSize: 11, fontWeight: typography.fontWeight.black, color: colors.primaryLight, letterSpacing: 0.8, marginBottom: 4 },
  nextStopName: { fontSize: 20, fontWeight: typography.fontWeight.black, color: colors.textPrimary },
  nextStopTime: { fontSize: 12, color: colors.textSecondary, marginTop: 4, marginBottom: 10, fontFamily: typography.fontFamily.mono },
  stopsCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stopsHeader: { fontSize: 12, fontWeight: typography.fontWeight.heavy, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 },
  stopRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  stopRowCurrent: { backgroundColor: colors.primarySoft, borderRadius: 8, paddingHorizontal: 8 },
  stopRowDone: { opacity: 0.65 },
  stopSeqCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceHighlight, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  circleDone: { backgroundColor: colors.success },
  circleCurrent: { backgroundColor: colors.primary },
  seqText: { fontSize: 11, fontWeight: typography.fontWeight.black, color: colors.textInverse },
  stopInfo: { flex: 1 },
  stopNameText: { fontSize: 14, fontWeight: typography.fontWeight.bold, color: colors.textPrimary },
  stopEtaText: { fontSize: 11, color: colors.textMuted, fontFamily: typography.fontFamily.mono },
  stopStatusTag: { fontSize: 10, fontWeight: typography.fontWeight.heavy, color: colors.textSecondary },
  tagDone: { color: colors.successLight },
  tagCurrent: { color: colors.primaryLight },
});
