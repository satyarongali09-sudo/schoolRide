/**
 * SchoolRide Parent Live Bus Map Screen
 * Full-screen OpenStreetMap + OSRM driving polyline + 60 FPS Slerp bus tracking,
 * live Nominatim street address, Open-Meteo weather chip, collapsible stop timeline drawer,
 * 1-tap Share ETA, and 1-tap call school transport.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Linking,
  TouchableOpacity,
  Share,
  ScrollView,
  Platform,
  StatusBar,
} from 'react-native';
import { Text } from '../../components/ChalkText';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../stores/usePreferencesStore';
import { parentService } from '../../services/parent.service';
import { freeApisService } from '../../services/free-apis.service';
import { demoBusService } from '../../services/demo-bus.service';
import { SchoolBusLiveMap } from '../../components/SchoolBusLiveMap';
import { TelemetryStatusPill } from '../../components/TelemetryStatusPill';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography } from '../../theme';
import { computeTelemetryHealth, estimateEtaMinutes, haversineDistanceMeters } from '../../utilities/geo';
import { formatSqlTime, formatRelativeLastSeen } from '../../utilities/formatters';
import type { LatLng, ParentChildView, RouteAirQualityInfo, RouteWeatherInfo } from '../../types';

interface ParentLiveMapScreenProps {
  studentId?: string;
  onBack?: () => void;
}

export const ParentLiveMapScreen: React.FC<ParentLiveMapScreenProps> = ({
  studentId,
  onBack,
}) => {
  const insets = useSafeAreaInsets();
  const topPad = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 12 : 12);
  const { user, isDemoMode } = useAuth();
  const { t } = useTranslation();

  const [child, setChild] = useState<ParentChildView | null>(null);
  const [polyline, setPolyline] = useState<LatLng[]>([]);
  const [streetAddress, setStreetAddress] = useState<string>('Tracking assigned route');
  const [weather, setWeather] = useState<RouteWeatherInfo | null>(null);
  const [airQuality, setAirQuality] = useState<RouteAirQualityInfo | null>(null);
  const [stopsDrawerOpen, setStopsDrawerOpen] = useState(false);
  const [, setHealthTick] = useState(0);

  const load = useCallback(async () => {
    if (!user) return;
    const list = await parentService.getMyChildren(user.id);
    const chosen = (studentId ? list.find((c) => c.studentId === studentId) : list[0]) || list[0] || null;
    setChild(chosen);

    if (chosen?.activeTrip?.stops && chosen.activeTrip.stops.length >= 2) {
      const routeRes = await freeApisService.fetchOsrmRoute(
        chosen.activeTrip.stops.map((s) => ({ latitude: s.latitude, longitude: s.longitude }))
      );
      setPolyline(routeRes.coordinates);
    }

    if (chosen?.schoolLatitude && chosen?.schoolLongitude) {
      const [w, aqi] = await Promise.all([
        freeApisService.fetchRouteWeather(chosen.schoolLatitude, chosen.schoolLongitude),
        freeApisService.fetchRouteAirQuality(chosen.schoolLatitude, chosen.schoolLongitude),
      ]);
      if (w) setWeather(w);
      if (aqi) setAirQuality(aqi);
    }
  }, [user, studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const trip = child?.activeTrip;
  const liveLoc = trip?.liveLocation;

  useEffect(() => {
    if (trip?.status !== 'IN_PROGRESS') return;
    const timer = setInterval(() => setHealthTick((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, [trip?.status]);

  useEffect(() => {
    if (!trip?.id) return;
    return parentService.subscribeToTripRealtime(trip.id, {
      onLocation: (fix) => {
        setChild((prev) =>
          prev && prev.activeTrip
            ? { ...prev, activeTrip: { ...prev.activeTrip, liveLocation: fix } }
            : prev
        );
        freeApisService
          .reverseGeocodeNominatim(fix.latitude, fix.longitude)
          .then((addr) => setStreetAddress(addr))
          .catch(() => {});
      },
      onStopUpdate: (routeStopId, status, resolvedAddress) => {
        setChild((prev) =>
          prev && prev.activeTrip
            ? {
                ...prev,
                activeTrip: {
                  ...prev.activeTrip,
                  stopArrivals: {
                    ...prev.activeTrip.stopArrivals,
                    [routeStopId]: {
                      routeStopId,
                      status,
                      reachedAt: new Date().toISOString(),
                      resolvedAddress,
                    },
                  },
                },
              }
            : prev
        );
      },
      onRefreshRequired: () => {
        if (isDemoMode) {
          const rows = demoBusService.getParentChildren();
          const chosen = (studentId ? rows.find((c) => c.studentId === studentId) : rows[0]) || rows[0] || null;
          setChild(chosen);
        } else {
          load();
        }
      },
    });
  }, [trip?.id, isDemoMode, studentId, load]);

  const health =
    trip?.status === 'IN_PROGRESS'
      ? computeTelemetryHealth(liveLoc?.deviceTimestamp)
      : 'STANDBY';
  const isFreshGps = health === 'LIVE' || health === 'DELAYED';
  const isStaleGps = health === 'STALE' || health === 'LOST';
  const lastSeenLabel = liveLoc?.deviceTimestamp ? formatRelativeLastSeen(liveLoc.deviceTimestamp) : null;

  let distanceMeters = 0;
  let etaMins: number | null = null;
  if (liveLoc && child?.assignedStopLat && child?.assignedStopLng) {
    distanceMeters = haversineDistanceMeters(
      { latitude: liveLoc.latitude, longitude: liveLoc.longitude },
      { latitude: child.assignedStopLat, longitude: child.assignedStopLng }
    );
    if (isFreshGps) {
      etaMins = estimateEtaMinutes(distanceMeters, liveLoc.speedKmh);
    }
  }

  const stops = trip?.stops || [];
  const stopArrivals = trip?.stopArrivals || {};
  const reachedCount = Object.values(stopArrivals).filter(
    (a) => a.status === 'ARRIVED' || a.status === 'DEPARTED'
  ).length;

  const handleShareEta = async () => {
    const etaText = etaMins !== null ? `${etaMins} min away` : `scheduled at ${formatSqlTime(child?.plannedArrivalTime)}`;
    const message = `SchoolRide Update: ${child?.firstName || 'Student'}'s school bus (${trip?.vehiclePlate || 'Assigned Bus'}) is ${etaText} near ${streetAddress}. (${reachedCount}/${stops.length} stops reached)`;
    try {
      await Share.share({ message });
    } catch {
      // Share dismissed
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={[styles.topBar, { paddingTop: topPad + 6 }]}>
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        )}
        <View style={styles.topTextCol}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {child ? `${child.firstName}'s Bus (${trip?.vehiclePlate || 'Assigned'})` : 'Live Bus Map'}
          </Text>
          <Text style={styles.topSub} numberOfLines={1}>
            {trip?.status === 'IN_PROGRESS'
              ? isStaleGps && lastSeenLabel
                ? `Last seen ${lastSeenLabel} · ${streetAddress}`
                : streetAddress
              : `Scheduled ${formatSqlTime(child?.plannedArrivalTime)}`}
          </Text>
        </View>
        <TelemetryStatusPill health={health} />
      </View>

      <View style={styles.mapWrap}>
        <SchoolBusLiveMap
          stops={stops}
          routePolyline={polyline}
          busLocation={liveLoc}
          stopArrivals={stopArrivals}
          highlightedStopId={child?.assignedStopId}
          schoolCoord={
            child ? { latitude: child.schoolLatitude, longitude: child.schoolLongitude } : null
          }
          weather={weather}
          airQuality={airQuality}
        />
      </View>

      <View style={styles.hudCard}>
        <View style={styles.sheetHandle} />
        <View style={styles.hudMetrics}>
          <View style={[styles.hudBox, styles.hudBoxAmber]}>
            <Text style={[styles.hudLbl, { color: colors.primaryContainerInk }]}>
              {isStaleGps ? 'Last Seen' : 'ETA'}
            </Text>
            <Text style={[styles.hudVal, { color: colors.textPrimary }]}>
              {isStaleGps ? (lastSeenLabel || '--') : etaMins !== null ? `${etaMins} min` : '--'}
            </Text>
          </View>
          <View style={[styles.hudBox, styles.hudBoxSky]}>
            <Text style={[styles.hudLbl, { color: colors.infoLight }]}>Distance</Text>
            <Text style={[styles.hudVal, { color: colors.textPrimary }]}>
              {distanceMeters > 0 ? `${(distanceMeters / 1000).toFixed(1)} km` : '--'}
            </Text>
          </View>
          <View style={[styles.hudBox, styles.hudBoxMint]}>
            <Text style={[styles.hudLbl, { color: colors.successLight }]}>Speed</Text>
            <Text style={[styles.hudVal, { color: colors.textPrimary }]}>
              {isStaleGps ? '--' : liveLoc ? `${Math.round(liveLoc.speedKmh)} km/h` : '0 km/h'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.hudBox, stopsDrawerOpen && styles.hudBoxActive]}
            onPress={() => setStopsDrawerOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={`Route stops ${reachedCount} of ${stops.length} reached`}
            accessibilityState={{ expanded: stopsDrawerOpen }}
          >
            <Text style={[styles.hudLbl, { color: colors.textSecondary }]}>
              {stopsDrawerOpen ? 'Stops ▲' : 'Stops ▼'}
            </Text>
            <Text style={[styles.hudVal, { color: colors.textPrimary }]}>
              {reachedCount}/{stops.length}
            </Text>
          </TouchableOpacity>
        </View>

        {stopsDrawerOpen && stops.length > 0 && (
          <ScrollView style={styles.stopsDrawer}>
            {stops.map((s) => {
              const arr = stopArrivals[s.id];
              const isReached = arr?.status === 'ARRIVED' || arr?.status === 'DEPARTED';
              const isMine = s.id === child?.assignedStopId;
              return (
                <View key={s.id} style={styles.drawerRow}>
                  <Ionicons
                    name={isReached ? 'checkmark-circle' : 'ellipse-outline'}
                    size={16}
                    color={isReached ? colors.successLight : colors.textMuted}
                  />
                  <Text style={[styles.drawerStopName, isMine && { color: colors.infoLight }]}>
                    #{s.sequenceIndex} {s.stopName} {isMine ? `(${t('yourStop')})` : ''}
                  </Text>
                  <Text style={styles.drawerStopStatus}>
                    {arr?.status || formatSqlTime(s.plannedArrivalTime)}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.hudFooter}>
          <View style={styles.stopInfoCol}>
            <Text style={styles.stopInfoLabel}>{t('yourStop')}</Text>
            <Text style={styles.stopInfoVal} numberOfLines={1}>
              #{child?.assignedStopSequence || 1} {child?.assignedStopName || 'Main Stop'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.shareBtn}
            onPress={handleShareEta}
            accessibilityRole="button"
            accessibilityLabel="Share live ETA"
          >
            <Ionicons name="share-social-outline" size={18} color={colors.primaryLight} />
          </TouchableOpacity>
          <BigButton
            title={t('callSchool')}
            icon="call"
            variant="primary"
            compact
            onPress={() => Linking.openURL(`tel:${child?.schoolContactPhone || '+914023114455'}`)}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topTextCol: { flex: 1 },
  topTitle: { fontSize: typography.fontSize.bodyLg, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  topSub: { fontSize: typography.fontSize.caption + 1, color: colors.textSecondary, marginTop: 1 },
  mapWrap: { flex: 1, padding: spacing.sm },
  hudCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.border,
  },
  hudMetrics: { flexDirection: 'row', gap: spacing.sm },
  hudBox: {
    flex: 1,
    minHeight: 52,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  hudBoxAmber: {
    backgroundColor: colors.primarySoft,
    borderColor: 'rgba(217, 119, 6, 0.2)',
  },
  hudBoxSky: {
    backgroundColor: colors.infoBackground,
    borderColor: 'rgba(75, 145, 214, 0.2)',
  },
  hudBoxMint: {
    backgroundColor: colors.successBackground,
    borderColor: 'rgba(46, 158, 118, 0.2)',
  },
  hudBoxActive: { borderColor: colors.primaryDark },
  hudVal: { fontSize: typography.fontSize.bodyLg, fontWeight: typography.fontWeight.black, color: colors.textPrimary, fontVariant: ['tabular-nums'], marginTop: 2 },
  hudLbl: { fontSize: typography.fontSize.caption, fontWeight: typography.fontWeight.bold, color: colors.textMuted },
  stopsDrawer: {
    maxHeight: 130,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  drawerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  drawerStopName: { flex: 1, color: colors.textPrimary, fontSize: 12, fontWeight: typography.fontWeight.semibold },
  drawerStopStatus: { color: colors.textMuted, fontSize: 11, fontFamily: typography.fontFamily.mono },
  hudFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  stopInfoCol: { flex: 1 },
  stopInfoLabel: { fontSize: 10, fontWeight: typography.fontWeight.heavy, color: colors.infoLight, letterSpacing: 0.8 },
  stopInfoVal: { fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.bold, color: colors.textPrimary, marginTop: 2 },
  shareBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
