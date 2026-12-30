/**
 * SchoolBusLiveMap — Zero-Cost OpenStreetMap + Leaflet.js + 60 FPS Slerp Live Map
 * Uses OpenStreetMap tiles + OSRM driving polyline + smooth requestAnimationFrame
 * marker interpolation and compass heading rotation inside react-native-webview.
 * Zero Google Maps API keys or billing required.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Text } from './ChalkText';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing, typography } from '../theme';
import type {
  LatLng,
  LiveLocationFix,
  RouteAirQualityInfo,
  RouteStopInfo,
  RouteWeatherInfo,
  TripStopArrival,
} from '../types';

interface SchoolBusLiveMapProps {
  stops: RouteStopInfo[];
  routePolyline: LatLng[];
  busLocation?: LiveLocationFix | null;
  stopArrivals?: Record<string, TripStopArrival>;
  highlightedStopId?: string | null;
  schoolCoord?: LatLng | null;
  weather?: RouteWeatherInfo | null;
  airQuality?: RouteAirQualityInfo | null;
  height?: number;
  showControls?: boolean;
}

const NativeWebView = WebView as unknown as React.ComponentType<any>;

export const SchoolBusLiveMap: React.FC<SchoolBusLiveMapProps> = ({
  stops,
  routePolyline,
  busLocation,
  stopArrivals = {},
  highlightedStopId,
  schoolCoord,
  weather,
  airQuality,
  height,
  showControls = true,
}) => {
  const webViewRef = useRef<any>(null);
  const [mapReady, setMapReady] = useState(false);

  const initialCenter = useMemo<LatLng>(() => {
    if (busLocation) {
      return { latitude: busLocation.latitude, longitude: busLocation.longitude };
    }
    if (stops.length > 0) {
      return { latitude: stops[0].latitude, longitude: stops[0].longitude };
    }
    if (schoolCoord) return schoolCoord;
    return { latitude: 17.438, longitude: 78.402 };
  }, []);

  const htmlSource = useMemo(() => {
    const payload = JSON.stringify({
      center: initialCenter,
      stops,
      polyline: routePolyline,
      stopArrivals,
      highlightedStopId: highlightedStopId || null,
      schoolCoord: schoolCoord || null,
      bus: busLocation || null,
    });

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map { width: 100%; height: 100%; background: #EFF6FF; font-family: -apple-system, Roboto, sans-serif; }
    .leaflet-control-attribution { font-size: 9px !important; background: rgba(255,255,255,0.88) !important; color: #526071 !important; border-top-left-radius: 6px; }
    .leaflet-control-attribution a { color: #1D64A8 !important; }
    .bus-marker-wrap { width: 48px; height: 48px; display:flex; align-items:center; justify-content:center; }
    .bus-pulse {
      position: absolute; width: 44px; height: 44px; border-radius: 50%;
      background: rgba(246, 189, 65, 0.36); animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0% { transform: scale(0.8); opacity: 0.9; }
      70% { transform: scale(1.4); opacity: 0; }
      100% { transform: scale(0.8); opacity: 0; }
    }
    .stop-hit {
      width: 48px; height: 48px;
      display: flex; align-items: center; justify-content: center;
    }
    .stop-pin {
      width: 28px; height: 28px; border-radius: 14px;
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; font-weight: 900; color: #ffffff;
      border: 2px solid #ffffff; box-shadow: 0 2px 6px rgba(31,41,55,0.3);
    }
    .stop-pending { background: #64748B; }
    .stop-approaching { background: #F6BD41; color: #1F2937; }
    .stop-arrived { background: #2E9E76; }
    .stop-highlight { border: 3px solid #1D64A8; transform: scale(1.18); }
    #offline-fallback {
      display: none; width: 100%; height: 100%; padding: 20px; background: #FAF7F2;
      color: #1F2937; align-items: center; justify-content: center; flex-direction: column; text-align: center;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="offline-fallback">
    <div style="font-size:16px;font-weight:800;color:#B45309;margin-bottom:6px;">Route Map Standby</div>
    <div style="font-size:12px;color:#526071;">Offline map tiles unavailable. Live telemetry & stop progress remain active.</div>
  </div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const INITIAL = ${payload};
    let map = null;
    let busMarker = null;
    let stopMarkers = {};
    let routeLine = null;
    let completedLine = null;
    let animFrame = null;
    let currentBusPos = INITIAL.bus ? { lat: INITIAL.bus.latitude, lng: INITIAL.bus.longitude, heading: INITIAL.bus.heading || 0 } : null;

    function buildBusHtml(heading) {
      return '<div class="bus-marker-wrap" role="img" aria-label="Live School Bus">' +
        '<div class="bus-pulse"></div>' +
        '<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" style="transform:rotate(' + heading + 'deg);filter:drop-shadow(0 2px 6px rgba(0,0,0,0.6))">' +
        '<circle cx="18" cy="18" r="16" fill="#F6BD41" stroke="#1F2937" stroke-width="2.5"/>' +
        '<path d="M18 6 L24 19 L18 16 L12 19 Z" fill="#1F2937"/>' +
        '<rect x="13" y="20" width="10" height="7" rx="2" fill="#1F2937"/>' +
        '</svg></div>';
    }

    function initMap() {
      if (typeof L === 'undefined') {
        document.getElementById('map').style.display = 'none';
        document.getElementById('offline-fallback').style.display = 'flex';
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
        return;
      }

      map = L.map('map', { zoomControl: false, attributionControl: true })
        .setView([INITIAL.center.latitude, INITIAL.center.longitude], 14);

      var tileErrors = 0;
      var osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap'
      }).addTo(map);
      osmLayer.on('tileerror', function() {
        tileErrors += 1;
        if (tileErrors >= 3 && osmLayer && map.hasLayer(osmLayer)) {
          map.removeLayer(osmLayer);
          osmLayer = null;
          L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
          }).addTo(map);
        }
      });

      renderRouteAndStops(INITIAL.polyline, INITIAL.stops, INITIAL.stopArrivals, INITIAL.highlightedStopId);

      if (INITIAL.bus) {
        updateBusSmooth(INITIAL.bus.latitude, INITIAL.bus.longitude, INITIAL.bus.heading || 0, true);
      }
      fitAllBounds();
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
    }

    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function renderRouteAndStops(polyline, stops, arrivals, highlightId) {
      if (!map) return;
      if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
      if (completedLine) { map.removeLayer(completedLine); completedLine = null; }

      const coords = (polyline && polyline.length >= 2)
        ? polyline.map(p => [p.latitude, p.longitude])
        : (stops || []).map(s => [s.latitude, s.longitude]);

      if (coords.length >= 2) {
        routeLine = L.polyline(coords, { color: '#38bdf8', weight: 5, opacity: 0.85 }).addTo(map);
      }

      const reachedStops = (stops || []).filter(s => {
        const st = arrivals && arrivals[s.id] && arrivals[s.id].status;
        return st === 'ARRIVED' || st === 'DEPARTED';
      });
      if (reachedStops.length >= 2) {
        completedLine = L.polyline(
          reachedStops.map(s => [s.latitude, s.longitude]),
          { color: '#10b981', weight: 6, opacity: 0.95 }
        ).addTo(map);
      }

      Object.values(stopMarkers).forEach(m => map.removeLayer(m));
      stopMarkers = {};

      (stops || []).forEach(stop => {
        const arrival = arrivals && arrivals[stop.id];
        const status = arrival ? arrival.status : 'PENDING';
        const isDone = status === 'ARRIVED' || status === 'DEPARTED';
        const isApproaching = status === 'APPROACHING';
        const isHighlighted = highlightId && stop.id === highlightId;

        const cls = 'stop-pin ' + (isDone ? 'stop-arrived' : isApproaching ? 'stop-approaching' : 'stop-pending') + (isHighlighted ? ' stop-highlight' : '');
        const label = isDone ? '✓' : String(stop.sequenceIndex);
        const stopAria = 'Stop #' + escapeHtml(stop.sequenceIndex) + ': ' + escapeHtml(stop.stopName) + ' (' + escapeHtml(status) + ')';
        const icon = L.divIcon({
          className: '',
          html: '<div class="stop-hit" aria-label="' + stopAria + '"><div class="' + cls + '">' + label + '</div></div>',
          iconSize: [48, 48],
          iconAnchor: [24, 24]
        });

        const marker = L.marker([stop.latitude, stop.longitude], {
          icon,
          title: 'Stop #' + stop.sequenceIndex + ': ' + stop.stopName,
          alt: 'Stop #' + stop.sequenceIndex + ': ' + stop.stopName
        }).addTo(map);
        if (marker._icon) {
          marker._icon.setAttribute('aria-label', 'Stop #' + stop.sequenceIndex + ': ' + stop.stopName);
        }
        marker.bindPopup('<b>Stop #' + escapeHtml(stop.sequenceIndex) + ': ' + escapeHtml(stop.stopName) + '</b><br/>Status: ' + escapeHtml(status));
        stopMarkers[stop.id] = marker;
      });
    }

    function shortestHeadingLerp(a, b, t) {
      const diff = ((b - a + 540) % 360) - 180;
      return (a + diff * t + 360) % 360;
    }

    function updateBusSmooth(lat, lng, heading, immediate) {
      if (!map) return;
      const icon = L.divIcon({
        className: '',
        html: buildBusHtml(heading || 0),
        iconSize: [48, 48],
        iconAnchor: [24, 24]
      });

      if (!busMarker || immediate || !currentBusPos) {
        if (!busMarker) {
          busMarker = L.marker([lat, lng], {
            icon,
            zIndexOffset: 1000,
            title: 'Live School Bus',
            alt: 'Live School Bus'
          }).addTo(map);
          if (busMarker._icon) {
            busMarker._icon.setAttribute('aria-label', 'Live School Bus');
          }
        } else {
          busMarker.setLatLng([lat, lng]);
          busMarker.setIcon(icon);
          if (busMarker._icon) {
            busMarker._icon.setAttribute('aria-label', 'Live School Bus');
          }
        }
        currentBusPos = { lat, lng, heading: heading || 0 };
        return;
      }

      if (animFrame) cancelAnimationFrame(animFrame);
      const start = { ...currentBusPos };
      const startTime = performance.now();
      const duration = 900;

      function step(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const currLat = start.lat + (lat - start.lat) * t;
        const currLng = start.lng + (lng - start.lng) * t;
        const currHead = shortestHeadingLerp(start.heading, heading || start.heading, t);

        currentBusPos = { lat: currLat, lng: currLng, heading: currHead };
        busMarker.setLatLng([currLat, currLng]);
        busMarker.setIcon(L.divIcon({
          className: '',
          html: buildBusHtml(currHead),
          iconSize: [48, 48],
          iconAnchor: [24, 24]
        }));
        if (busMarker._icon) {
          busMarker._icon.setAttribute('aria-label', 'Live School Bus');
        }

        if (t < 1) {
          animFrame = requestAnimationFrame(step);
        }
      }
      animFrame = requestAnimationFrame(step);
    }

    function centerOnBus() {
      if (map && currentBusPos) {
        map.panTo([currentBusPos.lat, currentBusPos.lng], { animate: true });
      }
    }

    function centerOnCoord(lat, lng) {
      if (map) {
        map.setView([lat, lng], 15, { animate: true });
      }
    }

    function fitAllBounds() {
      if (!map) return;
      const pts = [];
      if (routeLine) {
        map.fitBounds(routeLine.getBounds(), { padding: [36, 36] });
        return;
      }
      Object.values(stopMarkers).forEach(m => pts.push(m.getLatLng()));
      if (currentBusPos) pts.push([currentBusPos.lat, currentBusPos.lng]);
      if (pts.length >= 2) {
        map.fitBounds(pts, { padding: [36, 36] });
      }
    }

    window.addEventListener('load', initMap);
  </script>
</body>
</html>`;
  }, []);

  useEffect(() => {
    if (!mapReady || !busLocation) return;
    webViewRef.current?.injectJavaScript(
      `updateBusSmooth(${busLocation.latitude}, ${busLocation.longitude}, ${busLocation.heading ?? 0}, false); true;`
    );
  }, [mapReady, busLocation?.latitude, busLocation?.longitude, busLocation?.heading]);

  useEffect(() => {
    if (!mapReady) return;
    const payload = JSON.stringify({
      polyline: routePolyline,
      stops,
      stopArrivals,
      highlightedStopId: highlightedStopId || null,
    });
    webViewRef.current?.injectJavaScript(
      `(() => { const d = ${payload}; renderRouteAndStops(d.polyline, d.stops, d.stopArrivals, d.highlightedStopId); })(); true;`
    );
  }, [mapReady, stops, routePolyline, stopArrivals, highlightedStopId]);

  const highlightedStop = stops.find((s) => s.id === highlightedStopId);

  return (
    <View style={[styles.container, height ? { height } : { flex: 1 }]}>
      <NativeWebView
        ref={webViewRef}
        source={{ html: htmlSource, baseUrl: 'https://schoolride.in/' }}
        userAgent="SchoolRideAndroid/1.0 (+https://schoolride.in)"
        mixedContentMode="compatibility"
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
        onMessage={(event: { nativeEvent: { data: string } }) => {
          try {
            const msg = JSON.parse(event.nativeEvent.data);
            if (msg.type === 'MAP_READY') {
              setMapReady(true);
            }
          } catch {
            // Ignore malformed message
          }
        }}
      />

      {!mapReady && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading OpenStreetMap...</Text>
        </View>
      )}

      {(weather || airQuality) && (
        <View style={styles.envChipsCol}>
          {weather && (
            <View style={styles.weatherChip}>
              <Ionicons
                name={(weather.iconName as any) || 'partly-sunny'}
                size={15}
                color={weather.hasWeatherAdvisory ? colors.primaryLight : colors.infoLight}
              />
              <Text style={styles.weatherText}>
                {Math.round(weather.temperatureC)}°C · {weather.conditionLabel}
              </Text>
            </View>
          )}
          {airQuality && (
            <View style={[styles.weatherChip, airQuality.isAdvisory && styles.aqiAdvisoryChip]}>
              <Ionicons
                name="leaf"
                size={14}
                color={airQuality.isAdvisory ? colors.primaryLight : colors.successLight}
              />
              <Text style={styles.weatherText}>
                AQI {airQuality.usAqi} · {airQuality.label}
              </Text>
            </View>
          )}
        </View>
      )}

      {showControls && (
        <View style={styles.controlsCol}>
          {busLocation && (
            <TouchableOpacity
              style={styles.mapBtn}
              onPress={() => webViewRef.current?.injectJavaScript('centerOnBus(); true;')}
              accessibilityRole="button"
              accessibilityLabel="Center on bus"
            >
              <Ionicons name="bus" size={18} color={colors.primaryLight} />
            </TouchableOpacity>
          )}

          {highlightedStop && (
            <TouchableOpacity
              style={styles.mapBtn}
              onPress={() =>
                webViewRef.current?.injectJavaScript(
                  `centerOnCoord(${highlightedStop.latitude}, ${highlightedStop.longitude}); true;`
                )
              }
              accessibilityRole="button"
              accessibilityLabel="Center on my stop"
            >
              <Ionicons name="home" size={18} color={colors.info} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.mapBtn}
            onPress={() => webViewRef.current?.injectJavaScript('fitAllBounds(); true;')}
            accessibilityRole="button"
            accessibilityLabel="Fit full route"
          >
            <Ionicons name="scan-outline" size={18} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(250, 247, 242, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.caption + 1,
    fontWeight: typography.fontWeight.semibold,
  },
  envChipsCol: {
    position: 'absolute',
    top: spacing.sm + 2,
    left: spacing.sm + 2,
    gap: 6,
  },
  weatherChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  aqiAdvisoryChip: {
    backgroundColor: colors.warningBackground,
    borderColor: colors.warning,
  },
  weatherText: {
    color: colors.textPrimary,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.bold,
  },
  controlsCol: {
    position: 'absolute',
    right: spacing.sm + 2,
    top: spacing.sm + 2,
    gap: spacing.xs + 2,
  },
  mapBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 4,
  },
});
