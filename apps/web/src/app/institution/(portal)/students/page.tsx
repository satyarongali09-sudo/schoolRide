'use client';

import React, { useState, useEffect, useCallback } from 'react';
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
  Power,
  Trash2,
  Download,
  X,
  Copy,
  KeyRound,
} from 'lucide-react';
import { StudentService, type StudentItem } from '@/services';
import {
  buildCsvString,
  triggerCsvDownload,
  normalizeIndianPhone,
  buildRegistrationToken,
} from '@/lib/sheet-engine';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [assignFilter, setAssignFilter] = useState<'ALL' | 'ASSIGNED' | 'UNASSIGNED'>('ALL');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [copiedTokenId, setCopiedTokenId] = useState<string | null>(null);

  // Quick inline row add state
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [qAdmission, setQAdmission] = useState('');
  const [qFirst, setQFirst] = useState('');
  const [qLast, setQLast] = useState('');
  const [qGrade, setQGrade] = useState('4');
  const [qSection, setQSection] = useState('A');
  const [qGuardian, setQGuardian] = useState('');
  const [qPhone, setQPhone] = useState('+91');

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

  const loadStudents = useCallback(async () => {
    setIsLoading(true);
    try {
      const loaded = await StudentService.getStudents();
      setStudents(loaded);
    } catch (err) {
      console.warn('[StudentsPage] Failed to query students:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const persistStudents = (updated: StudentItem[]) => {
    setStudents(updated);
    StudentService.persistStudents(updated);
  };

  const filteredStudents = students.filter((student) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      student.firstName.toLowerCase().includes(q) ||
      student.lastName.toLowerCase().includes(q) ||
      student.admissionNumber.toLowerCase().includes(q) ||
      student.primaryGuardianName.toLowerCase().includes(q) ||
      student.primaryGuardianPhone.toLowerCase().includes(q);
    const matchesGrade = gradeFilter === 'ALL' || student.grade === gradeFilter;
    const matchesStatus = statusFilter === 'ALL' || student.status === statusFilter;
    const isAssigned = Boolean(student.morningRouteName || student.afternoonRouteName);
    const matchesAssign =
      assignFilter === 'ALL' ||
      (assignFilter === 'ASSIGNED' && isAssigned) ||
      (assignFilter === 'UNASSIGNED' && !isAssigned);
    return matchesSearch && matchesGrade && matchesStatus && matchesAssign;
  });

  const enrollHelper = async (payload: {
    admissionNumber: string;
    firstName: string;
    lastName: string;
    grade: string;
    section: string;
    guardianName: string;
    guardianPhone: string;
  }) => {
    const cleanAdm = payload.admissionNumber.trim().toUpperCase();
    if (students.some((s) => s.admissionNumber.toUpperCase() === cleanAdm)) {
      setToast({
        type: 'error',
        message: `Admission number ${cleanAdm} already exists in this campus.`,
      });
      return false;
    }

    const normalizedPhone = normalizeIndianPhone(payload.guardianPhone);
    const created = await StudentService.enrollStudent({
      admissionNumber: cleanAdm,
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      grade: payload.grade,
      section: payload.section.trim().toUpperCase() || 'A',
      guardianName: payload.guardianName.trim() || 'Parent / Guardian',
      guardianPhone: normalizedPhone,
    });

    persistStudents([created, ...students]);
    setToast({
      type: 'success',
      message: `Enrolled ${created.firstName} ${created.lastName} (${created.admissionNumber}).`,
    });
    return true;
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdmissionNumber || !newFirstName || !newGuardianPhone) return;
    try {
      const ok = await enrollHelper({
        admissionNumber: newAdmissionNumber,
        firstName: newFirstName,
        lastName: newLastName,
        grade: newGrade,
        section: newSection,
        guardianName: newGuardianName,
        guardianPhone: newGuardianPhone,
      });
      if (ok) {
        setIsAddModalOpen(false);
        setNewAdmissionNumber('');
        setNewFirstName('');
        setNewLastName('');
        setNewGuardianName('');
        setNewGuardianPhone('+91');
      }
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Failed to enroll student.' });
    }
  };

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qAdmission || !qFirst || !qPhone) return;
    try {
      const ok = await enrollHelper({
        admissionNumber: qAdmission,
        firstName: qFirst,
        lastName: qLast,
        grade: qGrade,
        section: qSection,
        guardianName: qGuardian,
        guardianPhone: qPhone,
      });
      if (ok) {
        setQAdmission('');
        setQFirst('');
        setQLast('');
        setQGuardian('');
        setQPhone('+91');
      }
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Failed to add student.' });
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    const normalized: StudentItem = {
      ...editingStudent,
      primaryGuardianPhone: normalizeIndianPhone(editingStudent.primaryGuardianPhone),
    };
    await StudentService.updateStudent(normalized);
    const updated = students.map((s) =>
      s.admissionNumber === normalized.admissionNumber ? normalized : s
    );
    persistStudents(updated);
    setEditingStudent(null);
    setToast({
      type: 'success',
      message: `Updated record for ${normalized.firstName} ${normalized.lastName}.`,
    });
  };

  const handleToggleStatus = async (admissionNumber: string) => {
    const target = students.find((s) => s.admissionNumber === admissionNumber);
    if (!target) return;

    const nextStatus: 'ACTIVE' | 'INACTIVE' = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const modified: StudentItem = { ...target, status: nextStatus };

    await StudentService.updateStudent(modified);
    persistStudents(students.map((s) => (s.admissionNumber === admissionNumber ? modified : s)));
    setToast({
      type: 'info',
      message: `${target.firstName} ${target.lastName} marked ${nextStatus}.`,
    });
  };

  const handleDeleteStudent = async (student: StudentItem) => {
    await StudentService.deleteStudent(student.admissionNumber);
    persistStudents(students.filter((s) => s.admissionNumber !== student.admissionNumber));
    setToast({
      type: 'info',
      message: `Removed ${student.firstName} ${student.lastName} (${student.admissionNumber}) from roster.`,
    });
  };

  const handleExportCsv = () => {
    const csv = buildCsvString(
      'students',
      filteredStudents.map((s) => ({
        admission_number: s.admissionNumber,
        first_name: s.firstName,
        last_name: s.lastName,
        grade: s.grade,
        section: s.section,
        guardian_name: s.primaryGuardianName,
        guardian_phone: s.primaryGuardianPhone,
      }))
    );
    triggerCsvDownload(`students_roster_${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div>
      <Header
        title="Student Rosters & Custody"
        subtitle="Manage enrolled students, primary guardians, inline table entry, and bus assignments"
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={loadStudents}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-600 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredStudents.length === 0}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export CSV</span>
            </button>
            <Link
              href="/institution/students/import"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
              <span>Bulk Import</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowQuickAdd((v) => !v)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>Inline Row</span>
            </button>
            <button
              type="button"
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
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {/* Search & Filters Bar */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, admission no., guardian, phone..."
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
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium"
              >
                <option value="ALL">All Grades</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                  <option key={g} value={g.toString()}>
                    Grade {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-500 font-medium">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-500 font-medium">Bus:</span>
              <select
                value={assignFilter}
                onChange={(e) => setAssignFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium"
              >
                <option value="ALL">All</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="UNASSIGNED">Unassigned</option>
              </select>
            </div>
          </div>
        </div>

        {/* Inline Quick-Add Row Bar */}
        {showQuickAdd && (
          <form
            onSubmit={handleQuickAddSubmit}
            className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-end text-xs"
          >
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                Admission No.*
              </label>
              <input
                type="text"
                required
                value={qAdmission}
                onChange={(e) => setQAdmission(e.target.value.toUpperCase())}
                placeholder="SCH-2026-105"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                First Name*
              </label>
              <input
                type="text"
                required
                value={qFirst}
                onChange={(e) => setQFirst(e.target.value)}
                placeholder="Aarav"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">Last Name</label>
              <input
                type="text"
                value={qLast}
                onChange={(e) => setQLast(e.target.value)}
                placeholder="Patel"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">Grade*</label>
              <input
                type="text"
                required
                value={qGrade}
                onChange={(e) => setQGrade(e.target.value)}
                placeholder="4"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">Section</label>
              <input
                type="text"
                maxLength={2}
                value={qSection}
                onChange={(e) => setQSection(e.target.value.toUpperCase())}
                placeholder="A"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 uppercase"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                Guardian Name
              </label>
              <input
                type="text"
                value={qGuardian}
                onChange={(e) => setQGuardian(e.target.value)}
                placeholder="Sunil Patel"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                Guardian Phone*
              </label>
              <input
                type="text"
                required
                value={qPhone}
                onChange={(e) => setQPhone(e.target.value)}
                placeholder="+919876501111"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg shadow-sm"
            >
              Add to Table
            </button>
          </form>
        )}

        {/* Student Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Admission No.</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">SRT App Token</th>
                  <th className="px-4 py-3">Primary Guardian</th>
                  <th className="px-4 py-3">Transportation Assignment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                      Loading student roster...
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                          <Users className="w-6 h-6 text-slate-400" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {students.length === 0
                            ? 'No Student Records Yet'
                            : 'No Students Match Filter'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          {students.length === 0
                            ? 'Ingest your Excel/CSV sheet in the Sheet Data Hub or add a student inline above.'
                            : 'Try adjusting your search term or filters.'}
                        </p>
                        {students.length === 0 && (
                          <div className="flex items-center gap-2 mt-4">
                            <Link
                              href="/institution/data-center"
                              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition"
                            >
                              Open Sheet Data Hub
                            </Link>
                            <button
                              type="button"
                              onClick={() => setIsAddModalOpen(true)}
                              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                            >
                              Enroll Manually
                            </button>
                          </div>
                        )}
                      </div>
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
                        {(() => {
                          const token =
                            student.registrationToken ||
                            buildRegistrationToken(student.admissionNumber, student.firstName);
                          const isCopied = copiedTokenId === student.id;
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                setCopiedTokenId(student.id);
                                setToast({
                                  type: 'success',
                                  message: `Copied Parent App claim token ${token} for ${student.firstName}.`,
                                });
                                try {
                                  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                                    Promise.resolve(navigator.clipboard.writeText(token)).catch(() => {});
                                  }
                                } catch {
                                  // Ignore clipboard permission errors in sandboxed contexts
                                }
                                setTimeout(() => {
                                  setCopiedTokenId((curr) => (curr === student.id ? null : curr));
                                }, 2500);
                              }}
                              title="Copy Parent App claim token"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF6DF] hover:bg-[#FDEBC2] text-[#9A6E04] border border-[#F3CF7A] font-mono text-[11px] font-bold transition cursor-pointer"
                            >
                              <KeyRound className="w-3 h-3 shrink-0" />
                              <span>{isCopied ? `Copied: ${token}` : token}</span>
                              <Copy className="w-2.5 h-2.5 opacity-70 shrink-0" />
                            </button>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {student.primaryGuardianName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono flex items-center space-x-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{student.primaryGuardianPhone}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {student.morningRouteName || student.afternoonRouteName ? (
                          <div className="flex items-center space-x-1.5 text-slate-800">
                            <Bus className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="truncate max-w-xs">
                              {student.morningRouteName || student.afternoonRouteName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">
                            Unassigned (Self Transport)
                          </span>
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
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingStudent({ ...student })}
                            className="p-1.5 hover:bg-slate-100 rounded text-slate-600 hover:text-slate-900 transition"
                            title="Edit Student"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(student.admissionNumber)}
                            className="p-1.5 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition"
                            title={
                              student.status === 'ACTIVE'
                                ? 'Deactivate Student'
                                : 'Activate Student'
                            }
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(student)}
                            className="p-1.5 hover:bg-rose-50 rounded text-slate-400 hover:text-rose-600 transition"
                            title="Delete Student"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            href="/institution/routes/assign"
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

          <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              Showing {filteredStudents.length} of {students.length} students
            </span>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
              {students.filter((s) => s.status === 'ACTIVE').length} Active Enrolled
            </span>
          </div>
        </div>
      </div>

      {/* Enroll Student Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Enroll New Student</h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Admission Number *
                </label>
                <input
                  type="text"
                  required
                  value={newAdmissionNumber}
                  onChange={(e) => setNewAdmissionNumber(e.target.value)}
                  placeholder="e.g. SCH-2026-105"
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
                  <label className="block font-medium text-slate-700 mb-1">Last Name</label>
                  <input
                    type="text"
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
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                      <option key={g} value={g.toString()}>
                        Grade {g}
                      </option>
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
                <label className="block font-bold text-slate-800 mb-2">
                  Primary Guardian Details
                </label>
                <div className="space-y-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Guardian Full Name
                    </label>
                    <input
                      type="text"
                      value={newGuardianName}
                      onChange={(e) => setNewGuardianName(e.target.value)}
                      placeholder="e.g. Vikram Sharma"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Guardian Mobile (E.164) *
                    </label>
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
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900">Edit Student Record</h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  Admission: {editingStudent.admissionNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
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
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, firstName: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Last Name</label>
                  <input
                    type="text"
                    value={editingStudent.lastName}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, lastName: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Grade *</label>
                  <select
                    value={editingStudent.grade}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, grade: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                      <option key={g} value={g.toString()}>
                        Grade {g}
                      </option>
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
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        section: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs uppercase"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="block font-bold text-slate-800 mb-2">
                  Primary Guardian Details
                </label>
                <div className="space-y-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Guardian Name</label>
                    <input
                      type="text"
                      value={editingStudent.primaryGuardianName}
                      onChange={(e) =>
                        setEditingStudent({
                          ...editingStudent,
                          primaryGuardianName: e.target.value,
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Guardian Phone (E.164)
                    </label>
                    <input
                      type="text"
                      value={editingStudent.primaryGuardianPhone}
                      onChange={(e) =>
                        setEditingStudent({
                          ...editingStudent,
                          primaryGuardianPhone: e.target.value,
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editingStudent.status}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, status: e.target.value as any })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium"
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
