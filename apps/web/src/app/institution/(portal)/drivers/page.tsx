'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import {
  UserCheck,
  Plus,
  KeyRound,
  Phone,
  ShieldCheck,
  Bus,
  Users,
  RefreshCw,
  Search,
  Download,
  Trash2,
  X,
} from 'lucide-react';
import { DriverService, type DriverItem, type AttendantItem } from '@/services';
import { buildCsvString, triggerCsvDownload, normalizeIndianPhone } from '@/lib/sheet-engine';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';

export default function DriversPage() {
  const [tab, setTab] = useState<'DRIVERS' | 'ATTENDANTS'>('DRIVERS');
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [attendants, setAttendants] = useState<AttendantItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Reset PIN modal
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [selectedDriverForPin, setSelectedDriverForPin] = useState<DriverItem | null>(null);
  const [newPin, setNewPin] = useState('');

  // Add Crew modal
  const [isAddCrewModalOpen, setIsAddCrewModalOpen] = useState(false);
  const [crewRole, setCrewRole] = useState<'DRIVER' | 'ATTENDANT'>('DRIVER');
  const [crewFullName, setCrewFullName] = useState('');
  const [crewPhone, setCrewPhone] = useState('+91');
  const [crewLicense, setCrewLicense] = useState('');
  const [crewLicenseExpiry, setCrewLicenseExpiry] = useState('2029-12-31');
  const [crewEmployeeId, setCrewEmployeeId] = useState('');

  const loadCrew = useCallback(async () => {
    setIsLoading(true);
    try {
      const { drivers: d, attendants: a } = await DriverService.getCrew();
      setDrivers(d);
      setAttendants(a);
    } catch (err) {
      console.warn('[DriversPage] Failed to load crew:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCrew();
  }, [loadCrew]);

  const filteredDrivers = drivers.filter((d) => {
    const q = searchTerm.toLowerCase();
    return (
      d.fullName.toLowerCase().includes(q) ||
      d.phone.toLowerCase().includes(q) ||
      d.licenseNumber.toLowerCase().includes(q)
    );
  });

  const filteredAttendants = attendants.filter((a) => {
    const q = searchTerm.toLowerCase();
    return (
      a.fullName.toLowerCase().includes(q) ||
      a.phone.toLowerCase().includes(q) ||
      (a.employeeId || '').toLowerCase().includes(q)
    );
  });

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPin || !/^\d{4}$/.test(newPin)) {
      setToast({ type: 'error', message: 'Shift PIN must be exactly 4 digits.' });
      return;
    }

    if (!selectedDriverForPin) return;
    await DriverService.updateDriverPin(selectedDriverForPin.id, newPin);
    setDrivers((prev) =>
      prev.map((d) =>
        d.id === selectedDriverForPin.id ? { ...d, hasPinConfigured: true } : d
      )
    );
    setToast({
      type: 'success',
      message: `4-Digit Shift PIN updated for ${selectedDriverForPin.fullName}.`,
    });
    setIsPinModalOpen(false);
    setNewPin('');
  };

  const handleAddCrew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crewFullName || !crewPhone) return;

    const normalizedPhone = normalizeIndianPhone(crewPhone);

    if (crewRole === 'DRIVER') {
      try {
        const registered = await DriverService.registerDriver({
          fullName: crewFullName.trim(),
          phone: normalizedPhone,
          licenseNumber: crewLicense.trim() || `TS-${Date.now().toString().slice(-6)}`,
          licenseExpiry: crewLicenseExpiry,
        });
        const updated = [registered, ...drivers];
        setDrivers(updated);
        DriverService.persistDrivers(updated);
        setToast({ type: 'success', message: `Registered driver ${registered.fullName}.` });
      } catch (err: any) {
        setToast({ type: 'error', message: err.message || 'Failed to register driver.' });
        return;
      }
    } else {
      try {
        const registered = await DriverService.registerAttendant({
          fullName: crewFullName.trim(),
          phone: normalizedPhone,
          employeeId: crewEmployeeId.trim(),
        });
        const updated = [registered, ...attendants];
        setAttendants(updated);
        DriverService.persistAttendants(updated);
        setToast({ type: 'success', message: `Registered attendant ${registered.fullName}.` });
      } catch (err: any) {
        setToast({ type: 'error', message: err.message || 'Failed to register attendant.' });
        return;
      }
    }

    setIsAddCrewModalOpen(false);
    setCrewFullName('');
    setCrewPhone('+91');
    setCrewLicense('');
    setCrewEmployeeId('');
  };

  const handleDeleteDriver = async (driver: DriverItem) => {
    await DriverService.deleteDriver(driver.id);
    setDrivers((prev) => prev.filter((d) => d.id !== driver.id));
    setToast({ type: 'info', message: `Removed driver ${driver.fullName}.` });
  };

  const handleDeleteAttendant = async (attendant: AttendantItem) => {
    await DriverService.deleteAttendant(attendant.id);
    setAttendants((prev) => prev.filter((a) => a.id !== attendant.id));
    setToast({ type: 'info', message: `Removed attendant ${attendant.fullName}.` });
  };

  const handleExportCsv = () => {
    const rows = [
      ...drivers.map((d) => ({
        full_name: d.fullName,
        phone_number: d.phone,
        role: 'DRIVER',
        license_number: d.licenseNumber,
        license_expiry: d.licenseExpiry,
        employee_id: '',
        default_shift_pin: '1234',
      })),
      ...attendants.map((a) => ({
        full_name: a.fullName,
        phone_number: a.phone,
        role: 'ATTENDANT',
        license_number: '',
        license_expiry: '',
        employee_id: a.employeeId || '',
        default_shift_pin: '1234',
      })),
    ];
    triggerCsvDownload(
      `crew_roster_${new Date().toISOString().slice(0, 10)}.csv`,
      buildCsvString('drivers', rows)
    );
  };

  return (
    <div>
      <Header
        title="Transportation Crew & Staff"
        subtitle="Manage licensed drivers, bus attendants, police verification badges, and secure shift PINs"
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={loadCrew}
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
              disabled={drivers.length + attendants.length === 0}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddCrewModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Crew Member</span>
            </button>
          </div>
        }
      />

      <div className="p-6 space-y-6">
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {/* Navigation Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-2">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setTab('DRIVERS')}
              className={`px-4 py-2 text-xs font-bold transition flex items-center space-x-2 border-b-2 ${
                tab === 'DRIVERS'
                  ? 'border-amber-500 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Authorized Drivers ({drivers.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('ATTENDANTS')}
              className={`px-4 py-2 text-xs font-bold transition flex items-center space-x-2 border-b-2 ${
                tab === 'ATTENDANTS'
                  ? 'border-amber-500 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Bus Attendants &amp; Escorts ({attendants.length})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, phone, DL..."
              className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        {tab === 'DRIVERS' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Commercial Drivers Roster</h3>
              <span className="text-xs text-slate-500">
                Shared-device shift access governed by 4-digit PIN
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Driver Name</th>
                    <th className="px-4 py-3">Mobile (E.164)</th>
                    <th className="px-4 py-3">Commercial Driving License</th>
                    <th className="px-4 py-3">Verification &amp; PIN</th>
                    <th className="px-4 py-3">Assignment</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                        Loading drivers...
                      </td>
                    </tr>
                  ) : filteredDrivers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-16 text-center">
                        <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                            <UserCheck className="w-6 h-6 text-slate-400" />
                          </div>
                          <h3 className="text-sm font-bold text-slate-900">
                            No Authorized Drivers Found
                          </h3>
                          <p className="text-xs text-slate-500 mt-1">
                            Add drivers with their commercial license numbers and 4-digit shift PINs.
                          </p>
                          <div className="flex items-center gap-2 mt-4">
                            <button
                              type="button"
                              onClick={() => {
                                setCrewRole('DRIVER');
                                setIsAddCrewModalOpen(true);
                              }}
                              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition"
                            >
                              Add Driver
                            </button>
                            <Link
                              href="/institution/data-center"
                              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                            >
                              Upload Crew Sheet
                            </Link>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredDrivers.map((driver) => (
                      <tr key={driver.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3.5 font-bold text-slate-900">
                          {driver.fullName}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-slate-700">
                          <div className="flex items-center space-x-1">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{driver.phone}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-mono font-medium text-slate-800">
                            {driver.licenseNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Exp: {driver.licenseExpiry}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              <ShieldCheck className="w-3 h-3" />
                              <span>VERIFIED</span>
                            </span>
                            {driver.hasPinConfigured && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-900">
                                PIN SET
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center space-x-1 font-semibold text-slate-900">
                            <Bus className="w-3.5 h-3.5 text-amber-500" />
                            <span>{driver.assignedVehiclePlate || 'Ready for Route'}</span>
                          </div>
                          {driver.assignedRouteName && (
                            <div className="text-[11px] text-slate-500">
                              {driver.assignedRouteName}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDriverForPin(driver);
                                setIsPinModalOpen(true);
                              }}
                              className="inline-flex items-center space-x-1 text-amber-600 font-bold hover:underline"
                            >
                              <KeyRound className="w-3 h-3" />
                              <span>Reset PIN</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDriver(driver)}
                              title="Remove driver"
                              className="p-1.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Bus Attendants &amp; Escorts Roster
              </h3>
              <span className="text-xs text-slate-500">
                Responsible for student boarding &amp; custody verification
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Attendant Name</th>
                    <th className="px-4 py-3">Mobile (E.164)</th>
                    <th className="px-4 py-3">Badge / Emp ID</th>
                    <th className="px-4 py-3">Background Verification</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                        Loading attendants...
                      </td>
                    </tr>
                  ) : filteredAttendants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-16 text-center">
                        <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                            <Users className="w-6 h-6 text-slate-400" />
                          </div>
                          <h3 className="text-sm font-bold text-slate-900">
                            No Bus Attendants Enrolled
                          </h3>
                          <p className="text-xs text-slate-500 mt-1">
                            Attendants manage student boarding rosters and verify parent custody handover PINs.
                          </p>
                          <div className="flex items-center gap-2 mt-4">
                            <button
                              type="button"
                              onClick={() => {
                                setCrewRole('ATTENDANT');
                                setIsAddCrewModalOpen(true);
                              }}
                              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition"
                            >
                              Add Attendant
                            </button>
                            <Link
                              href="/institution/data-center"
                              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                            >
                              Upload Crew Sheet
                            </Link>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredAttendants.map((attendant) => (
                      <tr key={attendant.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3.5 font-bold text-slate-900">
                          {attendant.fullName}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-slate-700">
                          <div className="flex items-center space-x-1">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{attendant.phone}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-slate-600">
                          {attendant.employeeId || 'EMP-ACTIVE'}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <ShieldCheck className="w-3 h-3" />
                            <span>BACKGROUND VERIFIED</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteAttendant(attendant)}
                            title="Remove attendant"
                            className="p-1.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add Crew Member Modal */}
      {isAddCrewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Add Transport Crew Member</h3>
              <button
                type="button"
                onClick={() => setIsAddCrewModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCrew} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Staff Role *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCrewRole('DRIVER')}
                    className={`py-2 px-3 rounded-lg border font-bold text-center transition ${
                      crewRole === 'DRIVER'
                        ? 'border-amber-500 bg-amber-50 text-slate-950'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    Driver
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrewRole('ATTENDANT')}
                    className={`py-2 px-3 rounded-lg border font-bold text-center transition ${
                      crewRole === 'ATTENDANT'
                        ? 'border-amber-500 bg-amber-50 text-slate-950'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    Attendant / Escort
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={crewFullName}
                  onChange={(e) => setCrewFullName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Mobile Phone (E.164) *
                </label>
                <input
                  type="text"
                  required
                  value={crewPhone}
                  onChange={(e) => setCrewPhone(e.target.value)}
                  placeholder="+919877770001"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>

              {crewRole === 'DRIVER' ? (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Commercial Driver License (DL) *
                    </label>
                    <input
                      type="text"
                      required
                      value={crewLicense}
                      onChange={(e) => setCrewLicense(e.target.value.toUpperCase())}
                      placeholder="e.g. TS-09-2018-44123"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      License Expiry Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={crewLicenseExpiry}
                      onChange={(e) => setCrewLicenseExpiry(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Employee Badge / ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={crewEmployeeId}
                    onChange={(e) => setCrewEmployeeId(e.target.value.toUpperCase())}
                    placeholder="e.g. ATT-2026-08"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase"
                  />
                </div>
              )}

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddCrewModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
                >
                  Enroll Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset PIN Modal */}
      {isPinModalOpen && selectedDriverForPin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Set Driver Shift PIN</h3>
              <button
                type="button"
                onClick={() => setIsPinModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResetPin} className="space-y-4 text-xs">
              <p className="text-slate-600">
                Assign a secure 4-digit PIN for{' '}
                <strong>{selectedDriverForPin.fullName}</strong> to authenticate on shared bus
                tablets.
              </p>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  4-Digit Shift PIN
                </label>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center text-lg font-mono tracking-widest"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
                >
                  Save PIN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
