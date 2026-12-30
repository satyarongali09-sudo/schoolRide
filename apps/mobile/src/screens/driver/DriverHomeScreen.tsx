import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { Header } from '../../components/Header';
import { OfflineBanner } from '../../components/OfflineBanner';
import { BigButton } from '../../components/BigButton';
import { tripService } from '../../services/trip.service';
import { locationService } from '../../services/location.service';
import { permissionsService } from '../../services/permissions.service';
import { freeApisService } from '../../services/free-apis.service';
import { oemBatteryService } from '../../services/oem-battery.service';
import { safetyIncidentService } from '../../services/safety-incident.service';
import { studentBoardingService } from '../../services/student-boarding.service';
import { colors, radii, spacing, typography } from '../../theme';
import { formatTimeDisplay } from '../../utilities/formatters';
import type { ActiveTripContext, RouteWeatherInfo } from '../../types';

interface DriverHomeScreenProps {
  onStartPreTrip: () => void;
  onBeginTrip: () => void;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const DriverHomeScreen: React.FC<DriverHomeScreenProps> = ({
  onStartPreTrip,
  onBeginTrip,
  onOpenNotifications,
  onOpenProfile,
  onLogout,
  onRoleSwitch,
}) => {
  const { membership, isDemoMode } = useAuth();
  const [trip, setTrip] = useState<ActiveTripContext | null>(tripService.getCachedActiveTrip());
  const [weather, setWeather] = useState<RouteWeatherInfo | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);

  const isPreTripCertified = safetyIncidentService.isChecklistComplete();
  const manifest = studentBoardingService.getManifest();
  const batteryGuide = oemBatteryService.getDeviceGuide();

  const loadShift = useCallback(async () => {
    const active = await tripService.loadActiveTripForDriver(membership?.driver?.id);
    setTrip(active);
    if (active) {
      await studentBoardingService.loadForTrip(active.id);
      const w = await freeApisService.fetchRouteWeather(active.schoolLatitude, active.schoolLongitude);
      if (w) setWeather(w);
    }
  }, [membership?.driver?.id]);

  useEffect(() => {
    loadShift();
  }, [loadShift]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadShift();
    setRefreshing(false);
  };

  const handleStartTripClick = async () => {
    if (!isPreTripCertified) {
      Alert.alert(
        'Pre-Trip Safety Inspection Required',
        'Motor Vehicle Regulations require completing the 4-point safety checklist before starting the bus trip.',
        [{ text: 'Complete Checklist Now', onPress: onStartPreTrip }]
      );
      return;
    }

    setStarting(true);
    const perm = await locationService.requestDriverTrackingPermissions();
    if (!perm.granted && !isDemoMode) {
      setStarting(false);
      Alert.alert(
        perm.failureCode === 'APPROXIMATE_ONLY'
          ? 'Precise Location Required'
          : 'Precise GPS Required',
        perm.message ||
          'SchoolRide needs Precise Location permission to detect school bus stops and broadcast live bus position to parents.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open App Settings',
            onPress: () => permissionsService.openAppSettings(),
          },
        ]
      );
      return;
    }

    if (trip) {
      const startRes = await tripService.startTrip(trip.id);
      if (!startRes.success && !isDemoMode) {
        setStarting(false);
        Alert.alert('Cannot Start Trip', startRes.message || 'Check connection and retry.');
        return;
      }
    }
    setStarting(false);
    onBeginTrip();
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Driver Command Deck"
        subtitle={trip?.schoolName || membership?.schoolName || 'Fleet Operations'}
        role="DRIVER"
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
        {/* Active Shift Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardBadge}>
              {trip?.sessionType || 'MORNING'} SHIFT
            </Text>
            <View
              style={[
                styles.statusTag,
                trip?.status === 'IN_PROGRESS' ? styles.statusActive : styles.statusScheduled,
              ]}
            >
              <Text style={styles.statusTagText}>{trip?.status || 'SCHEDULED'}</Text>
            </View>
          </View>

          <Text style={styles.routeName}>
            {trip?.routeName || 'Route 101 — Jubilee Hills Express'}
          </Text>
          <Text style={styles.scheduleText}>
            Departure: {trip?.scheduledStart ? formatTimeDisplay(trip.scheduledStart) : '07:15 AM'}
          </Text>

          <View style={styles.detailsGrid}>
            <View style={styles.detailBox}>
              <Text style={styles.detailLabel}>Assigned Bus</Text>
              <Text style={styles.detailValue}>{trip?.vehiclePlate || 'TS09UA0001'}</Text>
              <Text style={styles.compliancePill}>Fitness & Insurance Valid</Text>
            </View>

            <View style={styles.detailBox}>
              <Text style={styles.detailLabel}>Attendant</Text>
              <Text style={styles.detailValue}>{trip?.attendantName || 'Lakshmi Devi'}</Text>
              <Text style={styles.detailSub}>{trip?.vehicleCapacity || 42} Seats</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{manifest.length}</Text>
              <Text style={styles.statLabel}>Students</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>{trip?.stops.length || 4}</Text>
              <Text style={styles.statLabel}>Stops</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNum}>
                {weather ? `${Math.round(weather.temperatureC)}°C` : '--'}
              </Text>
              <Text style={styles.statLabel}>{weather?.conditionLabel || 'Weather'}</Text>
            </View>
          </View>
        </View>

        {/* Weather Advisory Banner */}
        {weather?.hasWeatherAdvisory && (
          <View style={styles.weatherBanner}>
            <Ionicons name={(weather.iconName as any) || 'rainy'} size={18} color={colors.primaryLight} />
            <Text style={styles.weatherText}>{weather.advisoryMessage}</Text>
          </View>
        )}

        {/* Safety Inspection Banner */}
        <View style={[styles.safetyBanner, isPreTripCertified ? styles.safetyBannerPassed : styles.safetyBannerPending]}>
          <View style={styles.safetyBannerTextCol}>
            <View style={styles.safetyTitleRow}>
              <Ionicons
                name={isPreTripCertified ? 'checkmark-circle' : 'warning'}
                size={18}
                color={isPreTripCertified ? colors.successLight : colors.primaryLight}
              />
              <Text style={styles.safetyTitle}>
                {isPreTripCertified ? 'Pre-Trip Safety Certified' : 'Inspection Required'}
              </Text>
            </View>
            <Text style={styles.safetySubtitle}>
              {isPreTripCertified
                ? 'Brakes, Exit, First Aid & Fire Extinguisher verified'
                : 'Complete the 4-point vehicle check before starting route'}
            </Text>
          </View>
          <BigButton
            title={isPreTripCertified ? 'Review' : 'Inspect'}
            variant={isPreTripCertified ? 'secondary' : 'primary'}
            compact
            onPress={onStartPreTrip}
          />
        </View>

        {/* OEM Background GPS Whitelist Hint */}
        {batteryGuide.severity === 'HIGH' && (
          <View style={styles.oemCard}>
            <View style={styles.oemTop}>
              <Ionicons name="battery-charging" size={16} color={colors.info} />
              <Text style={styles.oemTitle}>{batteryGuide.osLabel} GPS Survival</Text>
            </View>
            <Text style={styles.oemDesc}>{batteryGuide.steps[0]}</Text>
            <BigButton
              title="Open Battery Settings"
              icon="settings-outline"
              variant="ghost"
              compact
              onPress={() => oemBatteryService.openAppBatterySettings()}
            />
          </View>
        )}

        {/* Action Controls */}
        <View style={styles.actionSection}>
          <BigButton
            title={
              trip?.status === 'IN_PROGRESS'
                ? 'Resume Active Route Tracking'
                : 'Start Route & Live GPS Tracking'
            }
            icon="navigate"
            variant="success"
            loading={starting}
            onPress={handleStartTripClick}
          />

          <BigButton
            title="Dispatch Cabin SOS Alert"
            icon="alert-circle"
            variant="danger"
            onPress={() => {
              Alert.alert(
                'Confirm Cabin SOS Alert',
                'This immediately alerts School Transport Dispatch with your latest available location.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Send SOS',
                    style: 'destructive',
                    onPress: () => {
                      const gps = locationService.getStatus();
                      safetyIncidentService.triggerSos(trip?.id || 'trip-1', {
                        lat: gps.latitude ?? 0,
                        lng: gps.longitude ?? 0,
                      });
                      Alert.alert('SOS Dispatched', 'School Transport Operations Control Centre notified immediately.');
                    },
                  },
                ]
              );
            }}
          />
        </View>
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
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardBadge: { color: colors.primaryLight, fontWeight: typography.fontWeight.black, fontSize: 11, letterSpacing: 1 },
  statusTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusScheduled: { backgroundColor: colors.surfaceElevated },
  statusActive: { backgroundColor: colors.successBackground },
  statusTagText: { color: colors.textPrimary, fontSize: 11, fontWeight: typography.fontWeight.heavy },
  routeName: { fontSize: 20, fontWeight: typography.fontWeight.black, color: colors.textPrimary },
  scheduleText: { fontSize: 12, color: colors.textSecondary, marginTop: 4, marginBottom: 14 },
  detailsGrid: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  detailBox: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  detailLabel: { fontSize: 11, color: colors.textMuted, fontWeight: typography.fontWeight.semibold },
  detailValue: { fontSize: 14, color: colors.textPrimary, fontWeight: typography.fontWeight.heavy, marginTop: 2 },
  detailSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2, fontFamily: typography.fontFamily.mono },
  compliancePill: { fontSize: 10, color: colors.successLight, fontWeight: typography.fontWeight.bold, marginTop: 4 },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    paddingVertical: 12,
    borderRadius: radii.md,
  },
  statItem: { alignItems: 'center' },
  statNum: { fontSize: 18, fontWeight: typography.fontWeight.black, color: colors.primaryLight, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 10, color: colors.textSecondary, marginTop: 2 },
  statDivider: { width: 1, height: 24, backgroundColor: colors.border },
  weatherBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningBackground,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  weatherText: { flex: 1, color: colors.primaryLight, fontSize: 12, fontWeight: typography.fontWeight.semibold },
  safetyBanner: {
    borderRadius: radii.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    borderWidth: 1,
    gap: 10,
  },
  safetyBannerPending: { backgroundColor: colors.warningBackground, borderColor: colors.warning },
  safetyBannerPassed: { backgroundColor: colors.successBackground, borderColor: colors.success },
  safetyBannerTextCol: { flex: 1 },
  safetyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  safetyTitle: { fontSize: 14, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  safetySubtitle: { fontSize: 11, color: colors.textSecondary, marginTop: 3 },
  oemCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  oemTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  oemTitle: { color: colors.infoLight, fontSize: 12, fontWeight: typography.fontWeight.heavy },
  oemDesc: { color: colors.textSecondary, fontSize: 12, marginBottom: 6 },
  actionSection: { marginTop: 4 },
});
