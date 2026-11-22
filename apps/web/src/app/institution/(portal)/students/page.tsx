'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { 
  Users, 
  Search, 
  Plus, 
  Filter, 
  Phone, 
  Bus, 
  CheckCircle2, 
  XCircle,
  FileSpreadsheet,
  Edit2,
  RefreshCw,
  Power
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export interface StudentItem {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  primaryGuardianName: string;
  primaryGuardianPhone: string;
  morningRouteName?: string;
  afternoonRouteName?: string;
  status: 'ACTIVE' | 'INACTIVE';
}

const DEFAULT_SAMPLE_STUDENTS: StudentItem[] = [
  {
    id: 's-1',
    admissionNumber: 'DPS-2026-001',
    firstName: 'Aarav',
    lastName: 'Sharma',
    grade: '4',
    section: 'B',
    primaryGuardianName: 'Vikram Sharma',
    primaryGuardianPhone: '+919876500001',
    morningRouteName: 'Route 101 — Jubilee Hills',
    afternoonRouteName: 'Route 101 — Jubilee Hills',
    status: 'ACTIVE',
  },
  {
    id: 's-2',
    admissionNumber: 'DPS-2026-002',
    firstName: 'Diya',
    lastName: 'Reddy',
    grade: '3',
    section: 'A',
    primaryGuardianName: 'Ananya Reddy',
    primaryGuardianPhone: '+919876500002',
    morningRouteName: 'Route 102 — Gachibowli',
    afternoonRouteName: 'Route 102 — Gachibowli',
    status: 'ACTIVE',
  },
  {
    id: 's-3',
    admissionNumber: 'DPS-2026-003',
    firstName: 'Rohan',
    lastName: 'Verma',
    grade: '5',
    section: 'C',
    primaryGuardianName: 'Sanjay Verma',
    primaryGuardianPhone: '+919876500003',
    morningRouteName: 'Route 101 — Jubilee Hills',
    afternoonRouteName: 'Route 101 — Jubilee Hills',
    status: 'ACTIVE',
  },
  {
    id: 's-4',
    admissionNumber: 'DPS-2026-004',
    firstName: 'Ananya',
    lastName: 'Gupta',
    grade: '2',
    section: 'A',
    primaryGuardianName: 'Priya Gupta',
    primaryGuardianPhone: '+919876500004',
    morningRouteName: 'Route 103 — Kondapur',
    afternoonRouteName: 'Route 103 — Kondapur',
    status: 'ACTIVE',
  },
  {
    id: 's-5',
    admissionNumber: 'DPS-2026-005',
    firstName: 'Kabir',
    lastName: 'Patel',
    grade: '6',
    section: 'B',
    primaryGuardianName: 'Mahesh Patel',
    primaryGuardianPhone: '+919876500005',
    morningRouteName: undefined,
    afternoonRouteName: undefined,
    status: 'ACTIVE',
  },
];

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  
  // Add modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newAdmissionNumber, setNewAdmissionNumber] = useState('');
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newGrade, setNewGrade] = useState('1');
  const [newSection, setNewSection] = useState('A');
  const [newGuardianName, setNewGuardianName] = useState('');
  const [newGuardianPhone, setNewGuardianPhone] = useState('+91');

  // Edit modal state
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);

  // Load students from Supabase and localStorage on mount
  useEffect(() => {
    loadStudents();
  }, []);

  const loadStudents = async () => {
    setIsLoading(true);
    let loadedStudents: StudentItem[] = [];

    // 1. Try reading from localStorage first for immediate responsiveness
    try {
      const saved = localStorage.getItem('schoolride_saved_students');
      if (saved) {
        loadedStudents = JSON.parse(saved);
      }
    } catch {
      // LocalStorage access failure fallback
    }

    // 2. Fetch from Supabase
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('students')
        .select(`
          id,
          admission_number,
          first_name,
          last_name,
          grade,
          section,
          status,
          student_guardians (
            is_primary,
            relationship_type,
            guardians (
              profiles (
                full_name,
                phone_number
              )
            )
          ),
          student_route_assignments (
            morning_route:morning_route_id (name),
            afternoon_route:afternoon_route_id (name)
          )
        `)
        .order('admission_number', { ascending: true });

      if (!error && data && data.length > 0) {
        const dbStudents: StudentItem[] = data.map((s: any) => {
          const primaryLink = s.student_guardians?.find((g: any) => g.is_primary) || s.student_guardians?.[0];
          const profile = primaryLink?.guardians?.profiles;
          const assignment = s.student_route_assignments?.[0];

          return {
            id: s.id,
            admissionNumber: s.admission_number,
            firstName: s.first_name,
            lastName: s.last_name || '',
            grade: s.grade,
            section: s.section,
            primaryGuardianName: profile?.full_name || 'Guardian Assigned',
            primaryGuardianPhone: profile?.phone_number || '+919876500000',
            morningRouteName: assignment?.morning_route?.name,
            afternoonRouteName: assignment?.afternoon_route?.name,
            status: s.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
          };
        });

        // Merge DB students with any local students not in DB
        const existingAdmissions = new Set(dbStudents.map(d => d.admissionNumber.toUpperCase()));
        const uniqueLocal = loadedStudents.filter(l => !existingAdmissions.has(l.admissionNumber.toUpperCase()));
        loadedStudents = [...dbStudents, ...uniqueLocal];
      }
    } catch (err) {
      console.warn('[Students] Failed to query Supabase, falling back to local/default records:', err);
    }

    // 3. Fallback to sample data if empty
    if (loadedStudents.length === 0) {
      loadedStudents = DEFAULT_SAMPLE_STUDENTS;
      try {
        localStorage.setItem('schoolride_saved_students', JSON.stringify(loadedStudents));
      } catch {
        // storage fallback
      }
    }

    setStudents(loadedStudents);
    setIsLoading(false);
  };

  const persistStudents = (updated: StudentItem[]) => {
    setStudents(updated);
    try {
      localStorage.setItem('schoolride_saved_students', JSON.stringify(updated));
    } catch {
      // storage fallback
    }
  };

  const filteredStudents = students.filter((student) => {
    const matchesSearch = 
      student.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.admissionNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.primaryGuardianName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGrade = gradeFilter === 'ALL' || student.grade === gradeFilter;
    const matchesStatus = statusFilter === 'ALL' || student.status === statusFilter;
    return matchesSearch && matchesGrade && matchesStatus;
  });

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdmissionNumber || !newFirstName || !newLastName || !newGuardianPhone) return;

    // Check duplicate admission within school roster
    if (students.some(s => s.admissionNumber.toLowerCase() === newAdmissionNumber.toLowerCase())) {
      alert(`Admission number ${newAdmissionNumber} already exists in this school campus!`);
      return;
    }

    const created: StudentItem = {
      id: `s-${Date.now()}`,
      admissionNumber: newAdmissionNumber.trim().toUpperCase(),
      firstName: newFirstName.trim(),
      lastName: newLastName.trim(),
      grade: newGrade,
      section: newSection,
      primaryGuardianName: newGuardianName.trim() || 'Parent/Guardian',
      primaryGuardianPhone: newGuardianPhone.trim(),
      status: 'ACTIVE',
    };

    // Insert into Supabase if configured
    try {
      const supabase = createClient();
      const { data: schools } = await supabase.from('schools').select('id').limit(1);
      const schoolId = schools?.[0]?.id;

      if (schoolId) {
        await supabase.from('students').insert({
          school_id: schoolId,
          admission_number: created.admissionNumber,
          first_name: created.firstName,
          last_name: created.lastName,
          grade: created.grade,
          section: created.section,
          status: 'ACTIVE',
        });
      }
    } catch (err) {
      console.warn('[Students] Supabase insert error:', err);
    }

    persistStudents([created, ...students]);
    setIsAddModalOpen(false);

    // Reset form
    setNewAdmissionNumber('');
    setNewFirstName('');
    setNewLastName('');
    setNewGuardianName('');
    setNewGuardianPhone('+91');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;

    // Update in Supabase
    try {
      const supabase = createClient();
      await supabase
        .from('students')
        .update({
          first_name: editingStudent.firstName,
          last_name: editingStudent.lastName,
          grade: editingStudent.grade,
          section: editingStudent.section,
          status: editingStudent.status,
        })
        .eq('admission_number', editingStudent.admissionNumber);
    } catch (err) {
      console.warn('[Students] Supabase update notice:', err);
    }

    const updated = students.map((s) => 
      s.admissionNumber === editingStudent.admissionNumber ? editingStudent : s
    );
    persistStudents(updated);
    setEditingStudent(null);
  };

  const handleToggleStatus = async (admissionNumber: string) => {
    const target = students.find((s) => s.admissionNumber === admissionNumber);
    if (!target) return;

    const nextStatus: 'ACTIVE' | 'INACTIVE' = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    // Update in Supabase
    try {
      const supabase = createClient();
      await supabase
        .from('students')
        .update({ status: nextStatus })
        .eq('admission_number', admissionNumber);
    } catch (err) {
      console.warn('[Students] Status update notice:', err);
    }

    const updated = students.map((s) => 
      s.admissionNumber === admissionNumber ? { ...s, status: nextStatus } : s
    );
    persistStudents(updated);
  };

  return (
    <div>
      <Header
        title="Student Rosters & Custody"
        subtitle="Manage enrolled students, primary guardians, emergency contacts, and bus assignments"
        actions={
          <div className="flex items-center space-x-2">
            <button
              onClick={loadStudents}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
              title="Refresh roster from database"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              href="/students/import"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
              <span>Bulk CSV Import</span>
            </Link>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Enroll Student</span>
            </button>
          </div>
        }
      />

      <div className="p-6 space-y-4">
        {/* Search & Filters Bar */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by student name, admission number, guardian..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center space-x-2">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-slate-500 font-medium">Grade:</span>
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
              >
                <option value="ALL">All Grades</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                  <option key={g} value={g.toString()}>Grade {g}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-500 font-medium">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive / Archived</option>
              </select>
            </div>
          </div>
        </div>

        {/* Student Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Admission No.</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Primary Guardian</th>
                  <th className="px-4 py-3">Transportation Assignment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                      Loading student roster from database...
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      No students found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {student.admissionNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {student.firstName} {student.lastName}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2 py-0.5 rounded bg-slate-100 font-medium text-slate-700">
                          Grade {student.grade}-{student.section}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{student.primaryGuardianName}</div>
                        <div className="text-[11px] text-slate-500 font-mono flex items-center space-x-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{student.primaryGuardianPhone}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {student.morningRouteName ? (
                          <div className="flex items-center space-x-1.5 text-slate-800">
                            <Bus className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="truncate max-w-xs">{student.morningRouteName}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Unassigned (Self Transport)</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {student.status === 'ACTIVE' ? (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>ACTIVE</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            <XCircle className="w-3 h-3" />
                            <span>INACTIVE</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => setEditingStudent({ ...student })}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition"
                            title="Edit Student Information"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleToggleStatus(student.admissionNumber)}
                            className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition"
                            title={student.status === 'ACTIVE' ? 'Deactivate Student' : 'Activate Student'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            href="/routes/assign"
                            className="text-amber-600 font-bold hover:underline ml-1"
                          >
                            Assign Bus
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Footer Bar */}
          <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
            <span>Showing {filteredStudents.length} of {students.length} students</span>
            <div className="flex items-center space-x-2">
              <span className="text-[11px] text-slate-400 font-mono">
                {students.filter(s => s.status === 'ACTIVE').length} Active Enrolled
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Enroll Student Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Enroll New Student</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Admission Number *</label>
                <input
                  type="text"
                  required
                  value={newAdmissionNumber}
                  onChange={(e) => setNewAdmissionNumber(e.target.value)}
                  placeholder="e.g. DPS-2026-105"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={newFirstName}
                    onChange={(e) => setNewFirstName(e.target.value)}
                    placeholder="e.g. Aarav"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={newLastName}
                    onChange={(e) => setNewLastName(e.target.value)}
                    placeholder="e.g. Sharma"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Grade *</label>
                  <select
                    value={newGrade}
                    onChange={(e) => setNewGrade(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none font-medium"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(g => (
                      <option key={g} value={g.toString()}>Grade {g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Section *</label>
                  <input
                    type="text"
                    required
                    maxLength={2}
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value.toUpperCase())}
                    placeholder="A"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="block font-bold text-slate-800 mb-2">Primary Guardian Details</label>
                <div className="space-y-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Guardian Full Name</label>
                    <input
                      type="text"
                      value={newGuardianName}
                      onChange={(e) => setNewGuardianName(e.target.value)}
                      placeholder="e.g. Vikram Sharma"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Guardian Mobile (E.164) *</label>
                    <input
                      type="text"
                      required
                      value={newGuardianPhone}
                      onChange={(e) => setNewGuardianPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
                >
                  Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900">Edit Student Record</h3>
                <p className="text-[11px] text-slate-500 font-mono">Admission: {editingStudent.admissionNumber}</p>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="text-slate-400 hover:text-slate-600 p-1 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.firstName}
                    onChange={(e) => setEditingStudent({ ...editingStudent, firstName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.lastName}
                    onChange={(e) => setEditingStudent({ ...editingStudent, lastName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Grade *</label>
                  <select
                    value={editingStudent.grade}
                    onChange={(e) => setEditingStudent({ ...editingStudent, grade: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none font-medium"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(g => (
                      <option key={g} value={g.toString()}>Grade {g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Section *</label>
                  <input
                    type="text"
                    required
                    maxLength={2}
                    value={editingStudent.section}
                    onChange={(e) => setEditingStudent({ ...editingStudent, section: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="block font-bold text-slate-800 mb-2">Primary Guardian Details</label>
                <div className="space-y-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Guardian Name</label>
                    <input
                      type="text"
                      value={editingStudent.primaryGuardianName}
                      onChange={(e) => setEditingStudent({ ...editingStudent, primaryGuardianName: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Guardian Phone (E.164)</label>
                    <input
                      type="text"
                      value={editingStudent.primaryGuardianPhone}
                      onChange={(e) => setEditingStudent({ ...editingStudent, primaryGuardianPhone: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editingStudent.status}
                  onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value as any })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
