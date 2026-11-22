'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { 
  Route as RouteIcon, 
  Search, 
  Bus, 
  MapPin, 
  CheckCircle2, 
  Users, 
  ArrowRight,
  Filter,
  RefreshCw
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export interface RouteOption {
  id: string;
  name: string;
  routeType: 'MORNING_PICKUP' | 'AFTERNOON_DROP';
  stops: { id: string; name: string }[];
}

export interface AssignmentRow {
  studentId: string;
  admissionNumber: string;
  studentName: string;
  grade: string;
  morningRouteId?: string;
  morningStopId?: string;
  afternoonRouteId?: string;
  afternoonStopId?: string;
}

const DEFAULT_AVAILABLE_ROUTES: RouteOption[] = [
  {
    id: 'r-1',
    name: 'Route 101 — Jubilee Hills Express (Morning)',
    routeType: 'MORNING_PICKUP',
    stops: [
      { id: 'st-1', name: 'Road No. 10 Junction' },
      { id: 'st-2', name: 'Journalist Colony' },
      { id: 'st-3', name: 'Road No. 36 Circle' },
    ],
  },
  {
    id: 'r-2',
    name: 'Route 101 — Jubilee Hills Drop (Afternoon)',
    routeType: 'AFTERNOON_DROP',
    stops: [
      { id: 'st-6', name: 'Road No. 36 Circle' },
      { id: 'st-7', name: 'Journalist Colony' },
      { id: 'st-8', name: 'Road No. 10 Junction' },
    ],
  },
  {
    id: 'r-3',
    name: 'Route 102 — Gachibowli Feeder (Morning)',
    routeType: 'MORNING_PICKUP',
    stops: [
      { id: 'st-9', name: 'Telecom Nagar' },
      { id: 'st-10', name: 'Gachibowli Stadium' },
    ],
  },
  {
    id: 'r-4',
    name: 'Route 102 — Gachibowli Return (Afternoon)',
    routeType: 'AFTERNOON_DROP',
    stops: [
      { id: 'st-11', name: 'Gachibowli Stadium' },
      { id: 'st-12', name: 'Telecom Nagar' },
    ],
  },
];

const DEFAULT_ASSIGNMENTS: AssignmentRow[] = [
  {
    studentId: 's-1',
    admissionNumber: 'DPS-2026-001',
    studentName: 'Aarav Sharma',
    grade: '4-B',
    morningRouteId: 'r-1',
    morningStopId: 'st-1',
    afternoonRouteId: 'r-2',
    afternoonStopId: 'st-8',
  },
  {
    studentId: 's-2',
    admissionNumber: 'DPS-2026-002',
    studentName: 'Diya Reddy',
    grade: '3-A',
    morningRouteId: 'r-3',
    morningStopId: 'st-9',
    afternoonRouteId: 'r-4',
    afternoonStopId: 'st-12',
  },
  {
    studentId: 's-3',
    admissionNumber: 'DPS-2026-003',
    studentName: 'Rohan Verma',
    grade: '5-C',
    morningRouteId: 'r-1',
    morningStopId: 'st-2',
    afternoonRouteId: 'r-2',
    afternoonStopId: 'st-7',
  },
  {
    studentId: 's-4',
    admissionNumber: 'DPS-2026-004',
    studentName: 'Ananya Gupta',
    grade: '2-A',
    morningRouteId: undefined,
    morningStopId: undefined,
    afternoonRouteId: undefined,
    afternoonStopId: undefined,
  },
  {
    studentId: 's-5',
    admissionNumber: 'DPS-2026-005',
    studentName: 'Kabir Patel',
    grade: '6-B',
    morningRouteId: undefined,
    morningStopId: undefined,
    afternoonRouteId: undefined,
    afternoonStopId: undefined,
  },
];

export default function StudentRouteAssignmentsPage() {
  const [routes, setRoutes] = useState<RouteOption[]>(DEFAULT_AVAILABLE_ROUTES);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<AssignmentRow | null>(null);

  // Edit Assignment Form state
  const [morningRouteId, setMorningRouteId] = useState<string>('');
  const [morningStopId, setMorningStopId] = useState<string>('');
  const [afternoonRouteId, setAfternoonRouteId] = useState<string>('');
  const [afternoonStopId, setAfternoonStopId] = useState<string>('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    let loadedAssignments: AssignmentRow[] = [];
    let loadedRoutes: RouteOption[] = DEFAULT_AVAILABLE_ROUTES;

    // 1. Read from localStorage
    try {
      const savedAssign = localStorage.getItem('schoolride_saved_assignments');
      if (savedAssign) loadedAssignments = JSON.parse(savedAssign);
      const savedRoutes = localStorage.getItem('schoolride_saved_routes_data');
      if (savedRoutes) loadedRoutes = JSON.parse(savedRoutes);
    } catch {
      // storage fallback
    }

    // 2. Fetch routes and assignments from Supabase
    try {
      const supabase = createClient();

      const { data: dbRoutes } = await supabase
        .from('routes')
        .select(`
          id,
          name,
          route_type,
          route_stops (
            id,
            stop_name,
            sequence_index
          )
        `);

      if (dbRoutes && dbRoutes.length > 0) {
        loadedRoutes = dbRoutes.map((r: any) => ({
          id: r.id,
          name: r.name,
          routeType: r.route_type as any,
          stops: (r.route_stops || [])
            .sort((a: any, b: any) => a.sequence_index - b.sequence_index)
            .map((s: any) => ({ id: s.id, name: s.stop_name })),
        }));
      }

      // Fetch students and their current assignments
      const { data: dbStudents } = await supabase
        .from('students')
        .select(`
          id,
          admission_number,
          first_name,
          last_name,
          grade,
          section,
          student_route_assignments (
            morning_route_id,
            morning_pickup_stop_id,
            afternoon_route_id,
            afternoon_drop_stop_id
          )
        `);

      if (dbStudents && dbStudents.length > 0) {
        const fromDb: AssignmentRow[] = dbStudents.map((s: any) => {
          const assign = s.student_route_assignments?.[0];
          return {
            studentId: s.id,
            admissionNumber: s.admission_number,
            studentName: `${s.first_name} ${s.last_name}`.trim(),
            grade: `${s.grade}-${s.section}`,
            morningRouteId: assign?.morning_route_id || undefined,
            morningStopId: assign?.morning_pickup_stop_id || undefined,
            afternoonRouteId: assign?.afternoon_route_id || undefined,
            afternoonStopId: assign?.afternoon_drop_stop_id || undefined,
          };
        });

        // Merge
        const existingIds = new Set(fromDb.map(f => f.studentId));
        const uniqueLocal = loadedAssignments.filter(l => !existingIds.has(l.studentId));
        loadedAssignments = [...fromDb, ...uniqueLocal];
      }
    } catch (err) {
      console.warn('[Assignments] Supabase fetch notice:', err);
    }

    if (loadedAssignments.length === 0) {
      loadedAssignments = DEFAULT_ASSIGNMENTS;
      try {
        localStorage.setItem('schoolride_saved_assignments', JSON.stringify(loadedAssignments));
      } catch {
        // fallback
      }
    }

    setRoutes(loadedRoutes);
    setAssignments(loadedAssignments);
    setIsLoading(false);
  };

  const persistAssignments = (updated: AssignmentRow[]) => {
    setAssignments(updated);
    try {
      localStorage.setItem('schoolride_saved_assignments', JSON.stringify(updated));
    } catch {
      // storage fallback
    }
  };

  const filtered = assignments.filter(
    (a) =>
      a.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.admissionNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openAssignModal = (row: AssignmentRow) => {
    setSelectedStudent(row);
    const morningRoutes = routes.filter(r => r.routeType === 'MORNING_PICKUP' || r.name.toLowerCase().includes('morning'));
    const afternoonRoutes = routes.filter(r => r.routeType === 'AFTERNOON_DROP' || r.name.toLowerCase().includes('afternoon') || r.name.toLowerCase().includes('drop'));

    const initialMRoute = row.morningRouteId || morningRoutes[0]?.id || '';
    const initialMStop = row.morningStopId || morningRoutes.find(r => r.id === initialMRoute)?.stops[0]?.id || '';
    
    const initialARoute = row.afternoonRouteId || afternoonRoutes[0]?.id || '';
    const initialAStop = row.afternoonStopId || afternoonRoutes.find(r => r.id === initialARoute)?.stops[0]?.id || '';

    setMorningRouteId(initialMRoute);
    setMorningStopId(initialMStop);
    setAfternoonRouteId(initialARoute);
    setAfternoonStopId(initialAStop);
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    // Upsert into Supabase
    try {
      const supabase = createClient();
      await supabase
        .from('student_route_assignments')
        .upsert({
          student_id: selectedStudent.studentId,
          morning_route_id: morningRouteId || null,
          morning_pickup_stop_id: morningStopId || null,
          afternoon_route_id: afternoonRouteId || null,
          afternoon_drop_stop_id: afternoonStopId || null,
          is_active: true,
        }, { onConflict: 'student_id' });
    } catch (err) {
      console.warn('[Assignments] Supabase upsert notice:', err);
    }

    const updated = assignments.map((a) => {
      if (a.studentId === selectedStudent.studentId) {
        return {
          ...a,
          morningRouteId: morningRouteId || undefined,
          morningStopId: morningStopId || undefined,
          afternoonRouteId: afternoonRouteId || undefined,
          afternoonStopId: afternoonStopId || undefined,
        };
      }
      return a;
    });

    persistAssignments(updated);
    setSelectedStudent(null);
  };

  return (
    <div>
      <Header
        title="Student Route & Stop Assignments"
        subtitle="Map students to morning pickup and afternoon drop stops with automated cross-school safety enforcement"
        actions={
          <div className="flex items-center space-x-2">
            <button
              onClick={loadData}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
              title="Refresh assignments"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              href="/routes"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
            >
              <Bus className="w-3.5 h-3.5" />
              <span>GIS Route Builder</span>
            </Link>
          </div>
        }
      />

      <div className="p-6 space-y-4">
        {/* Search Bar */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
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
          <span className="text-xs text-slate-500">
            {assignments.filter((a) => a.morningRouteId).length} of {assignments.length} assigned
          </span>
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
                  <th className="px-4 py-3">🌅 Morning Pickup Route & Stop</th>
                  <th className="px-4 py-3">🌇 Afternoon Drop Route & Stop</th>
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
                          {mRoute && mStop ? (
                            <div>
                              <span className="font-semibold text-slate-900 block">{mRoute.name}</span>
                              <span className="text-[11px] text-amber-600 flex items-center space-x-1">
                                <MapPin className="w-3 h-3" />
                                <span>{mStop.name}</span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">No Morning Bus Assigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {aRoute && aStop ? (
                            <div>
                              <span className="font-semibold text-slate-900 block">{aRoute.name}</span>
                              <span className="text-[11px] text-indigo-600 flex items-center space-x-1">
                                <MapPin className="w-3 h-3" />
                                <span>{aStop.name}</span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">No Afternoon Bus Assigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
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
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900">Assign Transportation Route</h3>
                <p className="text-xs text-slate-500 font-mono">Student: {selectedStudent.studentName} ({selectedStudent.admissionNumber})</p>
              </div>
              <button onClick={() => setSelectedStudent(null)} className="text-slate-400 hover:text-slate-600 text-lg font-bold">
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="space-y-4 text-xs">
              {/* Morning Section */}
              <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-lg space-y-2">
                <span className="font-bold text-amber-900 block">🌅 Morning Pickup Route & Stop</span>
                <div>
                  <label className="block text-slate-600 text-[11px] mb-1">Morning Route</label>
                  <select
                    value={morningRouteId}
                    onChange={(e) => {
                      const newRId = e.target.value;
                      setMorningRouteId(newRId);
                      const matchingStops = routes.find(r => r.id === newRId)?.stops;
                      if (matchingStops && matchingStops.length > 0) {
                        setMorningStopId(matchingStops[0].id);
                      }
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value="">-- No Morning Route --</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                {morningRouteId && (
                  <div>
                    <label className="block text-slate-600 text-[11px] mb-1">Pickup Stop</label>
                    <select
                      value={morningStopId}
                      onChange={(e) => setMorningStopId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-amber-500 font-medium"
                    >
                      {routes.find((r) => r.id === morningRouteId)?.stops.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Afternoon Section */}
              <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-2">
                <span className="font-bold text-indigo-900 block">🌇 Afternoon Drop Route & Stop</span>
                <div>
                  <label className="block text-slate-600 text-[11px] mb-1">Afternoon Route</label>
                  <select
                    value={afternoonRouteId}
                    onChange={(e) => {
                      const newRId = e.target.value;
                      setAfternoonRouteId(newRId);
                      const matchingStops = routes.find(r => r.id === newRId)?.stops;
                      if (matchingStops && matchingStops.length > 0) {
                        setAfternoonStopId(matchingStops[0].id);
                      }
                    }}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-indigo-500 font-medium"
                  >
                    <option value="">-- No Afternoon Route --</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                {afternoonRouteId && (
                  <div>
                    <label className="block text-slate-600 text-[11px] mb-1">Drop-off Stop</label>
                    <select
                      value={afternoonStopId}
                      onChange={(e) => setAfternoonStopId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-indigo-500 font-medium"
                    >
                      {routes.find((r) => r.id === afternoonRouteId)?.stops.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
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
