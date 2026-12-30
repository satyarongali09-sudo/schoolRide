'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import {
  Search,
  Bus,
  MapPin,
  Users,
  RefreshCw,
  Sun,
  Sunset,
  Wand2,
  X,
} from 'lucide-react';
import { AttendanceService, type RouteOption, type AssignmentRow } from '@/services';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';

export default function StudentRouteAssignmentsPage() {
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ASSIGNED' | 'UNASSIGNED'>('ALL');
  const [selectedStudent, setSelectedStudent] = useState<AssignmentRow | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Edit Assignment Form state
  const [morningRouteId, setMorningRouteId] = useState<string>('');
  const [morningStopId, setMorningStopId] = useState<string>('');
  const [afternoonRouteId, setAfternoonRouteId] = useState<string>('');
  const [afternoonStopId, setAfternoonStopId] = useState<string>('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [loadedAssignments, loadedRoutes] = await Promise.all([
        AttendanceService.getAssignments(),
        AttendanceService.getRouteOptions(),
      ]);
      setAssignments(loadedAssignments);
      setRoutes(loadedRoutes);
    } catch (err) {
      console.warn('[AssignmentsPage] Load data error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = assignments.filter((a) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      a.studentName.toLowerCase().includes(q) || a.admissionNumber.toLowerCase().includes(q);
    const isAssigned = Boolean(a.morningRouteId || a.afternoonRouteId);
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ASSIGNED' && isAssigned) ||
      (statusFilter === 'UNASSIGNED' && !isAssigned);
    return matchesSearch && matchesStatus;
  });

  const openAssignModal = (row: AssignmentRow) => {
    setSelectedStudent(row);
    const morningRoutes = routes.filter(
      (r) => r.routeType === 'MORNING_PICKUP' || r.name.toLowerCase().includes('morning')
    );
    const afternoonRoutes = routes.filter(
      (r) =>
        r.routeType === 'AFTERNOON_DROP' ||
        r.name.toLowerCase().includes('afternoon') ||
        r.name.toLowerCase().includes('drop')
    );

    const initialMRoute = row.morningRouteId || morningRoutes[0]?.id || routes[0]?.id || '';
    const initialMStop =
      row.morningStopId ||
      routes.find((r) => r.id === initialMRoute)?.stops[0]?.id ||
      '';

    const initialARoute = row.afternoonRouteId || afternoonRoutes[0]?.id || '';
    const initialAStop =
      row.afternoonStopId ||
      routes.find((r) => r.id === initialARoute)?.stops[0]?.id ||
      '';

    setMorningRouteId(initialMRoute);
    setMorningStopId(initialMStop);
    setAfternoonRouteId(initialARoute);
    setAfternoonStopId(initialAStop);
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    await AttendanceService.assignStudentStop({
      studentId: selectedStudent.studentId,
      admissionNumber: selectedStudent.admissionNumber,
      morningRouteId: morningRouteId || undefined,
      morningStopId: morningRouteId ? morningStopId || undefined : undefined,
      afternoonRouteId: afternoonRouteId || undefined,
      afternoonStopId: afternoonRouteId ? afternoonStopId || undefined : undefined,
    });

    await loadData();
    setToast({
      type: 'success',
      message: `Saved route assignment for ${selectedStudent.studentName} (${selectedStudent.admissionNumber}).`,
    });
    setSelectedStudent(null);
  };

  const handleAutoAssignUnassigned = async () => {
    const morningRoutes = routes.filter((r) => r.routeType === 'MORNING_PICKUP');
    const afternoonRoutes = routes.filter((r) => r.routeType === 'AFTERNOON_DROP');
    const fallbackMorning = morningRoutes.length > 0 ? morningRoutes : routes;

    if (fallbackMorning.length === 0) {
      setToast({
        type: 'error',
        message: 'Create at least one route in Route Builder before auto-assigning students.',
      });
      return;
    }

    const unassigned = assignments.filter((a) => !a.morningRouteId && !a.afternoonRouteId);
    if (unassigned.length === 0) {
      setToast({ type: 'info', message: 'All enrolled students already have route assignments.' });
      return;
    }

    for (let i = 0; i < unassigned.length; i++) {
      const stu = unassigned[i];
      const mRoute = fallbackMorning[i % fallbackMorning.length];
      const mStop = mRoute.stops[i % Math.max(1, mRoute.stops.length)];
      const aRoute =
        afternoonRoutes.length > 0 ? afternoonRoutes[i % afternoonRoutes.length] : undefined;
      const aStop = aRoute ? aRoute.stops[i % Math.max(1, aRoute.stops.length)] : undefined;

      await AttendanceService.assignStudentStop({
        studentId: stu.studentId,
        admissionNumber: stu.admissionNumber,
        morningRouteId: mRoute.id,
        morningStopId: mStop?.id,
        afternoonRouteId: aRoute?.id,
        afternoonStopId: aStop?.id,
      });
    }

    await loadData();
    setToast({
      type: 'success',
      message: `Auto-assigned ${unassigned.length} student(s) across available routes & stops.`,
    });
  };

  return (
    <div>
      <Header
        title="Student Route & Stop Assignments"
        subtitle="Map students to morning pickup and afternoon drop stops with two-way roster synchronization"
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-600 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleAutoAssignUnassigned}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition"
            >
              <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Auto-Assign Unassigned</span>
            </button>
            <Link
              href="/institution/routes"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
            >
              <Bus className="w-3.5 h-3.5" />
              <span>GIS Route Builder</span>
            </Link>
          </div>
        }
      />

      <div className="p-6 space-y-4">
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {/* Search & Filter Bar */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by student name or admission number..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center gap-3 text-xs">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-800"
            >
              <option value="ALL">All Students ({assignments.length})</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="UNASSIGNED">Unassigned</option>
            </select>
            <span className="text-slate-500 font-mono tabular-nums">
              {assignments.filter((a) => a.morningRouteId || a.afternoonRouteId).length} of{' '}
              {assignments.length} assigned
            </span>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Admission No.</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span>Morning Pickup Route &amp; Stop</span>
                    </span>
                  </th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5">
                      <Sunset className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Afternoon Drop Route &amp; Stop</span>
                    </span>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                      Loading student route assignments...
                    </td>
                  </tr>
                ) : assignments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div className="max-w-md mx-auto space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
                          <Users className="w-6 h-6" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          No Student Route Assignments Yet
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Once students are enrolled via the Sheet Data Hub and routes are mapped in Route Builder, map each student to their stops here.
                        </p>
                        <div className="flex items-center justify-center gap-3 pt-2">
                          <Link
                            href="/institution/data-center"
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition"
                          >
                            <span>Upload Student Roster</span>
                          </Link>
                          <Link
                            href="/institution/routes"
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 text-slate-950 text-xs font-bold rounded-lg hover:bg-amber-400 transition"
                          >
                            <span>Create First Route</span>
                          </Link>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No matching student records found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((row) => {
                    const mRoute = routes.find((r) => r.id === row.morningRouteId);
                    const mStop = mRoute?.stops.find((s) => s.id === row.morningStopId);

                    const aRoute = routes.find((r) => r.id === row.afternoonRouteId);
                    const aStop = aRoute?.stops.find((s) => s.id === row.afternoonStopId);

                    return (
                      <tr key={row.studentId} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3.5 font-mono font-bold text-slate-900">
                          {row.admissionNumber}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          {row.studentName}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-medium">
                            {row.grade}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {mRoute ? (
                            <div>
                              <span className="font-semibold text-slate-900 block">
                                {mRoute.name}
                              </span>
                              <span className="text-[11px] text-amber-600 flex items-center space-x-1">
                                <MapPin className="w-3 h-3" />
                                <span>{mStop?.name || 'Stop pending'}</span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">No Morning Bus Assigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {aRoute ? (
                            <div>
                              <span className="font-semibold text-slate-900 block">
                                {aRoute.name}
                              </span>
                              <span className="text-[11px] text-indigo-600 flex items-center space-x-1">
                                <MapPin className="w-3 h-3" />
                                <span>{aStop?.name || 'Stop pending'}</span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">
                              No Afternoon Bus Assigned
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openAssignModal(row)}
                            className="text-amber-600 font-bold hover:underline"
                          >
                            Modify Assignment
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modify Assignment Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Assign Transportation Route
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedStudent.studentName} ({selectedStudent.admissionNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="space-y-4 text-xs">
              <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-lg space-y-2">
                <span className="font-bold text-amber-900 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-600" />
                  <span>Morning Pickup Route &amp; Stop</span>
                </span>
                <div>
                  <label className="block text-slate-600 text-[11px] mb-1">Morning Route</label>
                  <select
                    value={morningRouteId}
                    onChange={(e) => {
                      const newRId = e.target.value;
                      setMorningRouteId(newRId);
                      const matchingStops = routes.find((r) => r.id === newRId)?.stops;
                      setMorningStopId(matchingStops?.[0]?.id || '');
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 font-medium"
                  >
                    <option value="">-- No Morning Route --</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                {morningRouteId && (
                  <div>
                    <label className="block text-slate-600 text-[11px] mb-1">Pickup Stop</label>
                    <select
                      value={morningStopId}
                      onChange={(e) => setMorningStopId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 font-medium"
                    >
                      {routes
                        .find((r) => r.id === morningRouteId)
                        ?.stops.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-2">
                <span className="font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sunset className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Afternoon Drop Route &amp; Stop</span>
                </span>
                <div>
                  <label className="block text-slate-600 text-[11px] mb-1">
                    Afternoon Route
                  </label>
                  <select
                    value={afternoonRouteId}
                    onChange={(e) => {
                      const newRId = e.target.value;
                      setAfternoonRouteId(newRId);
                      const matchingStops = routes.find((r) => r.id === newRId)?.stops;
                      setAfternoonStopId(matchingStops?.[0]?.id || '');
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 font-medium"
                  >
                    <option value="">-- No Afternoon Route --</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                {afternoonRouteId && (
                  <div>
                    <label className="block text-slate-600 text-[11px] mb-1">
                      Drop-off Stop
                    </label>
                    <select
                      value={afternoonStopId}
                      onChange={(e) => setAfternoonStopId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 font-medium"
                    >
                      {routes
                        .find((r) => r.id === afternoonRouteId)
                        ?.stops.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg shadow-sm"
                >
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
