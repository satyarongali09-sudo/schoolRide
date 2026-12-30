'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import {
  Bus,
  Users,
  CheckCircle2,
  Clock,
  MapPin,
  ArrowUpRight,
  ShieldAlert,
  Radio,
  FileSpreadsheet,
  RefreshCw,
  BookOpen,
  Play,
  Plus,
  Minus,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  TripService,
  AnalyticsService,
  OrganizationService,
  RouteService,
  FleetService,
  DriverService,
  type LiveTripItem,
  type OnboardingReadiness,
  type RouteItem,
  type VehicleItem,
  type DriverItem,
} from '@/services';
import { InstitutionalUserManualModal } from '@/components/dashboard/InstitutionalUserManualModal';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';

export default function DashboardPage() {
  const [trips, setTrips] = useState<LiveTripItem[]>([]);
  const [groundedCount, setGroundedCount] = useState<number>(0);
  const [groundedPlate, setGroundedPlate] = useState<string>('');
  const [totalFleetCount, setTotalFleetCount] = useState<number>(0);
  const [totalStudentsCount, setTotalStudentsCount] = useState<number>(0);
  const [assignedStudentsCount, setAssignedStudentsCount] = useState<number>(0);
  const [totalRoutesCount, setTotalRoutesCount] = useState<number>(0);
  const [readiness, setReadiness] = useState<OnboardingReadiness | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Dispatch modal state
  const [isDispatchOpen, setIsDispatchOpen] = useState(false);
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [fleet, setFleet] = useState<VehicleItem[]>([]);
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [dispatchRouteId, setDispatchRouteId] = useState('');
  const [dispatchPlate, setDispatchPlate] = useState('');
  const [dispatchDriverId, setDispatchDriverId] = useState('');

  const loadDashboardMetrics = useCallback(async () => {
    setIsLoading(true);
    try {
      const [kpis, liveTrips, loadedRoutes, loadedFleet, crew] = await Promise.all([
        AnalyticsService.getComplianceKPIs(),
        TripService.getActiveTrips(),
        RouteService.getRoutes('ALL'),
        FleetService.getFleet(),
        DriverService.getCrew(),
      ]);

      setGroundedCount(kpis.groundedVehicles);
      setGroundedPlate(kpis.groundedPlates[0] || '');
      setTotalFleetCount(kpis.totalFleet);
      setTotalStudentsCount(kpis.totalStudents);
      setAssignedStudentsCount(kpis.assignedStudentsCount);
      setTotalRoutesCount(kpis.totalRoutes);
      setTrips(liveTrips);
      setRoutes(loadedRoutes);
      setFleet(loadedFleet);
      setDrivers(crew.drivers);

      const readinessStatus = await OrganizationService.computeReadiness({
        studentCount: kpis.totalStudents,
        fleetCount: kpis.totalFleet,
        driverCount: crew.drivers.length,
        routeCount: loadedRoutes.length,
        assignedCount: kpis.assignedStudentsCount,
      });
      setReadiness(readinessStatus);
    } catch (err: any) {
      console.warn('[Dashboard] Metrics error:', err);
      setToast({
        type: 'error',
        message: 'Unable to refresh live metrics. Showing last available data.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardMetrics();
    const interval = setInterval(loadDashboardMetrics, 15000);
    return () => clearInterval(interval);
  }, [loadDashboardMetrics]);

  const openDispatchModal = () => {
    const authorizedFleet = fleet.filter((v) => !v.isGrounded);
    setDispatchRouteId(routes[0]?.id || '');
    setDispatchPlate(authorizedFleet[0]?.plateNumber || '');
    setDispatchDriverId(drivers[0]?.id || '');
    setIsDispatchOpen(true);
  };

  const handleDispatchTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const route = routes.find((r) => r.id === dispatchRouteId);
    const vehicle = fleet.find((v) => v.plateNumber === dispatchPlate);
    const driver = drivers.find((d) => d.id === dispatchDriverId);

    if (!route || !vehicle) {
      setToast({
        type: 'error',
        message: 'Create at least one route and register an authorized vehicle before dispatching.',
      });
      return;
    }

    if (vehicle.isGrounded) {
      setToast({
        type: 'error',
        message: `Dispatch blocked: ${vehicle.plateNumber} is grounded due to expired statutory documents.`,
      });
      return;
    }

    const created = await TripService.dispatchTrip({
      routeName: route.name,
      vehiclePlate: vehicle.plateNumber,
      vehicleType: vehicle.vehicleType,
      driverName: driver?.fullName || route.assignedDriver || 'Assigned Pilot',
      driverPhone: driver?.phone || '+91',
      firstStopName: route.stops?.[0]?.name || 'Origin Stop',
      totalStudents: Math.max(assignedStudentsCount, 1),
    });

    setTrips((prev) => [created, ...prev]);
    setIsDispatchOpen(false);
    setToast({
      type: 'success',
      message: `Dispatched live trip on ${route.name} with ${vehicle.plateNumber}.`,
    });
  };

  const handleBoardDelta = (tripId: string, delta: number) => {
    const updated = TripService.updateLocalBoarding(tripId, delta);
    if (updated.length > 0) setTrips(updated);
  };

  const handleReconcileTrip = async (tripId: string) => {
    const res = await TripService.reconcileTripCompletion(tripId);
    if (!res.canComplete) {
      setToast({ type: 'error', message: res.message });
      return;
    }
    setToast({ type: 'success', message: res.message });
    await loadDashboardMetrics();
  };

  const activeTripsCount = trips.filter((t) => t.status === 'IN_PROGRESS').length;
  const transitCount = trips.reduce(
    (acc, t) => acc + (t.status === 'IN_PROGRESS' ? t.boardedCount : 0),
    0
  );
  const authorizedFleet = fleet.filter((v) => !v.isGrounded);

  return (
    <div>
      <Header
        title="Transport Operations Control Centre (TOCC)"
        subtitle="Real-time campus mobility status, active trip monitoring, and statutory compliance"
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIsManualOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold rounded-lg transition"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-600" />
              <span>Operations Manual</span>
            </button>
            <button
              type="button"
              onClick={loadDashboardMetrics}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-600 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
            <Link
              href="/institution/data-center"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
              <span>Sheet Data Hub</span>
            </Link>
            <button
              type="button"
              onClick={openDispatchModal}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Dispatch Shift</span>
            </button>
          </div>
        }
      />

      <button
        type="button"
        onClick={() => setIsManualOpen(true)}
        aria-label="Open SOP Operations Manual"
        className="fixed bottom-6 right-6 z-30 px-4 py-2.5 rounded-full bg-slate-900 text-white font-bold text-xs shadow-2xl hover:bg-slate-800 flex items-center gap-2 border border-slate-700 transition-transform hover:scale-105 cursor-pointer"
      >
        <BookOpen className="w-4 h-4 text-amber-400" />
        <span>SOP Manual</span>
      </button>

      <InstitutionalUserManualModal
        isOpen={isManualOpen}
        onClose={() => setIsManualOpen(false)}
      />

      <div className="p-6 space-y-6">
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {/* Campus Onboarding Readiness Tracker */}
        {readiness && !readiness.isFullyOperational && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Campus Launch Readiness
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold font-mono tabular-nums">
                    {readiness.percentage}% Complete
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Complete the steps below or bulk-upload sheets in the 6-in-1 Data Hub to reach 100% operational dispatch readiness.
                </p>
              </div>
              <Link
                href="/institution/data-center"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shrink-0 inline-flex items-center gap-1.5 transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
                <span>Open Sheet Data Hub</span>
              </Link>
            </div>

            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-300"
                style={{ width: `${readiness.percentage}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {readiness.steps.map((step) => (
                <Link
                  key={step.key}
                  href={step.href}
                  className={`p-2.5 rounded-xl border text-xs transition flex items-center justify-between gap-2 ${
                    step.completed
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 hover:border-amber-400 text-slate-700'
                  }`}
                >
                  <span className="font-semibold truncate">{step.label}</span>
                  {step.completed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Grounding Alert Banner */}
        {groundedCount > 0 ? (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start space-x-3 text-rose-900 shadow-sm">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-rose-900">
                  {groundedCount} Vehicle{groundedCount > 1 ? 's' : ''} Automatically Grounded (Statutory Safety Violation)
                </h2>
                <Link
                  href="/institution/fleet"
                  className="text-xs font-bold text-rose-700 hover:underline flex items-center"
                >
                  <span>Inspect Fleet</span>
                  <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
                </Link>
              </div>
              <p className="text-xs text-rose-700 mt-0.5">
                Bus <span className="font-mono font-bold">{groundedPlate}</span> Fitness Certificate (FC) or Insurance is expired. Dispatch authorization is revoked until renewed.
              </p>
            </div>
          </div>
        ) : totalFleetCount > 0 ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center space-x-2 text-emerald-800 text-xs font-medium shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              All {totalFleetCount} fleet vehicle(s) have valid Fitness &amp; Insurance certificates. 100% dispatch authorized.
            </span>
          </div>
        ) : null}

        {/* Operational Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Active Trips
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Radio className="w-4 h-4 animate-pulse" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
              {activeTripsCount} / {trips.length}
            </p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">
              {activeTripsCount > 0 ? 'Live Telemetry Streaming' : 'Ready for Dispatch'}
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Students &amp; Transit
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
              {transitCount} onboard
            </p>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              Enrolled: {totalStudentsCount} &bull; Assigned: {assignedStudentsCount}
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Fleet Compliance
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Bus className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
              {totalFleetCount}
            </p>
            <p
              className={`text-[11px] font-semibold mt-1 ${
                groundedCount > 0
                  ? 'text-rose-600'
                  : totalFleetCount > 0
                  ? 'text-emerald-600'
                  : 'text-slate-400'
              }`}
            >
              {groundedCount > 0
                ? `${groundedCount} Grounded for Compliance`
                : totalFleetCount > 0
                ? 'All Authorized'
                : 'No Fleet Registered'}
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Routes &amp; Crew
              </span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
              {totalRoutesCount} routes
            </p>
            <p className="text-[11px] text-slate-500 font-semibold mt-1 tabular-nums">
              {drivers.length} verified driver(s)
            </p>
          </div>
        </div>

        {/* Live Trip Activity Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Live Trip Monitoring &amp; Custody Reconciliation
              </h2>
              <p className="text-xs text-slate-500">
                Trips cannot close while any student remains marked as boarded on the bus
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 flex items-center space-x-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  activeTripsCount > 0 ? 'bg-emerald-500 animate-ping' : 'bg-slate-400'
                }`}
              />
              <span>{activeTripsCount > 0 ? 'Live Updates Active' : 'Idle Gateway'}</span>
            </span>
          </div>

          {trips.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <Radio className="w-6 h-6 text-slate-400" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">No Active Trips Running</h3>
              <p className="text-xs text-slate-500 max-w-md mt-1">
                Dispatch a live morning or afternoon shift from your configured routes and authorized fleet, or upload sheets in the Data Hub first.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                <Link
                  href="/institution/data-center"
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition"
                >
                  Open Sheet Data Hub
                </Link>
                <button
                  type="button"
                  onClick={openDispatchModal}
                  className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition"
                >
                  Dispatch Test Shift
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Route Name</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Assigned Driver</th>
                    <th className="px-4 py-3">Current Stop</th>
                    <th className="px-4 py-3">Boarded / Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Custody Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {trips.map((trip) => (
                    <tr key={trip.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        {trip.routeName}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-800">
                        {trip.vehiclePlate} ({trip.vehicleType})
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">{trip.driverName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {trip.driverPhone}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center space-x-1">
                          <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>{trip.currentStopName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-medium tabular-nums">
                        <div className="flex items-center gap-2">
                          <span>
                            <strong className="text-slate-900">{trip.boardedCount}</strong>
                            <span className="text-slate-400"> / {trip.totalStudents}</span>
                          </span>
                          {trip.status === 'IN_PROGRESS' && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleBoardDelta(trip.id, 1)}
                                title="Board student (+1)"
                                className="p-1 rounded bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBoardDelta(trip.id, -1)}
                                title="Drop student (-1)"
                                className="p-1 rounded bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-800"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {trip.status === 'IN_PROGRESS' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            IN_PROGRESS
                          </span>
                        ) : trip.status === 'COMPLETED' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-800">
                            COMPLETED
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                            {trip.status}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-3">
                          {trip.status === 'IN_PROGRESS' && (
                            <button
                              type="button"
                              onClick={() => handleReconcileTrip(trip.id)}
                              className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Reconcile &amp; Close</span>
                            </button>
                          )}
                          <Link
                            href="/institution/routes"
                            className="text-amber-600 font-bold hover:underline"
                          >
                            Map
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Quick Dispatch Shift Modal */}
      {isDispatchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">Dispatch Live Shift</h3>
              <button
                type="button"
                onClick={() => setIsDispatchOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDispatchTrip} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Route Corridor *
                </label>
                <select
                  required
                  value={dispatchRouteId}
                  onChange={(e) => setDispatchRouteId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-medium"
                >
                  {routes.length === 0 ? (
                    <option value="">No routes available — create one first</option>
                  ) : (
                    routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        [{r.sessionType}] {r.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Authorized Vehicle *
                </label>
                <select
                  required
                  value={dispatchPlate}
                  onChange={(e) => setDispatchPlate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono font-medium"
                >
                  {authorizedFleet.length === 0 ? (
                    <option value="">No authorized vehicles available</option>
                  ) : (
                    authorizedFleet.map((v) => (
                      <option key={v.plateNumber} value={v.plateNumber}>
                        {v.plateNumber} ({v.vehicleType}, {v.capacity} seats)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Assigned Driver
                </label>
                <select
                  value={dispatchDriverId}
                  onChange={(e) => setDispatchDriverId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-medium"
                >
                  <option value="">-- Use Route Default Driver --</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDispatchOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={routes.length === 0 || authorizedFleet.length === 0}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg shadow-sm disabled:opacity-50"
                >
                  Start Live Trip
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
