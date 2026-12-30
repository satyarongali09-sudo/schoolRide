/**
 * SchoolRide Parent Home Dashboard
 * Designed for 2-second clarity: multi-child pill switcher, big live status headline,
 * 1-tap Live Map button, visual reached-stops strip, and 2 simple quick actions.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../stores/usePreferencesStore';
import { parentService } from '../../services/parent.service';
import { freeApisService } from '../../services/free-apis.service';
import { demoBusService } from '../../services/demo-bus.service';
import { Header } from '../../components/Header';
import { OfflineBanner } from '../../components/OfflineBanner';
import { BigButton } from '../../components/BigButton';
import { TelemetryStatusPill } from '../../components/TelemetryStatusPill';
import { colors, spacing, radii, typography, layout } from '../../theme';
import { computeTelemetryHealth, estimateEtaMinutes, haversineDistanceMeters } from '../../utilities/geo';
import { formatSqlTime, formatRelativeLastSeen } from '../../utilities/formatters';
import type { ParentChildView, RouteAirQualityInfo, RouteWeatherInfo } from '../../types';

interface ParentHomeScreenProps {
  onOpenLiveMap: (studentId: string) => void;
  onOpenAbsence: (studentId: string) => void;
  onOpenHandoverPin: (studentId: string) => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const ParentHomeScreen: React.FC<ParentHomeScreenProps> = ({
  onOpenLiveMap,
  onOpenAbsence,
  onOpenHandoverPin,
  onOpenNotifications,
  onOpenProfile,
  onLogout,
  onRoleSwitch,
}) => {
  const { user, membership, hasMultipleRoles, isDemoMode } = useAuth();
  const { t } = useTranslation();
  const [children, setChildren] = useState<ParentChildView[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [weather, setWeather] = useState<RouteWeatherInfo | null>(null);
  const [airQuality, setAirQuality] = useState<RouteAirQualityInfo | null>(null);
  const [activePin, setActivePin] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [, setHealthTick] = useState(0);

  const loadChildren = useCallback(async () => {
    if (!user) return;
    const rows = await parentService.getMyChildren(user.id);
    setChildren(rows);

    const first = rows[0];
    if (first?.schoolLatitude && first?.schoolLongitude) {
      const [w, aqi] = await Promise.all([
        freeApisService.fetchRouteWeather(first.schoolLatitude, first.schoolLongitude),
        freeApisService.fetchRouteAirQuality(first.schoolLatitude, first.schoolLongitude),
      ]);
      if (w) setWeather(w);
      if (aqi) setAirQuality(aqi);
    }
  }, [user]);

  useEffect(() => {
    loadChildren();
  }, [loadChildren]);

  const activeChild = children[selectedIndex] || children[0] || null;
  const activeTripId = activeChild?.activeTrip?.id;

  useEffect(() => {
    let active = true;
    if (!activeChild?.studentId) {
      setActivePin(null);
      return;
    }
    parentService.getHandoverPins(activeChild.studentId).then((pins) => {
      if (!active) return;
      const pending = pins.find((p) => p.status === 'PENDING' && p.pin);
      setActivePin(pending?.pin ?? null);
    });
    return () => {
      active = false;
    };
  }, [activeChild?.studentId]);

  useEffect(() => {
    if (!activeTripId) return;
    return parentService.subscribeToTripRealtime(activeTripId, {
      onLocation: (fix) => {
        setChildren((prev) =>
          prev.map((c) =>
            c.activeTrip?.id === activeTripId
              ? { ...c, activeTrip: { ...c.activeTrip, liveLocation: fix } }
              : c
          )
        );
      },
      onStopUpdate: (routeStopId, status, resolvedAddress) => {
        setChildren((prev) =>
          prev.map((c) =>
            c.activeTrip?.id === activeTripId
              ? {
                  ...c,
                  activeTrip: {
                    ...c.activeTrip,
                    stopArrivals: {
                      ...c.activeTrip.stopArrivals,
                      [routeStopId]: {
                        routeStopId,
                        status,
                        reachedAt: new Date().toISOString(),
                        resolvedAddress,
                      },
                    },
                  },
                }
              : c
          )
        );
      },
      onRefreshRequired: () => {
        if (isDemoMode) {
          setChildren(demoBusService.getParentChildren());
        } else {
          loadChildren();
        }
      },
    });
  }, [activeTripId, isDemoMode, loadChildren]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadChildren();
    setRefreshing(false);
  };

  const trip = activeChild?.activeTrip;
  const liveLoc = trip?.liveLocation;

  useEffect(() => {
    if (trip?.status !== 'IN_PROGRESS') return;
    const timer = setInterval(() => setHealthTick((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, [trip?.status]);
  const health =
    trip?.status === 'IN_PROGRESS'
      ? computeTelemetryHealth(liveLoc?.deviceTimestamp)
      : 'STANDBY';
  const isFreshGps = health === 'LIVE' || health === 'DELAYED';
  const isStaleGps = health === 'STALE' || health === 'LOST';
  const lastSeenLabel = liveLoc?.deviceTimestamp ? formatRelativeLastSeen(liveLoc.deviceTimestamp) : null;

  let etaMinutes: number | null = null;
  if (
    trip?.status === 'IN_PROGRESS' &&
    isFreshGps &&
    liveLoc &&
    activeChild?.assignedStopLat &&
    activeChild?.assignedStopLng
  ) {
    const dist = haversineDistanceMeters(
      { latitude: liveLoc.latitude, longitude: liveLoc.longitude },
      { latitude: activeChild.assignedStopLat, longitude: activeChild.assignedStopLng }
    );
    etaMinutes = estimateEtaMinutes(dist, liveLoc.speedKmh);
  }

  const getHeroHeadline = (): string => {
    if (!activeChild) return 'Loading child transit status...';
    if (activeChild.boardingStatus === 'BOARDED') {
      return `${activeChild.firstName} is safely onboard`;
    }
    if (activeChild.boardingStatus === 'DROPPED') {
      return `${activeChild.firstName} arrived safely`;
    }
    if (activeChild.boardingStatus === 'ABSENT' || activeChild.boardingStatus === 'EXCUSED_ABSENCE') {
      return `${activeChild.firstName} marked absent today`;
    }
    if (trip?.status === 'IN_PROGRESS') {
      if (isStaleGps) {
        return lastSeenLabel ? `Last seen ${lastSeenLabel}` : 'Waiting for fresh GPS signal';
      }
      if (etaMinutes === 0) return `Bus is at ${activeChild.assignedStopName}`;
      if (etaMinutes !== null) return `Bus arriving in ${etaMinutes} min`;
      return `Bus is on the way`;
    }
    if (trip?.status === 'COMPLETED') {
      return 'Morning trip completed';
    }
    return `Scheduled pickup at ${formatSqlTime(activeChild.plannedArrivalTime)}`;
  };

  const stops = trip?.stops || [];
  const stopArrivals = trip?.stopArrivals || {};

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="SchoolRide"
        subtitle={activeChild?.schoolName || membership?.schoolName || 'Parent Portal'}
        role="PARENT"
        isDemoMode={isDemoMode}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
        onLogout={onLogout}
      />
      <OfflineBanner />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        {/* Multi-child pill switcher */}
        {children.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.childTabs}>
            {children.map((child, idx) => {
              const selected = idx === selectedIndex;
              return (
                <TouchableOpacity
                  key={child.studentId}
                  style={[styles.childPill, selected && styles.childPillActive]}
                  onPress={() => setSelectedIndex(idx)}
                  activeOpacity={0.85}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${child.firstName}, ${child.grade}`}
                >
                  <Ionicons
                    name="person"
                    size={14}
                    color={selected ? colors.primary : colors.textSecondary}
                  />
                  <Text style={[styles.childPillText, selected && styles.childPillTextActive]}>
                    {child.firstName} ({child.grade})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Emergency Campus Closure Banner */}
        {activeChild?.campusClosureBanner && (
          <View style={styles.closureBanner}>
            <Ionicons name="alert-circle" size={18} color={colors.dangerLight} />
            <Text style={styles.closureText}>{activeChild.campusClosureBanner}</Text>
          </View>
        )}

        {/* Weather Advisory (Open-Meteo) */}
        {weather?.hasWeatherAdvisory && (
          <View style={styles.weatherAlert}>
            <Ionicons name={(weather.iconName as any) || 'rainy'} size={18} color={colors.primaryLight} />
            <Text style={styles.weatherAlertText}>
              {Math.round(weather.temperatureC)}°C {weather.conditionLabel}: {weather.advisoryMessage}
            </Text>
          </View>
        )}

        {/* Hero Status Card */}
        <View
          style={[
            styles.heroCard,
            activeChild?.boardingStatus === 'BOARDED' || activeChild?.boardingStatus === 'DROPPED'
              ? styles.heroCardMint
              : trip?.status === 'IN_PROGRESS'
                ? styles.heroCardSky
                : null,
          ]}
        >
          <View style={styles.heroTop}>
            <TelemetryStatusPill health={health} />
            {trip && (
              <View style={styles.platePill}>
                <Ionicons name="bus" size={12} color={colors.primaryLight} />
                <Text style={styles.plateText}>{trip.vehiclePlate}</Text>
              </View>
            )}
          </View>

          <Text style={styles.heroTitle}>{getHeroHeadline()}</Text>

          {activeChild && (
            <Text style={styles.heroSub}>
              {activeChild.routeName} • Stop #{activeChild.assignedStopSequence}: {activeChild.assignedStopName}
            </Text>
          )}

          {(weather || airQuality) && (
            <View style={styles.envStrip}>
              {weather && (
                <View style={styles.envBadge}>
                  <Ionicons
                    name={(weather.iconName as any) || 'partly-sunny'}
                    size={14}
                    color={weather.hasWeatherAdvisory ? colors.primaryLight : colors.infoLight}
                  />
                  <Text style={styles.envText}>
                    {Math.round(weather.temperatureC)}°C · {weather.conditionLabel}
                  </Text>
                </View>
              )}
              {airQuality && (
                <View
                  style={[
                    styles.envBadge,
                    airQuality.isAdvisory ? styles.envBadgeWarn : styles.envBadgeMint,
                  ]}
                >
                  <Ionicons
                    name="leaf"
                    size={13}
                    color={airQuality.isAdvisory ? colors.primaryLight : colors.successLight}
                  />
                  <Text style={styles.envText}>
                    AQI {airQuality.usAqi} · {airQuality.label}
                  </Text>
                </View>
              )}
            </View>
          )}

          {liveLoc && trip?.status === 'IN_PROGRESS' && (
            <View style={styles.metricsStrip}>
              <View style={styles.metricPill}>
                <Text style={styles.metricVal}>
                  {isStaleGps ? '--' : `${Math.round(liveLoc.speedKmh)} km/h`}
                </Text>
                <Text style={styles.metricLbl}>
                  {isStaleGps ? 'Signal lost' : 'Bus Speed'}
                </Text>
              </View>
              <View style={styles.metricPill}>
                <Text style={styles.metricVal}>
                  {isStaleGps ? '--' : etaMinutes !== null ? `${etaMinutes} min` : '--'}
                </Text>
                <Text style={styles.metricLbl}>
                  {isStaleGps ? (lastSeenLabel || 'Last known') : 'Est. Arrival'}
                </Text>
              </View>
              <View style={styles.metricPill}>
                <Text style={styles.metricVal}>
                  {weather ? `${Math.round(weather.temperatureC)}°C` : '--'}
                </Text>
                <Text style={styles.metricLbl}>{weather?.conditionLabel || 'Weather'}</Text>
              </View>
            </View>
          )}

          {activeChild && (
            <BigButton
              title={trip?.status === 'IN_PROGRESS' ? t('trackBusLive') : t('viewRouteMap')}
              icon="map"
              variant="primary"
              onPress={() => onOpenLiveMap(activeChild.studentId)}
            />
          )}
        </View>

        {/* Visual Stop Progression Card */}
        {stops.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>{t('busStopProgress')}</Text>
              <Text style={styles.stopCountText}>
                {Object.values(stopArrivals).filter((a) => a.status === 'ARRIVED' || a.status === 'DEPARTED').length}/{stops.length} {t('reached')}
              </Text>
            </View>

            {stops.map((stop, idx) => {
              const arrival = stopArrivals[stop.id];
              const isReached = arrival?.status === 'ARRIVED' || arrival?.status === 'DEPARTED';
              const isApproaching = arrival?.status === 'APPROACHING';
              const isMyStop = stop.id === activeChild?.assignedStopId;

              return (
                <View key={stop.id} style={styles.stopRow}>
                  <View style={styles.stopTimelineCol}>
                    <View
                      style={[
                        styles.stopDot,
                        isReached && styles.stopDotDone,
                        isApproaching && styles.stopDotApproaching,
                      ]}
                    >
                      {isReached ? (
                        <Ionicons name="checkmark" size={12} color={colors.textOnSolid} />
                      ) : (
                        <Text style={styles.stopNum}>{stop.sequenceIndex}</Text>
                      )}
                    </View>
                    {idx < stops.length - 1 && <View style={styles.stopLine} />}
                  </View>

                  <View style={styles.stopInfo}>
                    <View style={styles.stopTitleRow}>
                      <Text style={[styles.stopName, isMyStop && styles.stopNameMine]}>
                        {stop.stopName}
                      </Text>
                      {isMyStop && (
                        <View style={styles.myStopTag}>
                          <Text style={styles.myStopTagText}>{t('yourStop')}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.stopMeta}>
                      {isReached
                        ? `${t('reached')} at ${new Date(arrival.reachedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                        : isApproaching
                          ? t('approachingNow')
                          : `Scheduled ${formatSqlTime(stop.plannedArrivalTime)}`}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* 2 Simple Quick Actions */}
        {activeChild && (
          <View style={styles.quickGrid}>
            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => onOpenAbsence(activeChild.studentId)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`${t('reportAbsence')}. ${t('reportAbsenceDesc')}`}
            >
              <View style={[styles.quickIcon, { backgroundColor: colors.warningBackground }]}>
                <Ionicons name="calendar-outline" size={22} color={colors.primaryLight} />
              </View>
              <Text style={styles.quickTitle}>{t('reportAbsence')}</Text>
              <Text style={styles.quickDesc}>{t('reportAbsenceDesc')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => onOpenHandoverPin(activeChild.studentId)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`${t('pickupPasscode')}. ${t('pickupPasscodeDesc')}`}
            >
              <View style={[styles.quickIcon, { backgroundColor: colors.lavenderBackground }]}>
                <Ionicons name="qr-code-outline" size={22} color={colors.lavenderInk} />
              </View>
              <Text style={styles.quickTitle}>{t('pickupPasscode')}</Text>
              <Text style={[styles.quickDesc, activePin && styles.quickDescPin]}>
                {activePin ? `PIN · ${activePin}` : t('pickupPasscodeDesc')}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge },
  childTabs: { gap: spacing.sm, paddingVertical: 2 },
  childPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    gap: 6,
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  childPillActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  childPillText: { color: colors.textSecondary, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.bold },
  childPillTextActive: { color: colors.textOnSolid, fontWeight: typography.fontWeight.heavy },
  closureBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerBackground,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  closureText: { flex: 1, color: colors.dangerLight, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.semibold },
  weatherAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warningBackground,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  weatherAlertText: { flex: 1, color: colors.primaryLight, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.semibold },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  heroCardMint: {
    backgroundColor: colors.successBackground,
    borderColor: colors.success,
  },
  heroCardSky: {
    backgroundColor: colors.infoBackground,
    borderColor: colors.info,
  },
  envStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2, marginBottom: spacing.md },
  envBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.infoBackground,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  envBadgeMint: { backgroundColor: colors.successBackground },
  envBadgeWarn: { backgroundColor: colors.warningBackground, borderColor: colors.warning },
  envText: { color: colors.textPrimary, fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.bold },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  platePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  plateText: { color: colors.textPrimary, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.heavy, fontFamily: typography.fontFamily.mono },
  heroTitle: { fontSize: typography.fontSize.title + 2, fontWeight: typography.fontWeight.black, color: colors.textPrimary, letterSpacing: -0.3 },
  heroSub: { fontSize: typography.fontSize.bodySm, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md },
  metricsStrip: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  metricPill: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  metricVal: { fontSize: typography.fontSize.bodyLg, fontWeight: typography.fontWeight.black, color: colors.primaryLight, fontVariant: ['tabular-nums'] },
  metricLbl: { fontSize: typography.fontSize.caption, color: colors.textMuted, marginTop: 2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  cardTitle: { ...typography.variants.cardTitle, color: colors.textPrimary },
  stopCountText: { fontSize: typography.fontSize.caption + 1, color: colors.successLight, fontWeight: typography.fontWeight.bold },
  stopRow: { flexDirection: 'row', minHeight: 50 },
  stopTimelineCol: { alignItems: 'center', width: 28, marginRight: spacing.md },
  stopDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopDotDone: { backgroundColor: colors.success, borderColor: colors.success },
  stopDotApproaching: { backgroundColor: colors.primary, borderColor: colors.primary },
  stopNum: { color: colors.textSecondary, fontSize: 11, fontWeight: typography.fontWeight.bold },
  stopLine: { width: 2, flex: 1, backgroundColor: colors.borderSubtle, marginVertical: 3 },
  stopInfo: { flex: 1, paddingBottom: spacing.md },
  stopTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  stopName: { fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.bold, color: colors.textPrimary },
  stopNameMine: { color: colors.infoLight },
  myStopTag: { backgroundColor: colors.infoBackground, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radii.xs },
  myStopTagText: { color: colors.infoLight, fontSize: 10, fontWeight: typography.fontWeight.black },
  stopMeta: { fontSize: typography.fontSize.caption + 1, color: colors.textMuted, marginTop: 2, fontVariant: ['tabular-nums'] },
  quickGrid: { flexDirection: 'row', gap: spacing.md },
  quickCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 112,
  },
  quickIcon: { width: 42, height: 42, borderRadius: radii.md, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.sm },
  quickTitle: { fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  quickDesc: { fontSize: typography.fontSize.caption + 1, color: colors.textMuted, marginTop: 2 },
  quickDescPin: { fontFamily: typography.fontFamily.mono, fontWeight: typography.fontWeight.heavy, color: colors.lavenderInk },
});
