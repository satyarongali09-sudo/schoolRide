'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { 
  Users, 
  Search, 
  Plus, 
  UploadCloud, 
  Filter, 
  Phone, 
  Bus, 
  ShieldCheck, 
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  FileSpreadsheet
} from 'lucide-react';

interface StudentItem {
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

const INITIAL_STUDENTS: StudentItem[] = [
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
  const [students, setStudents] = useState<StudentItem[]>(INITIAL_STUDENTS);
  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New student form state
  const [newAdmissionNumber, setNewAdmissionNumber] = useState('');
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newGrade, setNewGrade] = useState('1');
  const [newSection, setNewSection] = useState('A');
  const [newGuardianName, setNewGuardianName] = useState('');
  const [newGuardianPhone, setNewGuardianPhone] = useState('+91');

  const filteredStudents = students.filter((student) => {
    const matchesSearch = 
      student.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.admissionNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGrade = gradeFilter === 'ALL' || student.grade === gradeFilter;
    return matchesSearch && matchesGrade;
  });

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdmissionNumber || !newFirstName || !newLastName || !newGuardianPhone) return;

    // Check duplicate admission within this school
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

    setStudents([created, ...students]);
    setIsAddModalOpen(false);

    // Reset form
    setNewAdmissionNumber('');
    setNewFirstName('');
    setNewLastName('');
    setNewGuardianName('');
    setNewGuardianPhone('+91');
  };

  return (
    <div>
      <Header
        title="Student Rosters & Custody"
        subtitle="Manage enrolled students, primary guardians, emergency contacts, and bus assignments"
        actions={
          <div className="flex items-center space-x-2">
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
              placeholder="Search by student name or admission number..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center space-x-2 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500 font-medium">Grade:</span>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            >
              <option value="ALL">All Grades</option>
              <option value="1">Grade 1</option>
              <option value="2">Grade 2</option>
              <option value="3">Grade 3</option>
              <option value="4">Grade 4</option>
              <option value="5">Grade 5</option>
              <option value="6">Grade 6</option>
            </select>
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
                {filteredStudents.length === 0 ? (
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
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>ENROLLED</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href="/routes/assign"
                          className="text-amber-600 font-bold hover:underline"
                        >
                          Assign Bus
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination bar */}
          <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
            <span>Showing {filteredStudents.length} of {students.length} students</span>
            <div className="flex items-center space-x-2">
              <button disabled className="p-1 rounded bg-white border border-slate-200 text-slate-300 cursor-not-allowed">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-slate-700">1</span>
              <button disabled className="p-1 rounded bg-white border border-slate-200 text-slate-300 cursor-not-allowed">
                <ChevronRight className="w-4 h-4" />
              </button>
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
                className="text-slate-400 hover:text-slate-600 p-1"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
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
    </div>
  );
}
