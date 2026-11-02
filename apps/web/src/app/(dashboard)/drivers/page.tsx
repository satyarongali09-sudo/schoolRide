'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { 
  UserCheck, 
  Plus, 
  KeyRound, 
  Phone, 
  ShieldCheck, 
  AlertCircle, 
  Calendar, 
  Bus,
  CheckCircle2,
  Users
} from 'lucide-react';

interface DriverItem {
  id: string;
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  isBackgroundVerified: boolean;
  assignedVehiclePlate?: string;
  assignedRouteName?: string;
}

interface AttendantItem {
  id: string;
  fullName: string;
  phone: string;
  isBackgroundVerified: boolean;
  assignedRouteName?: string;
}

const INITIAL_DRIVERS: DriverItem[] = [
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

const INITIAL_ATTENDANTS: AttendantItem[] = [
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
  const [drivers, setDrivers] = useState<DriverItem[]>(INITIAL_DRIVERS);
  const [attendants, setAttendants] = useState<AttendantItem[]>(INITIAL_ATTENDANTS);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [selectedDriverForPin, setSelectedDriverForPin] = useState<DriverItem | null>(null);
  const [newPin, setNewPin] = useState('');

  const handleResetPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPin || newPin.length !== 4) {
      alert('Shift PIN must be exactly 4 digits');
      return;
    }
    alert(`4-Digit Shift PIN successfully updated for ${selectedDriverForPin?.fullName}`);
    setIsPinModalOpen(false);
    setNewPin('');
  };

  return (
    <div>
      <Header
        title="Transportation Crew & Staff"
        subtitle="Manage licensed drivers, bus attendants, police verification badges, and secure shift PINs"
        actions={
          <button
            onClick={() => alert('New Crew Registration Form')}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Crew Member</span>
          </button>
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
                  {drivers.map((driver) => (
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
                  ))}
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
                  {attendants.map((attendant) => (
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Reset PIN Modal */}
      {isPinModalOpen && selectedDriverForPin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Set Driver Shift PIN</h3>
              <button onClick={() => setIsPinModalOpen(false)} className="text-slate-400 hover:text-slate-600">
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
                  placeholder="&bull;&bull;&bull;&bull;"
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
