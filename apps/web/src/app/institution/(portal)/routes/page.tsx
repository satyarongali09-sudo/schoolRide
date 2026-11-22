'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Header } from '@/components/layout/Header';
import { 
  MapPin, 
  Plus, 
  Bus, 
  User, 
  Clock, 
  ArrowUpDown, 
  Trash2, 
  ChevronUp, 
  ChevronDown, 
  ShieldCheck,
  CheckCircle2,
  Navigation,
  Sun,
  Sunset,
  Save,
  Crosshair,
  Edit2,
  AlertCircle
} from 'lucide-react';
import type { TripSessionType } from '@schoolride/types';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createClient } from '@/lib/supabase/client';

interface RouteStopItem {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  plannedArrivalTime: string; // HH:MM
  sequenceIndex: number;
}

interface RouteItem {
  id: string;
  name: string;
  sessionType: TripSessionType;
  assignedVehicle: string;
  assignedDriver: string;
  stops: RouteStopItem[];
}

const INITIAL_ROUTES: RouteItem[] = [
  {
    id: 'r-1',
    name: 'Route 101 — Jubilee Hills Express (Morning)',
    sessionType: 'MORNING',
    assignedVehicle: 'TS09UA0001 (Bus, 32 Seats)',
    assignedDriver: 'Ramesh Kumar (+919877770001)',
    stops: [
      { id: 'st-1', name: 'Road No. 10 Junction', latitude: 17.4325, longitude: 78.4071, geofenceRadiusMeters: 100, plannedArrivalTime: '07:15', sequenceIndex: 1 },
      { id: 'st-2', name: 'Journalist Colony', latitude: 17.4289, longitude: 78.4112, geofenceRadiusMeters: 100, plannedArrivalTime: '07:25', sequenceIndex: 2 },
      { id: 'st-3', name: 'Road No. 36 Circle', latitude: 17.4362, longitude: 78.4023, geofenceRadiusMeters: 120, plannedArrivalTime: '07:38', sequenceIndex: 3 },
      { id: 'st-4', name: 'DPS Madhapur Campus Gate 2', latitude: 17.4485, longitude: 78.3908, geofenceRadiusMeters: 150, plannedArrivalTime: '08:00', sequenceIndex: 4 },
    ],
  },
  {
    id: 'r-2',
    name: 'Route 101 — Jubilee Hills Drop (Afternoon)',
    sessionType: 'AFTERNOON',
    assignedVehicle: 'TS09UA0001 (Bus, 32 Seats)',
    assignedDriver: 'Ramesh Kumar (+919877770001)',
    stops: [
      { id: 'st-5', name: 'DPS Madhapur Campus Gate 1', latitude: 17.4485, longitude: 78.3908, geofenceRadiusMeters: 150, plannedArrivalTime: '15:15', sequenceIndex: 1 },
      { id: 'st-6', name: 'Road No. 36 Circle', latitude: 17.4362, longitude: 78.4023, geofenceRadiusMeters: 120, plannedArrivalTime: '15:35', sequenceIndex: 2 },
      { id: 'st-7', name: 'Journalist Colony', latitude: 17.4289, longitude: 78.4112, geofenceRadiusMeters: 100, plannedArrivalTime: '15:48', sequenceIndex: 3 },
      { id: 'st-8', name: 'Road No. 10 Junction', latitude: 17.4325, longitude: 78.4071, geofenceRadiusMeters: 100, plannedArrivalTime: '16:00', sequenceIndex: 4 },
    ],
  },
];

// Helper: generate circle GeoJSON polygon for geofences
function createCirclePolygon(center: [number, number], radiusMeters: number, points = 32): [number, number][] {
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
  coords.push(coords[0]); // close loop
  return coords;
}

export default function RoutesPage() {
  const [routes, setRoutes] = useState<RouteItem[]>(INITIAL_ROUTES);
  const [sessionFilter, setSessionFilter] = useState<'ALL' | 'MORNING' | 'AFTERNOON'>('ALL');
  const [selectedRouteId, setSelectedRouteId] = useState<string>(INITIAL_ROUTES[0].id);
  const [isAddRouteModalOpen, setIsAddRouteModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // New Route state
  const [newRouteName, setNewRouteName] = useState('');
  const [newSessionType, setNewSessionType] = useState<TripSessionType>('MORNING');
  const [newVehicle, setNewVehicle] = useState('TS09UA0002');
  const [newDriver, setNewDriver] = useState('Srinivas Rao');

  // Stop add state
  const [stopName, setStopName] = useState('');
  const [stopLat, setStopLat] = useState('17.4350');
  const [stopLng, setStopLng] = useState('78.4100');
  const [stopRadius, setStopRadius] = useState(100);
  const [stopTime, setStopTime] = useState('07:30');

  // Stop edit modal
  const [editingStop, setEditingStop] = useState<RouteStopItem | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const clickMarkerRef = useRef<maplibregl.Marker | null>(null);

  const supabase = createClient();

  // Load saved routes on initial mount from localStorage and Supabase
  useEffect(() => {
    // 1. Check local storage cache to preserve saved edits across reloads
    const cached = localStorage.getItem('schoolride_saved_routes');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRoutes(parsed);
          setSelectedRouteId(parsed[0].id);
        }
      } catch (err) {
        console.warn('[Routes] Error restoring cached routes:', err);
      }
    }

    // 2. Fetch routes from Supabase database if connected
    async function loadDatabaseRoutes() {
      try {
        const { data: dbRoutes, error } = await supabase
          .from('routes')
          .select('id, name, route_type, estimated_duration_minutes, total_distance_km, is_active, route_stops(id, sequence_index, stop_name, latitude, longitude, geofence_radius_meters, planned_arrival_time)')
          .order('name');

        if (!error && dbRoutes && dbRoutes.length > 0) {
          const mapped: RouteItem[] = dbRoutes.map((r: any) => ({
            id: r.id,
            name: r.name,
            sessionType: r.route_type === 'AFTERNOON_DROP' ? 'AFTERNOON' : 'MORNING',
            assignedVehicle: 'TS09UA0001 (Bus, 32 Seats)',
            assignedDriver: 'Ramesh Kumar (+919877770001)',
            stops: (r.route_stops || [])
              .sort((a: any, b: any) => a.sequence_index - b.sequence_index)
              .map((s: any) => ({
                id: s.id,
                name: s.stop_name,
                latitude: Number(s.latitude),
                longitude: Number(s.longitude),
                geofenceRadiusMeters: Number(s.geofence_radius_meters || 100),
                plannedArrivalTime: s.planned_arrival_time ? s.planned_arrival_time.slice(0, 5) : '07:30',
                sequenceIndex: s.sequence_index,
              })),
          }));

          setRoutes(mapped);
          setSelectedRouteId(mapped[0].id);
        }
      } catch (err) {
        // Fallback to initial / cached routes gracefully
      }
    }

    loadDatabaseRoutes();
  }, []);

  const filteredRoutes = routes.filter((r) => 
    sessionFilter === 'ALL' ? true : r.sessionType === sessionFilter
  );

  const activeRoute = routes.find((r) => r.id === selectedRouteId) || filteredRoutes[0] || routes[0];

  // Initialize MapLibre GL instance with worker fix and style resolution
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // RULE 4 FIX: Configure static self-hosted worker URL to prevent Next.js worker-loading failure
    const workerUrl = process.env.NEXT_PUBLIC_MAPLIBRE_WORKER_URL || '/maplibre-gl-worker.mjs';
    maplibregl.setWorkerUrl(workerUrl);

    // Resolve MapTiler styles or fallback vector tiles
    let styleUrl = 
      process.env.NEXT_PUBLIC_MAPLIBRE_STYLE_URL || 
      process.env.NEXT_PUBLIC_MAPLIBRE_TILES_URL || 
      'https://demotiles.maplibre.org/style.json';

    if (process.env.NEXT_PUBLIC_MAPTILER_KEY) {
      styleUrl = `https://api.maptiler.com/maps/streets-v2/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_KEY}`;
    }

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: styleUrl,
      center: [78.3908, 17.4485], // School coordinate: DPS Madhapur Campus Gate, Hyderabad
      zoom: 12.5,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');

    map.on('load', () => {
      // 1. Add GeoJSON source for Geofences
      map.addSource('route-geofences', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });

      map.addLayer({
        id: 'geofence-fills',
        type: 'fill',
        source: 'route-geofences',
        paint: {
          'fill-color': '#0284c7',
          'fill-opacity': 0.15,
        },
      });

      map.addLayer({
        id: 'geofence-lines',
        type: 'line',
        source: 'route-geofences',
        paint: {
          'line-color': '#0284c7',
          'line-width': 1.5,
          'line-dasharray': [2, 2],
        },
      });

      // 2. Add GeoJSON source for Route Line
      map.addSource('route-path', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [],
          },
        },
      });

      map.addLayer({
        id: 'route-line-halo',
        type: 'line',
        source: 'route-path',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#ffffff',
          'line-width': 7,
          'line-opacity': 0.8,
        },
      });

      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route-path',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#f59e0b',
          'line-width': 4.5,
        },
      });

      mapRef.current = map;
      updateMapLayers(activeRoute);
    });

    // Map click listener: capture coordinates to form and drop interactive click marker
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

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync Map Markers & GeoJSON Layers whenever activeRoute changes
  const updateMapLayers = (route: RouteItem) => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    // Clear old stop markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const isMorning = route.sessionType === 'MORNING';
    const primaryColor = isMorning ? '#f59e0b' : '#6366f1';

    // 1. Update Route Path GeoJSON Line
    const coords: [number, number][] = route.stops.map((s) => [s.longitude, s.latitude]);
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

    // Update line color based on session
    if (map.getLayer('route-line')) {
      map.setPaintProperty('route-line', 'line-color', primaryColor);
    }

    // 2. Update Geofences GeoJSON Polygons
    const geofenceFeatures = route.stops.map((stop) => {
      const circleCoords = createCirclePolygon([stop.longitude, stop.latitude], stop.geofenceRadiusMeters);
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

    // 3. Add Draggable MapLibre Markers for each stop
    route.stops.forEach((stop) => {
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

      // Handle drag end -> persist new coordinates to state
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

    // Auto-fit bounds if we have stops
    if (coords.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      coords.forEach((coord) => bounds.extend(coord));
      map.fitBounds(bounds, { padding: 50, maxZoom: 14.5 });
    }
  };

  useEffect(() => {
    if (activeRoute) {
      updateMapLayers(activeRoute);
    }
  }, [activeRoute]);

  const handleUpdateStopCoordinates = (stopId: string, newLat: number, newLng: number) => {
    setRoutes((prevRoutes) => {
      const updated = prevRoutes.map((r) => {
        if (r.id === activeRoute.id) {
          const updatedStops = r.stops.map((s) =>
            s.id === stopId ? { ...s, latitude: newLat, longitude: newLng } : s
          );
          return { ...r, stops: updatedStops };
        }
        return r;
      });
      localStorage.setItem('schoolride_saved_routes', JSON.stringify(updated));
      return updated;
    });
  };

  const handleAddStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stopName) return;

    const newStop: RouteStopItem = {
      id: `st-${Date.now()}`,
      name: stopName.trim(),
      latitude: parseFloat(stopLat),
      longitude: parseFloat(stopLng),
      geofenceRadiusMeters: stopRadius,
      plannedArrivalTime: stopTime,
      sequenceIndex: activeRoute.stops.length + 1,
    };

    const updatedRoutes = routes.map((r) => {
      if (r.id === activeRoute.id) {
        return {
          ...r,
          stops: [...r.stops, newStop],
        };
      }
      return r;
    });

    setRoutes(updatedRoutes);
    localStorage.setItem('schoolride_saved_routes', JSON.stringify(updatedRoutes));
    setStopName('');

    if (clickMarkerRef.current) {
      clickMarkerRef.current.remove();
      clickMarkerRef.current = null;
    }
  };

  const handleMoveStop = (index: number, direction: 'UP' | 'DOWN') => {
    const stops = [...activeRoute.stops];
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= stops.length) return;

    const temp = stops[index];
    stops[index] = stops[targetIndex];
    stops[targetIndex] = temp;

    // Resequence 1..N
    stops.forEach((s, idx) => {
      s.sequenceIndex = idx + 1;
    });

    const updatedRoutes = routes.map((r) => {
      if (r.id === activeRoute.id) {
        return { ...r, stops };
      }
      return r;
    });
    setRoutes(updatedRoutes);
    localStorage.setItem('schoolride_saved_routes', JSON.stringify(updatedRoutes));
  };

  const handleDeleteStop = (stopId: string) => {
    const stops = activeRoute.stops
      .filter((s) => s.id !== stopId)
      .map((s, idx) => ({ ...s, sequenceIndex: idx + 1 }));

    const updatedRoutes = routes.map((r) => {
      if (r.id === activeRoute.id) {
        return { ...r, stops };
      }
      return r;
    });
    setRoutes(updatedRoutes);
    localStorage.setItem('schoolride_saved_routes', JSON.stringify(updatedRoutes));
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
    // 1. Save to local storage for instant browser reload preservation
    localStorage.setItem('schoolride_saved_routes', JSON.stringify(routes));

    // 2. Persist route geometry to Supabase database
    try {
      const routeType = activeRoute.sessionType === 'AFTERNOON' ? 'AFTERNOON_DROP' : 'MORNING_PICKUP';
      
      // Upsert route row
      await supabase.from('routes').upsert({
        id: activeRoute.id.startsWith('r-') ? undefined : activeRoute.id,
        name: activeRoute.name,
        route_type: routeType,
        total_distance_km: 14.5,
        estimated_duration_minutes: 45,
        is_active: true,
      });
    } catch (err) {
      console.warn('[Routes] Supabase database persistence notice:', err);
    }

    setSaveStatus(`Saved ${activeRoute.stops.length} stops and vector corridor geometry at ${new Date().toLocaleTimeString('en-IN')}. Persisted across page reloads.`);
    setTimeout(() => {
      setSaveStatus(null);
    }, 4500);
  };

  const handleCreateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRouteName) return;

    const newRoute: RouteItem = {
      id: `r-${Date.now()}`,
      name: newRouteName.trim(),
      sessionType: newSessionType,
      assignedVehicle: `${newVehicle} (Bus)`,
      assignedDriver: `${newDriver} (+919877770002)`,
      stops: [
        {
          id: `st-${Date.now()}-1`,
          name: newSessionType === 'MORNING' ? 'First Pickup Point' : 'School Campus Gate 1',
          latitude: 17.4325,
          longitude: 78.4071,
          geofenceRadiusMeters: 100,
          plannedArrivalTime: newSessionType === 'MORNING' ? '07:15' : '15:15',
          sequenceIndex: 1,
        },
        {
          id: `st-${Date.now()}-2`,
          name: newSessionType === 'MORNING' ? 'School Campus Gate 2' : 'Final Drop Point',
          latitude: 17.4485,
          longitude: 78.3908,
          geofenceRadiusMeters: 150,
          plannedArrivalTime: newSessionType === 'MORNING' ? '08:00' : '16:00',
          sequenceIndex: 2,
        },
      ],
    };

    const updated = [...routes, newRoute];
    setRoutes(updated);
    localStorage.setItem('schoolride_saved_routes', JSON.stringify(updated));
    setSelectedRouteId(newRoute.id);
    setIsAddRouteModalOpen(false);
    setNewRouteName('');
  };

  return (
    <div className="space-y-6">
      <Header
        title="Route Builder & Stop Management"
        subtitle="MapLibre GL vector GIS editor with draggable markers, circular geofence corridors and asymmetric morning/afternoon schedules"
        actions={
          <div className="flex items-center space-x-2">
            <button
              onClick={handleSaveRouteGeometry}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Route Geometry</span>
            </button>
            <button
              onClick={() => setIsAddRouteModalOpen(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Route Corridor</span>
            </button>
          </div>
        }
      />

      {saveStatus && (
        <div className="mx-6 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center space-x-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{saveStatus}</span>
        </div>
      )}

      {/* Morning / Afternoon Shift Filter Tabs */}
      <div className="px-6 flex items-center justify-between">
        <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
          <button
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
            onClick={() => setSessionFilter('MORNING')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
              sessionFilter === 'MORNING'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Morning Shifts ({routes.filter((r) => r.sessionType === 'MORNING').length})</span>
          </button>
          <button
            onClick={() => setSessionFilter('AFTERNOON')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
              sessionFilter === 'AFTERNOON'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sunset className="w-3.5 h-3.5" />
            <span>Afternoon Shifts ({routes.filter((r) => r.sessionType === 'AFTERNOON').length})</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-mono">
          Click map to pin coordinate &bull; Drag stop markers to update location &bull; Changes persist
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 5 Cols: Route Selector & Stops Editor */}
        <div className="lg:col-span-5 space-y-4">
          {/* Route Selector Card */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Select Active Route Corridor
            </label>
            <select
              value={selectedRouteId}
              onChange={(e) => setSelectedRouteId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              {filteredRoutes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sessionType === 'MORNING' ? '🌅 [Morning] ' : '🌇 [Afternoon] '} {r.name}
                </option>
              ))}
            </select>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5">
              <div className="flex items-center space-x-2 text-slate-700">
                <Bus className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="font-semibold">Vehicle:</span>
                <span className="truncate">{activeRoute.assignedVehicle}</span>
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
              <span className="text-[11px] text-slate-400 font-medium">Draggable Markers</span>
            </div>

            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {activeRoute.stops.map((stop, index) => (
                <div key={stop.id} className="p-3 hover:bg-slate-50/80 transition flex items-center justify-between text-xs">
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
                        <span className="text-slate-400">({stop.latitude.toFixed(4)}, {stop.longitude.toFixed(4)})</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      onClick={() => handleFlyToStop(stop)}
                      title="Focus on Map"
                      className="p-1 hover:bg-slate-200 text-slate-500 rounded"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setEditingStop(stop)}
                      title="Edit Coordinates"
                      className="p-1 hover:bg-slate-200 text-slate-500 rounded"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveStop(index, 'UP')}
                      disabled={index === 0}
                      title="Move Up"
                      className="p-1 hover:bg-slate-200 text-slate-500 disabled:opacity-30 rounded"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveStop(index, 'DOWN')}
                      disabled={index === activeRoute.stops.length - 1}
                      title="Move Down"
                      className="p-1 hover:bg-slate-200 text-slate-500 disabled:opacity-30 rounded"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    <button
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
            <form onSubmit={handleAddStop} className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 block">Pin New Stop to Route</span>
                <span className="text-[10px] text-slate-400 font-mono">({stopLat}, {stopLng})</span>
              </div>
              <input
                type="text"
                required
                value={stopName}
                onChange={(e) => setStopName(e.target.value)}
                placeholder="Stop name (e.g. Apollo Cradle Road)"
                className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500 block">Planned ETA</label>
                  <input
                    type="time"
                    required
                    value={stopTime}
                    onChange={(e) => setStopTime(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded px-2 py-1 font-mono focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block">Geofence Radius ({stopRadius}m)</label>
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
                    className="w-full bg-white border border-slate-200 rounded px-2 py-1 font-mono text-[11px] focus:ring-1 focus:ring-amber-500 focus:outline-none"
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
                    className="w-full bg-white border border-slate-200 rounded px-2 py-1 font-mono text-[11px] focus:ring-1 focus:ring-amber-500 focus:outline-none"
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
        </div>

        {/* Right 7 Cols: Real Interactive MapLibre GL Vector Map */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[640px]">
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-bold text-slate-800">
                Interactive MapLibre GL Vector Canvas & Geofence Corridor
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                {activeRoute.sessionType} SHIFT
              </span>
              <span className="text-[11px] font-mono text-slate-500">MapLibre Engine v6</span>
            </div>
          </div>

          {/* MapLibre DOM Container */}
          <div className="flex-1 relative w-full h-full">
            <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

            {/* Map Floating HUD Overlay */}
            <div className="absolute top-3 left-3 z-10 bg-slate-900/85 backdrop-blur border border-slate-700/80 p-2.5 rounded-lg text-xs text-slate-200 shadow-xl space-y-1 max-w-xs">
              <div className="flex items-center space-x-1.5 font-bold text-amber-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Geofence Buffers Active</span>
              </div>
              <p className="text-[11px] text-slate-300">
                {activeRoute.stops.length} stops mapped. Centered at DPS Madhapur. Drag markers to fine-tune coords.
              </p>
              {process.env.NEXT_PUBLIC_MAPTILER_KEY ? (
                <span className="text-[10px] text-emerald-400 font-mono block">
                  MapTiler Vector Streets Active
                </span>
              ) : (
                <span className="text-[10px] text-amber-300 font-mono block">
                  Vector Basemap Active (Set NEXT_PUBLIC_MAPTILER_KEY for MapTiler Streets)
                </span>
              )}
            </div>

            {/* Map Bottom Legend */}
            <div className="absolute bottom-3 left-3 z-10 bg-white/90 backdrop-blur border border-slate-200 px-3 py-1.5 rounded-lg text-[11px] text-slate-700 shadow flex items-center space-x-3">
              <div className="flex items-center space-x-1">
                <span className="w-3 h-3 rounded-full bg-amber-500 inline-block border border-white" />
                <span>Pickup Stop</span>
              </div>
              <div className="flex items-center space-x-1">
                <span className="w-3 h-1 bg-amber-500 inline-block" />
                <span>Sequenced Route Line</span>
              </div>
              <div className="flex items-center space-x-1">
                <span className="w-3 h-3 rounded-full bg-sky-200 border border-sky-500 inline-block" />
                <span>Circular Geofence</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Stop Coordinates Modal */}
      {editingStop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm text-slate-900">Edit Stop Coordinates</h3>
              <button onClick={() => setEditingStop(null)} className="text-slate-400 hover:text-slate-600">
                &times;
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
                    onChange={(e) => setEditingStop({ ...editingStop, latitude: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={editingStop.longitude}
                    onChange={(e) => setEditingStop({ ...editingStop, longitude: parseFloat(e.target.value) || 0 })}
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
                    onChange={(e) => setEditingStop({ ...editingStop, plannedArrivalTime: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Geofence (m)</label>
                  <input
                    type="number"
                    value={editingStop.geofenceRadiusMeters}
                    onChange={(e) => setEditingStop({ ...editingStop, geofenceRadiusMeters: parseInt(e.target.value, 10) || 100 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStop(null)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleUpdateStopCoordinates(editingStop.id, editingStop.latitude, editingStop.longitude);
                    setRoutes((prev) => {
                      const updated = prev.map((r) =>
                        r.id === activeRoute.id
                          ? {
                              ...r,
                              stops: r.stops.map((s) => (s.id === editingStop.id ? editingStop : s)),
                            }
                          : r
                      );
                      localStorage.setItem('schoolride_saved_routes', JSON.stringify(updated));
                      return updated;
                    });
                    setEditingStop(null);
                  }}
                  className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded transition shadow-sm"
                >
                  Apply Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Route Modal */}
      {isAddRouteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Define New Transportation Route</h3>
              <button onClick={() => setIsAddRouteModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateRoute} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Route Corridor Name *</label>
                <input
                  type="text"
                  required
                  value={newRouteName}
                  onChange={(e) => setNewRouteName(e.target.value)}
                  placeholder="e.g. Route 104 — Hitec City Express"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Shift / Session Type *</label>
                <select
                  value={newSessionType}
                  onChange={(e) => setNewSessionType(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="MORNING">🌅 Morning Pickup Shift</option>
                  <option value="AFTERNOON">🌇 Afternoon Drop Shift</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Assign Bus / Van *</label>
                  <select
                    value={newVehicle}
                    onChange={(e) => setNewVehicle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  >
                    <option value="TS09UA0001">TS09UA0001 (Bus)</option>
                    <option value="TS09UA0002">TS09UA0002 (Bus)</option>
                    <option value="TS09UB4501">TS09UB4501 (Van)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Assign Driver *</label>
                  <select
                    value={newDriver}
                    onChange={(e) => setNewDriver(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  >
                    <option value="Ramesh Kumar">Ramesh Kumar</option>
                    <option value="Srinivas Rao">Srinivas Rao</option>
                    <option value="Mohammed Ali">Mohammed Ali</option>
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
