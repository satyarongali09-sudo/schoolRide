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
  Sunset
} from 'lucide-react';
import type { TripSessionType } from '@schoolride/types';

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

export default function RoutesPage() {
  const [routes, setRoutes] = useState<RouteItem[]>(INITIAL_ROUTES);
  const [selectedRouteId, setSelectedRouteId] = useState<string>(INITIAL_ROUTES[0].id);
  const [isAddRouteModalOpen, setIsAddRouteModalOpen] = useState(false);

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

  const activeRoute = routes.find((r) => r.id === selectedRouteId) || routes[0];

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
    setStopName('');
  };

  const handleMoveStop = (index: number, direction: 'UP' | 'DOWN') => {
    const stops = [...activeRoute.stops];
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= stops.length) return;

    const temp = stops[index];
    stops[index] = stops[targetIndex];
    stops[targetIndex] = temp;

    // Resequence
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
  };

  const handleCreateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRouteName) return;

    const created: RouteItem = {
      id: `r-${Date.now()}`,
      name: newRouteName.trim(),
      sessionType: newSessionType,
      assignedVehicle: `${newVehicle} (Bus)`,
      assignedDriver: `${newDriver}`,
      stops: [
        {
          id: `st-${Date.now()}-1`,
          name: newSessionType === 'MORNING' ? 'First Pickup Stop' : 'Campus Departure Gate',
          latitude: 17.4485,
          longitude: 78.3908,
          geofenceRadiusMeters: 100,
          plannedArrivalTime: newSessionType === 'MORNING' ? '07:15' : '15:15',
          sequenceIndex: 1,
        },
      ],
    };

    setRoutes([...routes, created]);
    setSelectedRouteId(created.id);
    setIsAddRouteModalOpen(false);
    setNewRouteName('');
  };

  return (
    <div>
      <Header
        title="Interactive Route & Geofence Builder"
        subtitle="Asymmetric morning pickup and afternoon drop route modeling with MapLibre vector GIS and geofencing"
        actions={
          <button
            onClick={() => setIsAddRouteModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Route</span>
          </button>
        }
      />

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 4 Cols: Route Selector & Stops Editor */}
        <div className="lg:col-span-5 space-y-4">
          {/* Route Selector Card */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Select Active Route
            </label>
            <select
              value={selectedRouteId}
              onChange={(e) => setSelectedRouteId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              {routes.map((r) => (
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
              <span className="text-[11px] text-slate-400 font-medium">Asymmetric Sequence</span>
            </div>

            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {activeRoute.stops.map((stop, index) => (
                <div key={stop.id} className="p-3 hover:bg-slate-50/80 transition flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 font-black text-[10px] flex items-center justify-center shrink-0">
                      {stop.sequenceIndex}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{stop.name}</p>
                      <div className="text-[10px] text-slate-400 font-mono flex items-center space-x-2">
                        <span>ETA: {stop.plannedArrivalTime}</span>
                        <span>&bull;</span>
                        <span>Geofence: {stop.geofenceRadiusMeters}m</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1 shrink-0">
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
              <span className="font-bold text-slate-700 block">Pin New Stop to Route</span>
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

              <button
                type="submit"
                className="w-full py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded transition shadow-sm"
              >
                Add Sequenced Stop
              </button>
            </form>
          </div>
        </div>

        {/* Right 7 Cols: Interactive Vector Map & GIS Canvas */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[580px]">
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-bold text-slate-800">
                Vector GIS Map & Geofence Corridor — Hyderabad Madhapur Region
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-500">MapLibre GL Vector Engine</span>
          </div>

          {/* Interactive Vector GIS Simulation Canvas */}
          <div className="flex-1 bg-slate-900 relative p-6 flex flex-col justify-between overflow-hidden">
            {/* Map Grid Background pattern */}
            <div 
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage: `radial-gradient(#f59e0b 1px, transparent 1px), radial-gradient(#38bdf8 1px, transparent 1px)`,
                backgroundSize: '40px 40px',
                backgroundPosition: '0 0, 20px 20px',
              }}
            />

            {/* Simulated Route Line */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <svg className="w-full h-full">
                <defs>
                  <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
                <path
                  d="M 80 120 Q 220 80 340 220 T 520 380"
                  fill="none"
                  stroke="url(#routeGrad)"
                  strokeWidth="4"
                  strokeDasharray="8 4"
                />
              </svg>
            </div>

            {/* Sequenced Waypoints pinned on map */}
            <div className="relative z-10 space-y-8">
              {activeRoute.stops.map((stop, idx) => (
                <div
                  key={stop.id}
                  className="bg-slate-800/90 backdrop-blur border border-amber-500/40 rounded-lg p-2.5 max-w-xs shadow-xl text-white text-xs flex items-center space-x-2.5 animate-in fade-in"
                  style={{
                    marginLeft: `${idx * 48}px`,
                  }}
                >
                  <div className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0 shadow-md">
                    {stop.sequenceIndex}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold truncate text-slate-100">{stop.name}</p>
                    <p className="text-[10px] text-amber-400 font-mono">
                      Arrival: {stop.plannedArrivalTime} &bull; Geofence: {stop.geofenceRadiusMeters}m
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Map Overlay Stats Widget */}
            <div className="relative z-10 bg-slate-950/80 backdrop-blur border border-slate-800 p-3 rounded-lg flex items-center justify-between text-xs text-slate-300">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Geofence Detection: Circle Buffer Active</span>
              </div>
              <span className="font-mono text-amber-400 text-[11px]">School Coordinate: 17.4485° N, 78.3908° E</span>
            </div>
          </div>
        </div>
      </div>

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
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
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
