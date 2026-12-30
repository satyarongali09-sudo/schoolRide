'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Header } from '@/components/layout/Header';
import {
  MapPin,
  Plus,
  Bus,
  User,
  Trash2,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  Navigation,
  Sun,
  Sunset,
  Save,
  Crosshair,
  Edit2,
  ArrowLeftRight,
  Download,
  X,
  AlertTriangle,
  RefreshCw,
  WifiOff,
  Layers,
} from 'lucide-react';
import type { TripSessionType } from '@schoolride/types';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  RouteService,
  FleetService,
  DriverService,
  type RouteItem,
  type RouteStopItem,
} from '@/services';
import { buildCsvString, triggerCsvDownload } from '@/lib/sheet-engine';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';

function createCirclePolygon(
  center: [number, number],
  radiusMeters: number,
  points = 32
): [number, number][] {
  const [lng, lat] = center;
  const km = radiusMeters / 1000;
  const coords: [number, number][] = [];
  const distanceX = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  const distanceY = km / 110.574;

  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    const x = distanceX * Math.cos(theta);
    const y = distanceY * Math.sin(theta);
    coords.push([lng + x, lat + y]);
  }
  coords.push(coords[0]);
  return coords;
}

type BasemapStatus =
  | 'LOADING'
  | 'STREET_TILES'
  | 'TILES_UNAVAILABLE'
  | 'OFFLINE'
  | 'WEBGL_FALLBACK';

function buildResilientBasemapStyle(includeStreetTiles: boolean): maplibregl.StyleSpecification {
  const sources: Record<string, maplibregl.SourceSpecification> = {};
  const layers: maplibregl.LayerSpecification[] = [
    {
      id: 'corridor-bg',
      type: 'background',
      paint: { 'background-color': '#f1f5f9' },
    },
  ];

  if (includeStreetTiles) {
    const customTileTemplate = process.env.NEXT_PUBLIC_MAPLIBRE_TILES_URL;
    const tileUrl =
      customTileTemplate && customTileTemplate.includes('{z}')
        ? customTileTemplate
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    sources['osm-streets'] = {
      type: 'raster',
      tiles: [tileUrl],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    };
    layers.push({
      id: 'osm-streets-layer',
      type: 'raster',
      source: 'osm-streets',
      paint: { 'raster-opacity': 0.96, 'raster-fade-duration': 150 },
    });
  }

  return {
    version: 8,
    sources,
    layers,
  };
}

export default function RoutesPage() {
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [sessionFilter, setSessionFilter] = useState<'ALL' | 'MORNING' | 'AFTERNOON'>('ALL');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [isAddRouteModalOpen, setIsAddRouteModalOpen] = useState(false);
  const [editingRouteMeta, setEditingRouteMeta] = useState<RouteItem | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // New Route state
  const [newRouteName, setNewRouteName] = useState('');
  const [newSessionType, setNewSessionType] = useState<TripSessionType>('MORNING');
  const [newVehicle, setNewVehicle] = useState('');
  const [newDriver, setNewDriver] = useState('');
  const [availableVehicles, setAvailableVehicles] = useState<{ plate: string; type: string }[]>([]);
  const [availableDrivers, setAvailableDrivers] = useState<{ name: string; phone: string }[]>([]);

  // Stop add state
  const [stopName, setStopName] = useState('');
  const [stopLat, setStopLat] = useState('17.4485');
  const [stopLng, setStopLng] = useState('78.3908');
  const [stopRadius, setStopRadius] = useState(100);
  const [stopTime, setStopTime] = useState('07:30');

  // Stop edit modal
  const [editingStop, setEditingStop] = useState<RouteStopItem | null>(null);
  const [basemapStatus, setBasemapStatus] = useState<BasemapStatus>('LOADING');
  const [viewMode, setViewMode] = useState<'MAP' | 'SCHEMATIC'>('MAP');
  const [tileRetryNonce, setTileRetryNonce] = useState(0);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const clickMarkerRef = useRef<maplibregl.Marker | null>(null);
  const activeRouteRef = useRef<RouteItem | undefined>(undefined);
  const tileErrorCountRef = useRef(0);

  useEffect(() => {
    async function initRoutes() {
      try {
        const loadedRoutes = await RouteService.getRoutes('ALL');
        if (loadedRoutes.length > 0) {
          setRoutes(loadedRoutes);
          setSelectedRouteId(loadedRoutes[0].id);
        }

        const fleet = await FleetService.getFleet();
        setAvailableVehicles(
          fleet.map((v) => ({ plate: v.plateNumber, type: v.vehicleType || 'BUS' }))
        );

        const { drivers } = await DriverService.getCrew();
        setAvailableDrivers(drivers.map((d) => ({ name: d.fullName, phone: d.phone || '' })));
      } catch (err) {
        console.warn('[RoutesPage] Init error:', err);
      }
    }

    initRoutes();
  }, []);

  const filteredRoutes = routes.filter((r) =>
    sessionFilter === 'ALL' ? true : r.sessionType === sessionFilter
  );

  const activeRoute =
    filteredRoutes.find((r) => r.id === selectedRouteId) || filteredRoutes[0] || routes[0];
  activeRouteRef.current = activeRoute;

  const updateMapLayersRef = useRef<(route: RouteItem | undefined) => void>(() => {});

  const updateMapLayers = (route: RouteItem | undefined) => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (!route) {
      const routeSource = map.getSource('route-path') as maplibregl.GeoJSONSource | undefined;
      if (routeSource) {
        routeSource.setData({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [] },
        });
      }
      const geofenceSource = map.getSource('route-geofences') as maplibregl.GeoJSONSource | undefined;
      if (geofenceSource) {
        geofenceSource.setData({ type: 'FeatureCollection', features: [] });
      }
      return;
    }

    const isMorning = route.sessionType === 'MORNING';
    const primaryColor = isMorning ? '#f59e0b' : '#6366f1';

    const coords: [number, number][] = (route.stops || []).map((s) => [s.longitude, s.latitude]);
    const routeSource = map.getSource('route-path') as maplibregl.GeoJSONSource | undefined;
    if (routeSource) {
      routeSource.setData({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
      });
    }

    if (map.getLayer('route-line')) {
      map.setPaintProperty('route-line', 'line-color', primaryColor);
    }

    const geofenceFeatures = (route.stops || []).map((stop) => {
      const circleCoords = createCirclePolygon(
        [stop.longitude, stop.latitude],
        stop.geofenceRadiusMeters
      );
      return {
        type: 'Feature' as const,
        properties: { name: stop.name, radius: stop.geofenceRadiusMeters },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [circleCoords],
        },
      };
    });

    const geofenceSource = map.getSource('route-geofences') as maplibregl.GeoJSONSource | undefined;
    if (geofenceSource) {
      geofenceSource.setData({
        type: 'FeatureCollection',
        features: geofenceFeatures,
      });
    }

    (route.stops || []).forEach((stop) => {
      const el = document.createElement('div');
      el.className = 'route-stop-marker';
      el.style.width = '30px';
      el.style.height = '30px';
      el.style.borderRadius = '50%';
      el.style.backgroundColor = primaryColor;
      el.style.border = '2.5px solid #ffffff';
      el.style.boxShadow = '0 2px 8px rgba(0,0,0,0.35)';
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.fontWeight = '800';
      el.style.color = '#ffffff';
      el.style.fontSize = '12px';
      el.style.cursor = 'grab';
      el.title = `Stop ${stop.sequenceIndex}: ${stop.name} (Drag to adjust coordinates)`;
      el.innerText = `${stop.sequenceIndex}`;

      const marker = new maplibregl.Marker({ element: el, draggable: true })
        .setLngLat([stop.longitude, stop.latitude])
        .addTo(map);

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        handleUpdateStopCoordinates(
          stop.id,
          Number(lngLat.lat.toFixed(6)),
          Number(lngLat.lng.toFixed(6))
        );
      });

      markersRef.current.push(marker);
    });

    if (coords.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      coords.forEach((coord) => bounds.extend(coord));
      map.fitBounds(bounds, { padding: 50, maxZoom: 14.5 });
    }
  };
  updateMapLayersRef.current = updateMapLayers;

  const installCorridorOverlayLayers = (map: maplibregl.Map) => {
    if (!map.getSource('route-geofences')) {
      map.addSource('route-geofences', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer('geofence-fills')) {
      map.addLayer({
        id: 'geofence-fills',
        type: 'fill',
        source: 'route-geofences',
        paint: { 'fill-color': '#0284c7', 'fill-opacity': 0.16 },
      });
    }
    if (!map.getLayer('geofence-lines')) {
      map.addLayer({
        id: 'geofence-lines',
        type: 'line',
        source: 'route-geofences',
        paint: { 'line-color': '#0284c7', 'line-width': 1.5, 'line-dasharray': [2, 2] },
      });
    }
    if (!map.getSource('route-path')) {
      map.addSource('route-path', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [] },
        },
      });
    }
    if (!map.getLayer('route-line-halo')) {
      map.addLayer({
        id: 'route-line-halo',
        type: 'line',
        source: 'route-path',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.85 },
      });
    }
    if (!map.getLayer('route-line')) {
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route-path',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#f59e0b', 'line-width': 4.5 },
      });
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOffline = () => {
      setBasemapStatus((prev) => (prev === 'WEBGL_FALLBACK' ? prev : 'OFFLINE'));
    };
    const handleOnline = () => {
      setBasemapStatus((prev) =>
        prev === 'OFFLINE' ? 'TILES_UNAVAILABLE' : prev
      );
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || viewMode === 'SCHEMATIC') return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    tileErrorCountRef.current = 0;
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    setBasemapStatus(isOnline ? 'LOADING' : 'OFFLINE');

    const workerUrl = process.env.NEXT_PUBLIC_MAPLIBRE_WORKER_URL || '/maplibre-gl-worker.mjs';
    maplibregl.setWorkerUrl(workerUrl);

    const styleSpec: string | maplibregl.StyleSpecification = process.env.NEXT_PUBLIC_MAPTILER_KEY
      ? `https://api.maptiler.com/maps/streets-v2/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_KEY}`
      : process.env.NEXT_PUBLIC_MAPLIBRE_STYLE_URL
        ? process.env.NEXT_PUBLIC_MAPLIBRE_STYLE_URL
        : buildResilientBasemapStyle(isOnline);

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: styleSpec,
        center: [78.3908, 17.4485],
        zoom: 12.5,
      });
    } catch (err) {
      console.warn('[RoutesPage] WebGL map initialization unavailable, engaging SVG schematic corridor:', err);
      setBasemapStatus('WEBGL_FALLBACK');
      setViewMode('SCHEMATIC');
      return;
    }

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');

    map.on('load', () => {
      installCorridorOverlayLayers(map);
      mapRef.current = map;
      setBasemapStatus((prev) =>
        prev === 'OFFLINE' || prev === 'TILES_UNAVAILABLE'
          ? prev
          : isOnline
            ? 'STREET_TILES'
            : 'OFFLINE'
      );
      updateMapLayersRef.current(activeRouteRef.current);
    });

    map.on('error', (evt: any) => {
      const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
      tileErrorCountRef.current += 1;
      if (offlineNow || tileErrorCountRef.current >= 2) {
        setBasemapStatus(offlineNow ? 'OFFLINE' : 'TILES_UNAVAILABLE');
        try {
          if (map.getLayer('osm-streets-layer')) {
            map.removeLayer('osm-streets-layer');
          }
          if (!mapRef.current && map.isStyleLoaded()) {
            installCorridorOverlayLayers(map);
            mapRef.current = map;
            updateMapLayersRef.current(activeRouteRef.current);
          }
        } catch {
          // Safe guard if remote style itself failed to parse; switch to local schematic style
          try {
            map.setStyle(buildResilientBasemapStyle(false));
            map.once('styledata', () => {
              installCorridorOverlayLayers(map);
              mapRef.current = map;
              updateMapLayersRef.current(activeRouteRef.current);
            });
          } catch {
            setBasemapStatus('WEBGL_FALLBACK');
            setViewMode('SCHEMATIC');
          }
        }
      } else if (evt?.error) {
        console.warn('[RoutesPage] Basemap tile warning:', evt.error?.message || evt.error);
      }
    });

    map.on('click', (e: any) => {
      const lat = Number(e.lngLat.lat.toFixed(6));
      const lng = Number(e.lngLat.lng.toFixed(6));
      setStopLat(lat.toString());
      setStopLng(lng.toString());

      if (clickMarkerRef.current) {
        clickMarkerRef.current.setLngLat([lng, lat]);
      } else {
        const pinEl = document.createElement('div');
        pinEl.style.width = '14px';
        pinEl.style.height = '14px';
        pinEl.style.borderRadius = '50%';
        pinEl.style.backgroundColor = '#ef4444';
        pinEl.style.border = '2px solid #ffffff';
        pinEl.style.boxShadow = '0 0 10px rgba(239, 68, 68, 0.8)';

        clickMarkerRef.current = new maplibregl.Marker({ element: pinEl })
          .setLngLat([lng, lat])
          .addTo(map);
      }
    });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        try {
          map.resize();
        } catch {
          // Ignore resize after unmount
        }
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      clickMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [viewMode, tileRetryNonce]);

  useEffect(() => {
    updateMapLayersRef.current(activeRoute);
  }, [activeRoute]);

  const handleUpdateStopCoordinates = (stopId: string, newLat: number, newLng: number) => {
    const targetId = activeRouteRef.current?.id;
    if (!targetId) return;

    setRoutes((prevRoutes) => {
      const updated = prevRoutes.map((r) => {
        if (r.id === targetId) {
          const updatedStops = r.stops.map((s) =>
            s.id === stopId ? { ...s, latitude: newLat, longitude: newLng } : s
          );
          return { ...r, stops: updatedStops };
        }
        return r;
      });
      RouteService.persistRoutes(updated);
      return updated;
    });
  };

  const handleAddStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stopName || !activeRoute) return;

    const newStop: RouteStopItem = {
      id: `st-${Date.now()}`,
      name: stopName.trim(),
      latitude: parseFloat(stopLat) || 17.4485,
      longitude: parseFloat(stopLng) || 78.3908,
      geofenceRadiusMeters: stopRadius,
      plannedArrivalTime: stopTime,
      sequenceIndex: activeRoute.stops.length + 1,
    };

    const updatedRoutes = routes.map((r) =>
      r.id === activeRoute.id ? { ...r, stops: [...r.stops, newStop] } : r
    );

    setRoutes(updatedRoutes);
    RouteService.persistRoutes(updatedRoutes);
    setStopName('');

    if (clickMarkerRef.current) {
      clickMarkerRef.current.remove();
      clickMarkerRef.current = null;
    }
  };

  const handleMoveStop = (index: number, direction: 'UP' | 'DOWN') => {
    if (!activeRoute) return;
    const stops = [...activeRoute.stops];
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= stops.length) return;

    const temp = stops[index];
    stops[index] = stops[targetIndex];
    stops[targetIndex] = temp;
    stops.forEach((s, idx) => {
      s.sequenceIndex = idx + 1;
    });

    const updatedRoutes = routes.map((r) =>
      r.id === activeRoute.id ? { ...r, stops } : r
    );
    setRoutes(updatedRoutes);
    RouteService.persistRoutes(updatedRoutes);
  };

  const handleDeleteStop = (stopId: string) => {
    if (!activeRoute) return;
    const stops = activeRoute.stops
      .filter((s) => s.id !== stopId)
      .map((s, idx) => ({ ...s, sequenceIndex: idx + 1 }));

    const updatedRoutes = routes.map((r) =>
      r.id === activeRoute.id ? { ...r, stops } : r
    );
    setRoutes(updatedRoutes);
    RouteService.persistRoutes(updatedRoutes);
  };

  const handleFlyToStop = (stop: RouteStopItem) => {
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: [stop.longitude, stop.latitude],
        zoom: 15,
        speed: 1.4,
      });
    }
  };

  const handleSaveRouteGeometry = async () => {
    if (!activeRoute) return;
    try {
      await RouteService.saveRouteStops(activeRoute.id, activeRoute.stops);
      RouteService.persistRoutes(routes);
      setToast({
        type: 'success',
        message: `Saved ${activeRoute.stops.length} stops and vector geometry for ${activeRoute.name}.`,
      });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Failed to save route geometry.' });
    }
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRouteName) return;

    try {
      const created = await RouteService.createRoute({
        name: newRouteName.trim(),
        sessionType: newSessionType,
        assignedVehicle: newVehicle || 'Unassigned Vehicle',
        assignedDriver: newDriver || 'Unassigned Driver',
      });

      const updated = [created, ...routes.filter((r) => r.id !== created.id)];
      setRoutes(updated);
      setSelectedRouteId(created.id);
      setIsAddRouteModalOpen(false);
      setNewRouteName('');
      setToast({ type: 'success', message: `Initialized route corridor "${created.name}".` });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Failed to create route.' });
    }
  };

  const handleSaveRouteMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRouteMeta) return;
    await RouteService.updateRoute(editingRouteMeta);
    setRoutes((prev) => prev.map((r) => (r.id === editingRouteMeta.id ? editingRouteMeta : r)));
    setToast({ type: 'success', message: `Updated route "${editingRouteMeta.name}".` });
    setEditingRouteMeta(null);
  };

  const handleCreateReversedCorridor = async () => {
    if (!activeRoute) return;
    const mirrored = await RouteService.createReversedCorridor(activeRoute);
    setRoutes((prev) => [mirrored, ...prev.filter((r) => r.id !== mirrored.id)]);
    setSelectedRouteId(mirrored.id);
    setToast({
      type: 'success',
      message: `Generated reversed ${mirrored.sessionType} corridor "${mirrored.name}" with ${mirrored.stops.length} stops.`,
    });
  };

  const handleDeleteRoute = async (route: RouteItem) => {
    await RouteService.deleteRoute(route.id);
    const remaining = routes.filter((r) => r.id !== route.id);
    setRoutes(remaining);
    setSelectedRouteId(remaining[0]?.id || '');
    setToast({ type: 'info', message: `Deleted route "${route.name}".` });
  };

  const handleExportRoutesCsv = () => {
    const rows = routes.flatMap((r, rIdx) =>
      r.stops.map((st) => ({
        route_code: `RT-${String(rIdx + 1).padStart(2, '0')}`,
        route_name: r.name,
        session_type: r.sessionType,
        stop_sequence: String(st.sequenceIndex),
        stop_name: st.name,
        scheduled_pickup_time: st.plannedArrivalTime,
        latitude: String(st.latitude),
        longitude: String(st.longitude),
        geofence_radius_meters: String(st.geofenceRadiusMeters),
      }))
    );
    triggerCsvDownload(`routes_and_stops_${new Date().toISOString().slice(0, 10)}.csv`, buildCsvString('routes', rows));
  };

  return (
    <div className="space-y-6">
      <Header
        title="Route Builder & Stop Management"
        subtitle="MapLibre GL vector GIS editor with draggable markers, geofence corridors, and morning/afternoon shifts"
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportRoutesCsv}
              disabled={routes.length === 0}
              className="flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleSaveRouteGeometry}
              disabled={!activeRoute}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-sm disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Geometry</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddRouteModalOpen(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Route</span>
            </button>
          </div>
        }
      />

      <div className="px-6">
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </div>

      {/* Shift Filter Tabs */}
      <div className="px-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
          <button
            type="button"
            onClick={() => setSessionFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              sessionFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Shifts ({routes.length})
          </button>
          <button
            type="button"
            onClick={() => setSessionFilter('MORNING')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
              sessionFilter === 'MORNING'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Morning ({routes.filter((r) => r.sessionType === 'MORNING').length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSessionFilter('AFTERNOON')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
              sessionFilter === 'AFTERNOON'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sunset className="w-3.5 h-3.5" />
            <span>Afternoon ({routes.filter((r) => r.sessionType === 'AFTERNOON').length})</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-mono">
          Click map to pin coordinate &bull; Drag stop markers to update location
        </div>
      </div>

      <div className="px-6 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 5 Cols */}
        <div className="lg:col-span-5 space-y-4">
          {!activeRoute ? (
            <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm text-center">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
                <MapPin className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No Routes Configured</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Create independent morning pickup and afternoon drop transit lines with geofenced stops.
              </p>
              <button
                type="button"
                onClick={() => setIsAddRouteModalOpen(true)}
                className="mt-4 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition shadow-sm inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Route</span>
              </button>
            </div>
          ) : (
            <>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Active Route Corridor
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCreateReversedCorridor}
                      title="Generate reversed Morning/Afternoon mirror route"
                      className="px-2 py-1 rounded-md bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>Mirror Shift</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRouteMeta({ ...activeRoute })}
                      title="Edit Route Metadata"
                      className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRoute(activeRoute)}
                      title="Delete Route"
                      className="p-1.5 rounded-md bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <select
                  value={activeRoute.id}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900"
                >
                  {filteredRoutes.map((r) => (
                    <option key={r.id} value={r.id}>
                      [{r.sessionType === 'MORNING' ? 'Morning' : 'Afternoon'}] {r.name}
                    </option>
                  ))}
                </select>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5">
                  <div className="flex items-center space-x-2 text-slate-700">
                    <Bus className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="font-semibold">Vehicle:</span>
                    <span className="truncate font-mono">{activeRoute.assignedVehicle}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-slate-700">
                    <User className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="font-semibold">Driver:</span>
                    <span className="truncate">{activeRoute.assignedDriver}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-slate-700">
                    {activeRoute.sessionType === 'MORNING' ? (
                      <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    ) : (
                      <Sunset className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    )}
                    <span className="font-semibold">Shift:</span>
                    <span className="font-bold text-slate-900">{activeRoute.sessionType}</span>
                  </div>
                </div>
              </div>

              {/* Stops List */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-3.5 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Navigation className="w-4 h-4 text-amber-500" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Sequenced Stops ({activeRoute.stops.length})
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">
                    Draggable Markers
                  </span>
                </div>

                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {activeRoute.stops.map((stop, index) => (
                    <div
                      key={stop.id}
                      className="p-3 hover:bg-slate-50/80 transition flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px] flex items-center justify-center shrink-0 shadow-sm">
                          {stop.sequenceIndex}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{stop.name}</p>
                          <div className="text-[10px] text-slate-500 font-mono flex items-center space-x-1.5 flex-wrap">
                            <span>ETA: {stop.plannedArrivalTime}</span>
                            <span>&bull;</span>
                            <span>{stop.geofenceRadiusMeters}m geofence</span>
                            <span>&bull;</span>
                            <span className="text-slate-400">
                              ({stop.latitude.toFixed(4)}, {stop.longitude.toFixed(4)})
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleFlyToStop(stop)}
                          title="Focus on Map"
                          className="p-1 hover:bg-slate-200 text-slate-500 rounded"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingStop(stop)}
                          title="Edit Coordinates"
                          className="p-1 hover:bg-slate-200 text-slate-500 rounded"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveStop(index, 'UP')}
                          disabled={index === 0}
                          title="Move Up"
                          className="p-1 hover:bg-slate-200 text-slate-500 disabled:opacity-30 rounded"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveStop(index, 'DOWN')}
                          disabled={index === activeRoute.stops.length - 1}
                          title="Move Down"
                          className="p-1 hover:bg-slate-200 text-slate-500 disabled:opacity-30 rounded"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStop(stop.id)}
                          title="Delete Stop"
                          className="p-1 hover:bg-rose-100 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quick Add Stop Form */}
                <form
                  onSubmit={handleAddStop}
                  className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700 block">
                      Pin New Stop to Route
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ({stopLat}, {stopLng})
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    value={stopName}
                    onChange={(e) => setStopName(e.target.value)}
                    placeholder="Stop name (e.g. Apollo Cradle Road)"
                    className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500 block">Planned ETA</label>
                      <input
                        type="time"
                        required
                        value={stopTime}
                        onChange={(e) => setStopTime(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded px-2 py-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block">
                        Geofence ({stopRadius}m)
                      </label>
                      <input
                        type="range"
                        min={50}
                        max={300}
                        step={25}
                        value={stopRadius}
                        onChange={(e) => setStopRadius(parseInt(e.target.value, 10))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500 block">Latitude</label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={stopLat}
                        onChange={(e) => setStopLat(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded px-2 py-1 font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block">Longitude</label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={stopLng}
                        onChange={(e) => setStopLng(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded px-2 py-1 font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded transition shadow-sm"
                  >
                    Add Sequenced Stop
                  </button>
                </form>
              </div>
            </>
          )}
        </div>

        {/* Right 7 Cols: Interactive MapLibre GL Canvas + Resilient Schematic Corridor Fallback */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[500px] lg:h-[640px]">
          <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-xs font-bold text-slate-800">
                Route GIS Canvas &amp; Geofence Corridor
              </span>
            </div>
            <div className="flex items-center flex-wrap gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                {activeRoute ? `${activeRoute.sessionType} SHIFT` : 'NO ROUTE'}
              </span>
              {basemapStatus !== 'WEBGL_FALLBACK' && (
                <button
                  type="button"
                  onClick={() => setViewMode((m) => (m === 'MAP' ? 'SCHEMATIC' : 'MAP'))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition"
                >
                  <Layers className="w-3.5 h-3.5 text-slate-500" />
                  <span>{viewMode === 'MAP' ? 'Schematic View' : 'Street Map View'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Honest Tile / Network / WebGL Status Strip (BUG-033 Fix) */}
          {(basemapStatus === 'TILES_UNAVAILABLE' ||
            basemapStatus === 'OFFLINE' ||
            basemapStatus === 'WEBGL_FALLBACK') && (
            <div
              role="status"
              data-testid="basemap-fallback-banner"
              className="px-3.5 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950"
            >
              <div className="flex items-center gap-2">
                {basemapStatus === 'OFFLINE' ? (
                  <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                )}
                <span className="font-semibold">
                  {basemapStatus === 'OFFLINE'
                    ? 'Network offline — showing local geofence corridor & stop coordinates (no live bus positions fabricated).'
                    : basemapStatus === 'WEBGL_FALLBACK'
                      ? 'WebGL canvas unavailable — showing interactive schematic route corridor & sequenced stops.'
                      : 'External street tiles unavailable — showing local schematic geofence corridor.'}
                </span>
              </div>
              {basemapStatus !== 'WEBGL_FALLBACK' && (
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('MAP');
                    setTileRetryNonce((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry Street Tiles</span>
                </button>
              )}
            </div>
          )}

          <div className="flex-1 relative w-full h-full bg-slate-100">
            {viewMode === 'MAP' ? (
              <>
                {/* Subtle Coordinate Grid Backdrop visible when street tiles are loading or unavailable */}
                {(basemapStatus === 'LOADING' ||
                  basemapStatus === 'TILES_UNAVAILABLE' ||
                  basemapStatus === 'OFFLINE') && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none z-0 opacity-60"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
                      backgroundSize: '36px 36px',
                    }}
                  />
                )}

                <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

                <div className="absolute top-3 left-3 z-10 bg-slate-900/88 backdrop-blur border border-slate-700/80 p-2.5 rounded-lg text-xs text-slate-200 shadow-xl space-y-1 max-w-xs">
                  <div className="flex items-center space-x-1.5 font-bold text-amber-400">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Geofence Buffers Active</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {activeRoute
                      ? `${activeRoute.stops.length} stops mapped (${activeRoute.assignedVehicle || 'Unassigned Bus'}). Drag markers to fine-tune coords.`
                      : 'Create a route to add sequenced stops.'}
                  </p>
                  <span
                    data-testid="basemap-engine-status"
                    className={`text-[10px] font-mono block ${
                      basemapStatus === 'STREET_TILES'
                        ? 'text-emerald-400'
                        : basemapStatus === 'LOADING'
                          ? 'text-sky-300'
                          : 'text-amber-300'
                    }`}
                  >
                    {basemapStatus === 'LOADING'
                      ? 'Loading Street Tiles...'
                      : basemapStatus === 'STREET_TILES'
                        ? process.env.NEXT_PUBLIC_MAPTILER_KEY
                          ? 'MapTiler Vector Streets Active'
                          : 'OpenStreetMap Street Tiles Active'
                        : basemapStatus === 'OFFLINE'
                          ? 'Offline Schematic Corridor Active'
                          : 'Schematic Corridor Fallback Active'}
                  </span>
                </div>
              </>
            ) : (
              /* Interactive SVG Schematic Corridor & Stop Matrix (Zero external tiles or WebGL required) */
              <div
                data-testid="schematic-corridor-fallback"
                className="absolute inset-0 w-full h-full p-4 flex flex-col justify-between overflow-y-auto bg-slate-50"
              >
                {!activeRoute || activeRoute.stops.length === 0 ? (
                  <div className="m-auto text-center space-y-2 max-w-sm">
                    <MapPin className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">No Sequenced Stops to Plot</p>
                    <p className="text-xs text-slate-500">
                      Add sequenced stops in the left panel to render the geofenced route corridor.
                    </p>
                  </div>
                ) : (
                  (() => {
                    const stops = activeRoute.stops;
                    const lats = stops.map((s) => s.latitude);
                    const lngs = stops.map((s) => s.longitude);
                    const minLat = Math.min(...lats);
                    const maxLat = Math.max(...lats);
                    const minLng = Math.min(...lngs);
                    const maxLng = Math.max(...lngs);
                    const latSpan = Math.max(0.004, maxLat - minLat);
                    const lngSpan = Math.max(0.004, maxLng - minLng);
                    const pad = 48;
                    const width = 640;
                    const height = 340;
                    const strokeColor =
                      activeRoute.sessionType === 'MORNING' ? '#f59e0b' : '#6366f1';

                    const projected = stops.map((s) => ({
                      stop: s,
                      x: pad + ((s.longitude - minLng) / lngSpan) * (width - pad * 2),
                      y: height - pad - ((s.latitude - minLat) / latSpan) * (height - pad * 2),
                    }));
                    const polylinePoints = projected.map((p) => `${p.x},${p.y}`).join(' ');

                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs">
                          <div className="flex items-center gap-3 text-slate-700">
                            <span className="font-bold text-slate-900">{activeRoute.name}</span>
                            <span className="font-mono text-slate-500">
                              Bus: {activeRoute.assignedVehicle || 'Unassigned'}
                            </span>
                            <span className="text-slate-500">
                              Driver: {activeRoute.assignedDriver || 'Unassigned'}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500">
                            Live GPS telemetry: Standby (Route configuration view)
                          </span>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-2 shadow-inner">
                          <svg
                            viewBox={`0 0 ${width} ${height}`}
                            className="w-full h-[280px] select-none"
                            role="img"
                            aria-label={`Schematic route map for ${activeRoute.name} with ${stops.length} stops`}
                          >
                            <defs>
                              <pattern id="corridorGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                                <path
                                  d="M 32 0 L 0 0 0 32"
                                  fill="none"
                                  stroke="#e2e8f0"
                                  strokeWidth="1"
                                />
                              </pattern>
                            </defs>
                            <rect width={width} height={height} fill="url(#corridorGrid)" rx="8" />

                            {projected.length >= 2 && (
                              <>
                                <polyline
                                  fill="none"
                                  stroke="#ffffff"
                                  strokeWidth="9"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  points={polylinePoints}
                                />
                                <polyline
                                  fill="none"
                                  stroke={strokeColor}
                                  strokeWidth="4.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  points={polylinePoints}
                                />
                              </>
                            )}

                            {projected.map(({ stop, x, y }) => {
                              const radiusPx = Math.min(40, Math.max(18, stop.geofenceRadiusMeters / 5));
                              return (
                                <g
                                  key={stop.id}
                                  onClick={() => setEditingStop({ ...stop })}
                                  className="cursor-pointer"
                                >
                                  <circle
                                    cx={x}
                                    cy={y}
                                    r={radiusPx}
                                    fill="rgba(2, 132, 199, 0.14)"
                                    stroke="#0284c7"
                                    strokeWidth="1.25"
                                    strokeDasharray="3 3"
                                  />
                                  <circle
                                    cx={x}
                                    cy={y}
                                    r="14"
                                    fill={strokeColor}
                                    stroke="#ffffff"
                                    strokeWidth="2.5"
                                  />
                                  <text
                                    x={x}
                                    y={y + 4}
                                    textAnchor="middle"
                                    fill="#ffffff"
                                    fontSize="11"
                                    fontWeight="800"
                                  >
                                    {stop.sequenceIndex}
                                  </text>
                                  <text
                                    x={x}
                                    y={Math.max(14, y - 20)}
                                    textAnchor="middle"
                                    fill="#0f172a"
                                    fontSize="11"
                                    fontWeight="700"
                                  >
                                    {stop.name}
                                  </text>
                                </g>
                              );
                            })}
                          </svg>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {stops.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setEditingStop({ ...s })}
                              className="text-left bg-white hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs flex items-center justify-between transition"
                            >
                              <span className="font-bold text-slate-800 truncate">
                                #{s.sequenceIndex} {s.name}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500 shrink-0 ml-2">
                                {s.plannedArrivalTime} &bull; {s.geofenceRadiusMeters}m
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            <div className="absolute bottom-3 left-3 z-10 bg-white/92 backdrop-blur border border-slate-200 px-3 py-1.5 rounded-lg text-[11px] text-slate-700 shadow flex items-center space-x-3 pointer-events-none">
              <div className="flex items-center space-x-1">
                <span className="w-3 h-3 rounded-full bg-amber-500 inline-block border border-white" />
                <span>Stop</span>
              </div>
              <div className="flex items-center space-x-1">
                <span className="w-3 h-1 bg-amber-500 inline-block" />
                <span>Route Line</span>
              </div>
              <div className="flex items-center space-x-1">
                <span className="w-3 h-3 rounded-full bg-sky-200 border border-sky-500 inline-block" />
                <span>Geofence</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Stop Modal */}
      {editingStop && activeRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm text-slate-900">Edit Stop Coordinates</h3>
              <button
                type="button"
                onClick={() => setEditingStop(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Stop Name</label>
                <input
                  type="text"
                  value={editingStop.name}
                  onChange={(e) => setEditingStop({ ...editingStop, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={editingStop.latitude}
                    onChange={(e) =>
                      setEditingStop({
                        ...editingStop,
                        latitude: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={editingStop.longitude}
                    onChange={(e) =>
                      setEditingStop({
                        ...editingStop,
                        longitude: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">ETA Time</label>
                  <input
                    type="time"
                    value={editingStop.plannedArrivalTime}
                    onChange={(e) =>
                      setEditingStop({ ...editingStop, plannedArrivalTime: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Geofence (m)</label>
                  <input
                    type="number"
                    value={editingStop.geofenceRadiusMeters}
                    onChange={(e) =>
                      setEditingStop({
                        ...editingStop,
                        geofenceRadiusMeters: parseInt(e.target.value, 10) || 100,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStop(null)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoutes((prev) => {
                      const updated = prev.map((r) =>
                        r.id === activeRoute.id
                          ? {
                              ...r,
                              stops: r.stops.map((s) =>
                                s.id === editingStop.id ? editingStop : s
                              ),
                            }
                          : r
                      );
                      RouteService.persistRoutes(updated);
                      return updated;
                    });
                    setEditingStop(null);
                  }}
                  className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded shadow-sm"
                >
                  Apply Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Route Metadata Modal */}
      {editingRouteMeta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Edit Route Assignment</h3>
              <button
                type="button"
                onClick={() => setEditingRouteMeta(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRouteMeta} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Route Name</label>
                <input
                  type="text"
                  required
                  value={editingRouteMeta.name}
                  onChange={(e) =>
                    setEditingRouteMeta({ ...editingRouteMeta, name: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Assign Bus</label>
                  <select
                    value={editingRouteMeta.assignedVehicle}
                    onChange={(e) =>
                      setEditingRouteMeta({
                        ...editingRouteMeta,
                        assignedVehicle: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono"
                  >
                    <option value="Unassigned Vehicle">-- Unassigned --</option>
                    {availableVehicles.map((v) => (
                      <option key={v.plate} value={v.plate}>
                        {v.plate} ({v.type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Assign Driver</label>
                  <select
                    value={editingRouteMeta.assignedDriver}
                    onChange={(e) =>
                      setEditingRouteMeta({
                        ...editingRouteMeta,
                        assignedDriver: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                  >
                    <option value="Unassigned Driver">-- Unassigned --</option>
                    {availableDrivers.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingRouteMeta(null)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg shadow-sm"
                >
                  Save Route
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Route Modal */}
      {isAddRouteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">
                Define New Transportation Route
              </h3>
              <button
                type="button"
                onClick={() => setIsAddRouteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoute} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Route Corridor Name *
                </label>
                <input
                  type="text"
                  required
                  value={newRouteName}
                  onChange={(e) => setNewRouteName(e.target.value)}
                  placeholder="e.g. Route 104 - Hitec City Express"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Shift / Session Type *
                </label>
                <select
                  value={newSessionType}
                  onChange={(e) => setNewSessionType(e.target.value as TripSessionType)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                >
                  <option value="MORNING">Morning Pickup Shift</option>
                  <option value="AFTERNOON">Afternoon Drop Shift</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Assign Bus / Van
                  </label>
                  <select
                    value={newVehicle}
                    onChange={(e) => setNewVehicle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                  >
                    <option value="">-- Unassigned --</option>
                    {availableVehicles.map((v) => (
                      <option key={v.plate} value={v.plate}>
                        {v.plate} ({v.type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Assign Driver</label>
                  <select
                    value={newDriver}
                    onChange={(e) => setNewDriver(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="">-- Unassigned --</option>
                    {availableDrivers.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddRouteModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
                >
                  Initialize Route
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
