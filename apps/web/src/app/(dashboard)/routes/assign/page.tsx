'use client';

import React, { useState } from 'react';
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
  Filter
} from 'lucide-react';

interface AssignmentRow {
  studentId: string;
  admissionNumber: string;
  studentName: string;
  grade: string;
  morningRouteId?: string;
  morningStopId?: string;
  afternoonRouteId?: string;
  afternoonStopId?: string;
}

const AVAILABLE_ROUTES = [
  {
    id: 'r-1',
    name: 'Route 101 — Jubilee Hills Express (Morning)',
    stops: [
      { id: 'st-1', name: 'Road No. 10 Junction' },
      { id: 'st-2', name: 'Journalist Colony' },
      { id: 'st-3', name: 'Road No. 36 Circle' },
    ],
  },
  {
    id: 'r-2',
    name: 'Route 101 — Jubilee Hills Drop (Afternoon)',
    stops: [
      { id: 'st-6', name: 'Road No. 36 Circle' },
      { id: 'st-7', name: 'Journalist Colony' },
      { id: 'st-8', name: 'Road No. 10 Junction' },
    ],
  },
  {
    id: 'r-3',
    name: 'Route 102 — Gachibowli Feeder (Morning)',
    stops: [
      { id: 'st-9', name: 'Telecom Nagar' },
      { id: 'st-10', name: 'Gachibowli Stadium' },
    ],
  },
];

const INITIAL_ASSIGNMENTS: AssignmentRow[] = [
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
  const [assignments, setAssignments] = useState<AssignmentRow[]>(INITIAL_ASSIGNMENTS);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<AssignmentRow | null>(null);

  // Edit Assignment Form state
  const [morningRouteId, setMorningRouteId] = useState<string>('r-1');
  const [morningStopId, setMorningStopId] = useState<string>('st-1');
  const [afternoonRouteId, setAfternoonRouteId] = useState<string>('r-2');
  const [afternoonStopId, setAfternoonStopId] = useState<string>('st-8');

  const filtered = assignments.filter(
    (a) =>
      a.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.admissionNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openAssignModal = (row: AssignmentRow) => {
    setSelectedStudent(row);
    setMorningRouteId(row.morningRouteId || 'r-1');
    setMorningStopId(row.morningStopId || 'st-1');
    setAfternoonRouteId(row.afternoonRouteId || 'r-2');
    setAfternoonStopId(row.afternoonStopId || 'st-8');
  };

  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    const updated = assignments.map((a) => {
      if (a.studentId === selectedStudent.studentId) {
        return {
          ...a,
          morningRouteId,
          morningStopId,
          afternoonRouteId,
          afternoonStopId,
        };
      }
      return a;
    });

    setAssignments(updated);
    setSelectedStudent(null);
  };

  return (
    <div>
      <Header
        title="Student Route & Stop Assignments"
        subtitle="Map students to morning pickup and afternoon drop stops with automated cross-school safety enforcement"
        actions={
          <Link
            href="/routes"
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
          >
            <Bus className="w-3.5 h-3.5" />
            <span>Manage Routes</span>
          </Link>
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
                {filtered.map((row) => {
                  const mRoute = AVAILABLE_ROUTES.find((r) => r.id === row.morningRouteId);
                  const mStop = mRoute?.stops.find((s) => s.id === row.morningStopId);

                  const aRoute = AVAILABLE_ROUTES.find((r) => r.id === row.afternoonRouteId);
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
                })}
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
                <h3 className="font-bold text-base text-slate-900">Assign Transportation Route</h3>
                <p className="text-xs text-slate-500">Student: {selectedStudent.studentName} ({selectedStudent.admissionNumber})</p>
              </div>
              <button onClick={() => setSelectedStudent(null)} className="text-slate-400 hover:text-slate-600">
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
                    onChange={(e) => setMorningRouteId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-amber-500"
                  >
                    {AVAILABLE_ROUTES.filter((r) => r.name.includes('Morning')).map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 text-[11px] mb-1">Pickup Stop</label>
                  <select
                    value={morningStopId}
                    onChange={(e) => setMorningStopId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-amber-500"
                  >
                    {AVAILABLE_ROUTES.find((r) => r.id === morningRouteId)?.stops.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Afternoon Section */}
              <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-2">
                <span className="font-bold text-indigo-900 block">🌇 Afternoon Drop Route & Stop</span>
                <div>
                  <label className="block text-slate-600 text-[11px] mb-1">Afternoon Route</label>
                  <select
                    value={afternoonRouteId}
                    onChange={(e) => setAfternoonRouteId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-indigo-500"
                  >
                    {AVAILABLE_ROUTES.filter((r) => r.name.includes('Afternoon')).map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 text-[11px] mb-1">Drop-off Stop</label>
                  <select
                    value={afternoonStopId}
                    onChange={(e) => setAfternoonStopId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded p-1.5 focus:ring-1 focus:ring-indigo-500"
                  >
                    {AVAILABLE_ROUTES.find((r) => r.id === afternoonRouteId)?.stops.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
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
