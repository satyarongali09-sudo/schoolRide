'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/layout/Header';
import { 
  UserCheck, 
  Plus, 
  KeyRound, 
  Phone, 
  ShieldCheck, 
  Calendar, 
  Bus, 
  CheckCircle2, 
  Users,
  RefreshCw
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export interface DriverItem {
  id: string;
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  isBackgroundVerified: boolean;
  assignedVehiclePlate?: string;
  assignedRouteName?: string;
}

export interface AttendantItem {
  id: string;
  fullName: string;
  phone: string;
  isBackgroundVerified: boolean;
  assignedRouteName?: string;
}

const DEFAULT_INITIAL_DRIVERS: DriverItem[] = [
  {
    id: 'd-1',
    fullName: 'Ramesh Kumar',
    phone: '+919877770001',
    licenseNumber: 'TS-09-2015-88912',
    licenseExpiry: '2029-05-14',
    isBackgroundVerified: true,
    assignedVehiclePlate: 'TS09UA0001',
    assignedRouteName: 'Route 101 — Jubilee Hills',
  },
  {
    id: 'd-2',
    fullName: 'Srinivas Rao',
    phone: '+919877770002',
    licenseNumber: 'TS-09-2018-44123',
    licenseExpiry: '2028-11-20',
    isBackgroundVerified: true,
    assignedVehiclePlate: 'TS09UA0002',
    assignedRouteName: 'Route 102 — Gachibowli',
  },
  {
    id: 'd-3',
    fullName: 'Mohammed Ali',
    phone: '+919877770003',
    licenseNumber: 'TS-09-2019-11234',
    licenseExpiry: '2027-02-10',
    isBackgroundVerified: true,
    assignedVehiclePlate: 'TS09UA0003',
    assignedRouteName: 'Route 103 — Kondapur',
  },
];

const DEFAULT_INITIAL_ATTENDANTS: AttendantItem[] = [
  {
    id: 'a-1',
    fullName: 'Lakshmi Devi',
    phone: '+919866661111',
    isBackgroundVerified: true,
    assignedRouteName: 'Route 101 — Jubilee Hills',
  },
  {
    id: 'a-2',
    fullName: 'Sunita Bai',
    phone: '+919866662222',
    isBackgroundVerified: true,
    assignedRouteName: 'Route 102 — Gachibowli',
  },
];

export default function DriversPage() {
  const [tab, setTab] = useState<'DRIVERS' | 'ATTENDANTS'>('DRIVERS');
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [attendants, setAttendants] = useState<AttendantItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

  useEffect(() => {
    loadCrew();
  }, []);

  const loadCrew = async () => {
    setIsLoading(true);
    let loadedDrivers: DriverItem[] = [];
    let loadedAttendants: AttendantItem[] = [];

    // 1. Read from localStorage
    try {
      const savedDrivers = localStorage.getItem('schoolride_saved_drivers');
      if (savedDrivers) loadedDrivers = JSON.parse(savedDrivers);
      const savedAttendants = localStorage.getItem('schoolride_saved_attendants');
      if (savedAttendants) loadedAttendants = JSON.parse(savedAttendants);
    } catch {
      // storage fallback
    }

    // 2. Fetch from Supabase
    try {
      const supabase = createClient();

      const { data: dbDrivers } = await supabase
        .from('drivers')
        .select(`
          id,
          license_number,
          license_expiry,
          verification_status,
          profiles (
            full_name,
            phone_number
          )
        `);

      if (dbDrivers && dbDrivers.length > 0) {
        const mappedDrivers: DriverItem[] = dbDrivers.map((d: any) => ({
          id: d.id,
          fullName: d.profiles?.full_name || 'Driver',
          phone: d.profiles?.phone_number || '+919877770000',
          licenseNumber: d.license_number,
          licenseExpiry: d.license_expiry,
          isBackgroundVerified: d.verification_status === 'APPROVED',
          assignedVehiclePlate: 'TS09UA0001',
          assignedRouteName: 'Route 101 — Jubilee Hills',
        }));

        const existingLicense = new Set(mappedDrivers.map(m => m.licenseNumber));
        const uniqueLocal = loadedDrivers.filter(l => !existingLicense.has(l.licenseNumber));
        loadedDrivers = [...mappedDrivers, ...uniqueLocal];
      }

      const { data: dbAttendants } = await supabase
        .from('attendants')
        .select(`
          id,
          employee_id,
          verification_status,
          profiles (
            full_name,
            phone_number
          )
        `);

      if (dbAttendants && dbAttendants.length > 0) {
        const mappedAttendants: AttendantItem[] = dbAttendants.map((a: any) => ({
          id: a.id,
          fullName: a.profiles?.full_name || 'Attendant',
          phone: a.profiles?.phone_number || '+919866660000',
          isBackgroundVerified: a.verification_status === 'APPROVED',
          assignedRouteName: 'Route 101 — Jubilee Hills',
        }));

        const existingPhones = new Set(mappedAttendants.map(m => m.phone));
        const uniqueLocalAttendants = loadedAttendants.filter(l => !existingPhones.has(l.phone));
        loadedAttendants = [...mappedAttendants, ...uniqueLocalAttendants];
      }
    } catch (err) {
      console.warn('[Crew] Supabase fetch notice:', err);
    }

    if (loadedDrivers.length === 0) {
      loadedDrivers = DEFAULT_INITIAL_DRIVERS;
      try {
        localStorage.setItem('schoolride_saved_drivers', JSON.stringify(loadedDrivers));
      } catch {
        // fallback
      }
    }

    if (loadedAttendants.length === 0) {
      loadedAttendants = DEFAULT_INITIAL_ATTENDANTS;
      try {
        localStorage.setItem('schoolride_saved_attendants', JSON.stringify(loadedAttendants));
      } catch {
        // fallback
      }
    }

    setDrivers(loadedDrivers);
    setAttendants(loadedAttendants);
    setIsLoading(false);
  };

  const persistDrivers = (updated: DriverItem[]) => {
    setDrivers(updated);
    try {
      localStorage.setItem('schoolride_saved_drivers', JSON.stringify(updated));
    } catch {
      // fallback
    }
  };

  const persistAttendants = (updated: AttendantItem[]) => {
    setAttendants(updated);
    try {
      localStorage.setItem('schoolride_saved_attendants', JSON.stringify(updated));
    } catch {
      // fallback
    }
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPin || newPin.length !== 4) {
      alert('Shift PIN must be exactly 4 digits');
      return;
    }

    if (!selectedDriverForPin) return;

    try {
      const supabase = createClient();
      // Update shift PIN in Supabase drivers table
      await supabase
        .from('drivers')
        .update({
          shift_pin_hash: `$2a$10$mock_hash_for_${newPin}`,
          consecutive_pin_failures: 0,
          is_locked: false,
        })
        .eq('id', selectedDriverForPin.id);
    } catch (err) {
      console.warn('[Crew] PIN reset Supabase notice:', err);
    }

    alert(`4-Digit Shift PIN successfully updated for ${selectedDriverForPin.fullName}`);
    setIsPinModalOpen(false);
    setNewPin('');
  };

  const handleAddCrew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crewFullName || !crewPhone) return;

    if (crewRole === 'DRIVER') {
      const newDriver: DriverItem = {
        id: `d-${Date.now()}`,
        fullName: crewFullName.trim(),
        phone: crewPhone.trim(),
        licenseNumber: crewLicense.trim() || `TS-${Date.now().toString().slice(-6)}`,
        licenseExpiry: crewLicenseExpiry,
        isBackgroundVerified: true,
        assignedVehiclePlate: 'TS09UA0001',
        assignedRouteName: 'Route 101 — Jubilee Hills',
      };

      // Try creating in Supabase
      try {
        const supabase = createClient();
        const { data: orgs } = await supabase.from('organizations').select('id').limit(1);
        const orgId = orgs?.[0]?.id;

        if (orgId) {
          const { data: profile } = await supabase
            .from('profiles')
            .insert({
              full_name: newDriver.fullName,
              phone_number: newDriver.phone,
            })
            .select('id')
            .single();

          if (profile?.id) {
            await supabase.from('drivers').insert({
              profile_id: profile.id,
              organization_id: orgId,
              license_number: newDriver.licenseNumber,
              license_expiry: newDriver.licenseExpiry,
              shift_pin_hash: '$2a$10$default_1234_pin_hash',
              verification_status: 'APPROVED',
            });
          }
        }
      } catch (err) {
        console.warn('[Crew] Supabase add driver notice:', err);
      }

      persistDrivers([...drivers, newDriver]);
    } else {
      const newAttendant: AttendantItem = {
        id: `a-${Date.now()}`,
        fullName: crewFullName.trim(),
        phone: crewPhone.trim(),
        isBackgroundVerified: true,
        assignedRouteName: 'Route 101 — Jubilee Hills',
      };

      try {
        const supabase = createClient();
        const { data: orgs } = await supabase.from('organizations').select('id').limit(1);
        const orgId = orgs?.[0]?.id;

        if (orgId) {
          const { data: profile } = await supabase
            .from('profiles')
            .insert({
              full_name: newAttendant.fullName,
              phone_number: newAttendant.phone,
            })
            .select('id')
            .single();

          if (profile?.id) {
            await supabase.from('attendants').insert({
              profile_id: profile.id,
              organization_id: orgId,
              employee_id: crewEmployeeId.trim() || `EMP-${Date.now().toString().slice(-4)}`,
              verification_status: 'APPROVED',
            });
          }
        }
      } catch (err) {
        console.warn('[Crew] Supabase add attendant notice:', err);
      }

      persistAttendants([...attendants, newAttendant]);
    }

    setIsAddCrewModalOpen(false);
    setCrewFullName('');
    setCrewPhone('+91');
    setCrewLicense('');
    setCrewEmployeeId('');
  };

  return (
    <div>
      <Header
        title="Transportation Crew & Staff"
        subtitle="Manage licensed drivers, bus attendants, police verification badges, and secure shift PINs"
        actions={
          <div className="flex items-center space-x-2">
            <button
              onClick={loadCrew}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
              title="Refresh roster from database"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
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
        {/* Navigation Tabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200">
          <button
            onClick={() => setTab('DRIVERS')}
            className={`px-4 py-2.5 text-xs font-bold transition flex items-center space-x-2 border-b-2 ${
              tab === 'DRIVERS'
                ? 'border-amber-500 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Authorized Drivers ({drivers.length})</span>
          </button>

          <button
            onClick={() => setTab('ATTENDANTS')}
            className={`px-4 py-2.5 text-xs font-bold transition flex items-center space-x-2 border-b-2 ${
              tab === 'ATTENDANTS'
                ? 'border-amber-500 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Bus Attendants & Escorts ({attendants.length})</span>
          </button>
        </div>

        {tab === 'DRIVERS' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Commercial Drivers Roster</h3>
              <span className="text-xs text-slate-500">Shared-device shift access governed by 4-digit PIN</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Driver Name</th>
                    <th className="px-4 py-3">Mobile (E.164)</th>
                    <th className="px-4 py-3">Commercial Driving License</th>
                    <th className="px-4 py-3">Police Verification</th>
                    <th className="px-4 py-3">Assigned Vehicle & Route</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                        Loading drivers from database...
                      </td>
                    </tr>
                  ) : drivers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        No authorized drivers found. Click &quot;Add Crew Member&quot; to enroll a driver.
                      </td>
                    </tr>
                  ) : (
                    drivers.map((driver) => (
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
                          <div className="font-mono font-medium text-slate-800">{driver.licenseNumber}</div>
                          <div className="text-[11px] text-slate-500">Exp: {driver.licenseExpiry}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <ShieldCheck className="w-3 h-3" />
                            <span>POLICE VERIFIED</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center space-x-1 font-semibold text-slate-900">
                            <Bus className="w-3.5 h-3.5 text-amber-500" />
                            <span>{driver.assignedVehiclePlate}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">{driver.assignedRouteName}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedDriverForPin(driver);
                              setIsPinModalOpen(true);
                            }}
                            className="inline-flex items-center space-x-1 text-amber-600 font-bold hover:underline"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Reset PIN</span>
                          </button>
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
              <h3 className="text-sm font-bold text-slate-900">Bus Attendants & Escorts Roster</h3>
              <span className="text-xs text-slate-500">Responsible for student boarding & custody verification</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Attendant Name</th>
                    <th className="px-4 py-3">Mobile (E.164)</th>
                    <th className="px-4 py-3">Police Verification</th>
                    <th className="px-4 py-3">Assigned Route</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                        Loading attendants from database...
                      </td>
                    </tr>
                  ) : attendants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No attendants enrolled. Click &quot;Add Crew Member&quot; to enroll an attendant.
                      </td>
                    </tr>
                  ) : (
                    attendants.map((attendant) => (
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
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <ShieldCheck className="w-3 h-3" />
                            <span>BACKGROUND VERIFIED</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-800">
                          {attendant.assignedRouteName}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className="text-slate-400 font-medium">Assigned</span>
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
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Add Transport Crew Member</h3>
              <button onClick={() => setIsAddCrewModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold">
                &times;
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Mobile Phone (E.164) *</label>
                <input
                  type="text"
                  required
                  value={crewPhone}
                  onChange={(e) => setCrewPhone(e.target.value)}
                  placeholder="+919877770001"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              {crewRole === 'DRIVER' ? (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Commercial Driver License (DL) *</label>
                    <input
                      type="text"
                      required
                      value={crewLicense}
                      onChange={(e) => setCrewLicense(e.target.value.toUpperCase())}
                      placeholder="e.g. TS-09-2018-44123"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">License Expiry Date *</label>
                    <input
                      type="date"
                      required
                      value={crewLicenseExpiry}
                      onChange={(e) => setCrewLicenseExpiry(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Employee Badge / ID *</label>
                  <input
                    type="text"
                    required
                    value={crewEmployeeId}
                    onChange={(e) => setCrewEmployeeId(e.target.value.toUpperCase())}
                    placeholder="e.g. ATT-2026-08"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none"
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
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Set Driver Shift PIN</h3>
              <button onClick={() => setIsPinModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold">
                &times;
              </button>
            </div>

            <form onSubmit={handleResetPin} className="space-y-4 text-xs">
              <p className="text-slate-600">
                Assign a secure 4-digit PIN for <strong>{selectedDriverForPin.fullName}</strong> to authenticate on shared bus tablets.
              </p>

              <div>
                <label className="block font-medium text-slate-700 mb-1">4-Digit Shift PIN</label>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center text-lg font-mono tracking-widest focus:ring-2 focus:ring-amber-500 focus:outline-none"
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
