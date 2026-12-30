'use client';

import React, { useState, useEffect } from 'react';
import { 
  Bus, 
  MapPin, 
  Radio, 
  Gauge, 
  ShieldCheck, 
  Users, 
  Clock, 
  Navigation, 
  CheckCircle2, 
  Sparkles,
  Signal,
  RotateCw,
  Compass,
  AlertCircle
} from 'lucide-react';

interface StopInfo {
  id: number;
  name: string;
  time: string;
  students: number;
  status: 'passed' | 'current' | 'upcoming';
  lat: number;
  lng: number;
  x: number; // SVG %
  y: number; // SVG %
}

export function InteractiveTransitRadar() {
  const [activeBus, setActiveBus] = useState<'BUS-08' | 'BUS-14' | 'BUS-22'>('BUS-08');
  const [shiftType, setShiftType] = useState<'morning' | 'afternoon'>('morning');
  const [busProgress, setBusProgress] = useState(0.42); // 0 to 1 along path
  const [speed, setSpeed] = useState(36);
  const [selectedStop, setSelectedStop] = useState<number>(2);
  const [boardedCount, setBoardedCount] = useState(24);
  const [totalRoster] = useState(32);
  const [recentToast, setRecentToast] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  // Waypoints for Vizag Coastal Corridor Route
  const stops: StopInfo[] = [
    { id: 0, name: 'RK Beach Junction', time: '07:15 AM', students: 6, status: 'passed', lat: 17.7143, lng: 83.3236, x: 14, y: 72 },
    { id: 1, name: 'Siripuram Circle', time: '07:28 AM', students: 8, status: 'passed', lat: 17.7219, lng: 83.3145, x: 38, y: 54 },
    { id: 2, name: 'MVP Colony Sector 4', time: '07:42 AM', students: 10, status: 'current', lat: 17.7418, lng: 83.3372, x: 64, y: 38 },
    { id: 3, name: 'Rushikonda Campus Gate', time: '08:00 AM', students: 0, status: 'upcoming', lat: 17.7824, lng: 83.3852, x: 86, y: 18 },
  ];

  // Bus smooth movement tick
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setBusProgress((prev) => {
        const next = prev + 0.005;
        if (next > 0.95) return 0.05;
        return next;
      });
      // Vary speed smoothly
      setSpeed((s) => {
        const delta = Math.floor(Math.random() * 5) - 2;
        return Math.max(28, Math.min(44, s + delta));
      });
    }, 400);

    return () => clearInterval(interval);
  }, [isPlaying]);

  // Compute current position along bezier curve
  // Curve points: (14, 72) -> (38, 54) -> (64, 38) -> (86, 18)
  const getBusCoordinates = (t: number) => {
    // Piecewise linear interpolation between stops
    if (t <= 0.33) {
      const subT = t / 0.33;
      return {
        x: 14 + (38 - 14) * subT,
        y: 72 + (54 - 72) * subT,
      };
    } else if (t <= 0.66) {
      const subT = (t - 0.33) / 0.33;
      return {
        x: 38 + (64 - 38) * subT,
        y: 54 + (38 - 54) * subT,
      };
    } else {
      const subT = (t - 0.66) / 0.34;
      return {
        x: 64 + (86 - 64) * subT,
        y: 38 + (18 - 38) * subT,
      };
    }
  };

  const currentBusPos = getBusCoordinates(busProgress);

  const simulateBoardingTap = () => {
    const studentNames = ['Aditi Varma', 'Reyansh Gupta', 'Meera Nair', 'Tanvi Reddy', 'Vihaan Rao'];
    const chosen = studentNames[Math.floor(Math.random() * studentNames.length)];
    if (boardedCount < totalRoster) {
      setBoardedCount((c) => c + 1);
    }
    setRecentToast(`RFID Tap Verified: ${chosen} boarded ${activeBus} • Parent SMS dispatched`);
    setTimeout(() => setRecentToast(null), 3800);
  };

  return (
    <div className="relative w-full rounded-3xl bg-white border border-slate-200/80 shadow-card-light overflow-hidden">
      {/* Toast Overlay */}
      {recentToast && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 transition-all duration-300">
          <div className="px-4 py-2.5 rounded-full bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{recentToast}</span>
          </div>
        </div>
      )}

      {/* Control Header Bar */}
      <div className="p-4 sm:p-6 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Active Vehicle Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1 hidden sm:inline">
            Active Fleet:
          </span>
          {(['BUS-08', 'BUS-14', 'BUS-22'] as const).map((bus) => (
            <button
              key={bus}
              onClick={() => setActiveBus(bus)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeBus === bus
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-200/70 border border-slate-200'
              }`}
            >
              {bus}
            </button>
          ))}
        </div>

        {/* Center: Shift Mode */}
        <div className="flex items-center bg-white p-1 rounded-xl border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setShiftType('morning')}
            className={`px-3 py-1 rounded-lg transition ${
              shiftType === 'morning' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Morning Inbound
          </button>
          <button
            onClick={() => setShiftType('afternoon')}
            className={`px-3 py-1 rounded-lg transition ${
              shiftType === 'afternoon' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Afternoon Outbound
          </button>
        </div>

        {/* Right: Live Satellite Indicator & Play/Pause */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>AIS-140 Telemetry Live</span>
          </div>

          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs transition"
            title={isPlaying ? 'Pause Simulation' : 'Resume Simulation'}
          >
            <RotateCw className={`w-3.5 h-3.5 ${isPlaying ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Interactive Map & Sensor Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
        {/* Left 8 Cols: Interactive Map Canvas */}
        <div className="lg:col-span-8 relative bg-[#F8FAFC] p-4 sm:p-6 overflow-hidden flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-200">
          {/* Subtle Grid Lines & Roads */}
          <div className="absolute inset-0 bg-light-dot-grid opacity-60 pointer-events-none" />

          {/* SVG Route Visualization */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="routeGradient" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#059669" stopOpacity="0.8" />
                <stop offset="50%" stopColor="#2563EB" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="1" />
              </linearGradient>
            </defs>

            {/* Background Highway Roadway */}
            <path
              d="M 14 72 Q 26 63 38 54 T 64 38 T 86 18"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Active Moving Telemetry Flow */}
            <path
              d="M 14 72 Q 26 63 38 54 T 64 38 T 86 18"
              fill="none"
              stroke="url(#routeGradient)"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="animate-route-flow"
            />
          </svg>

          {/* Interactive Stop Pins Over Canvas */}
          {stops.map((stop) => {
            const isSelected = selectedStop === stop.id;
            return (
              <div
                key={stop.id}
                style={{ left: `${stop.x}%`, top: `${stop.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group z-10"
                onClick={() => setSelectedStop(stop.id)}
              >
                {/* Geofence Ring around Stop */}
                <div
                  className={`absolute -inset-4 rounded-full pointer-events-none transition-all ${
                    isSelected
                      ? 'border-2 border-amber-400 bg-amber-400/10 scale-110'
                      : 'border border-slate-300/80 bg-slate-200/20 group-hover:border-slate-400'
                  }`}
                />

                {/* Stop Marker Node */}
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shadow-md transition-transform group-hover:scale-110 ${
                    stop.status === 'passed'
                      ? 'bg-emerald-600 text-white'
                      : stop.status === 'current'
                      ? 'bg-amber-500 text-slate-950 ring-4 ring-amber-200'
                      : 'bg-white border-2 border-slate-300 text-slate-700'
                  }`}
                >
                  {stop.id + 1}
                </div>

                {/* Stop Label Tooltip */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 pointer-events-none whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity">
                  <div className="px-2 py-1 rounded-md bg-slate-900/90 text-white text-[10px] font-medium shadow-lg backdrop-blur-sm">
                    {stop.name} • {stop.time}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Gliding Vehicle Marker */}
          <div
            style={{
              left: `${currentBusPos.x}%`,
              top: `${currentBusPos.y}%`,
              transition: 'left 0.4s linear, top 0.4s linear',
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
          >
            {/* Live Radar Pulse */}
            <div className="absolute -inset-6 rounded-full bg-amber-400/30 animate-radar-ping pointer-events-none" />

            {/* Bus Avatar Pill */}
            <div className="relative px-3 py-1.5 rounded-full bg-slate-950 text-amber-400 text-xs font-black shadow-2xl border-2 border-amber-400 flex items-center gap-1.5">
              <Bus className="w-3.5 h-3.5 animate-pulse text-amber-400" />
              <span>{activeBus}</span>
            </div>
          </div>

          {/* Map Overlay Footer Details */}
          <div className="relative z-10 mt-auto pt-6 flex flex-wrap items-end justify-between gap-4">
            <div className="bg-white/90 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200 shadow-sm max-w-sm">
              <div className="text-[11px] font-bold uppercase text-slate-500 tracking-wider">
                Selected Waypoint:
              </div>
              <div className="font-bold text-sm text-slate-900 mt-0.5">
                {stops[selectedStop].name}
              </div>
              <div className="text-xs text-slate-600 mt-1 flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400" />
                  Scheduled: {stops[selectedStop].time}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3 text-slate-400" />
                  {stops[selectedStop].students} Students Assigned
                </span>
              </div>
            </div>

            {/* Test Action Trigger */}
            <button
              onClick={simulateBoardingTap}
              className="btn-amber-primary px-4 py-2.5 text-xs font-bold gap-2 shadow-md cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-slate-950" />
              <span>Simulate RFID Tap</span>
            </button>
          </div>
        </div>

        {/* Right 4 Cols: Live Telematics Sensor Telemetry */}
        <div className="lg:col-span-4 p-5 sm:p-6 bg-white flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Live Vehicle Telematics
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                AP 31 TZ 4920
              </span>
            </div>

            {/* Telemetry Grid */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              {/* Velocity */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-semibold">Current Velocity</span>
                  <Gauge className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-black text-slate-900 tabular-nums">
                    {speed}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">km/h</span>
                </div>
                <div className="mt-1 text-[10px] font-medium text-emerald-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Speed Guard Active (&lt; 45)
                </div>
              </div>

              {/* Passenger Manifest */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-semibold">Verified Boarded</span>
                  <Users className="w-3.5 h-3.5 text-blue-500" />
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-black text-slate-900 tabular-nums">
                    {boardedCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">/ {totalRoster}</span>
                </div>
                <div className="mt-1 text-[10px] font-medium text-blue-600">
                  {totalRoster - boardedCount} remaining stops
                </div>
              </div>

              {/* Next Geofence ETA */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-semibold">Next Stop ETA</span>
                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-black text-slate-900 tabular-nums">
                    3
                  </span>
                  <span className="text-xs font-semibold text-slate-500">mins</span>
                </div>
                <div className="mt-1 text-[10px] font-medium text-slate-500">
                  850m to MVP Colony
                </div>
              </div>

              {/* Satellite Geometry */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-semibold">GPS Geometry</span>
                  <Signal className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-black text-slate-900 tabular-nums">
                    14
                  </span>
                  <span className="text-xs font-semibold text-slate-500">Sats</span>
                </div>
                <div className="mt-1 text-[10px] font-medium text-emerald-600">
                  HDOP 0.8 • High Precision
                </div>
              </div>
            </div>

            {/* Crew Card */}
            <div className="mt-4 p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                Assigned Transit Crew
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-900">Rajesh Kumar</div>
                  <div className="text-slate-500 text-[11px]">Primary Pilot • Lic #DL-1420</div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Pre-trip Checked</span>
                </span>
              </div>
              <div className="mt-2 pt-2 border-t border-amber-200/50 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-900">Sunita Devi</div>
                  <div className="text-slate-500 text-[11px]">Safety Attendant • NFC Handover</div>
                </div>
                <span className="text-[10px] font-semibold text-slate-600">PIN Shield Armed</span>
              </div>
            </div>
          </div>

          {/* Statutory Shield Banner */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong className="text-slate-900 font-semibold">DPDP Act &amp; AIS-140 Compliant:</strong> Telemetry is hashed with zero commercial tracking. Speed above 15 km/h activates automatic driver touch-lockout.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
