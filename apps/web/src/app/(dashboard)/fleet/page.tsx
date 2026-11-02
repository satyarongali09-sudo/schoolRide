'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { 
  Bus, 
  Plus, 
  ShieldAlert, 
  ShieldCheck, 
  FileText, 
  Calendar, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  Truck,
  Building2,
  RefreshCw
} from 'lucide-react';
import type { VehicleType, DocumentType } from '@schoolride/types';

interface VehicleDocument {
  id: string;
  documentType: DocumentType;
  documentNumber: string;
  expiryDate: string; // YYYY-MM-DD
  isExpired: boolean;
}

interface VehicleItem {
  id: string;
  plateNumber: string;
  vehicleType: VehicleType;
  capacity: number;
  schoolName: string;
  isGrounded: boolean;
  groundingReason?: string;
  documents: VehicleDocument[];
}

const INITIAL_FLEET: VehicleItem[] = [
  {
    id: 'v-1',
    plateNumber: 'TS09UA0001',
    vehicleType: 'BUS',
    capacity: 32,
    schoolName: 'DPS — Madhapur Main',
    isGrounded: false,
    documents: [
      { id: 'd-1', documentType: 'FITNESS_CERTIFICATE', documentNumber: 'FC-TS-9871', expiryDate: '2027-06-30', isExpired: false },
      { id: 'd-2', documentType: 'INSURANCE', documentNumber: 'INS-BAJAJ-4432', expiryDate: '2027-04-15', isExpired: false },
      { id: 'd-3', documentType: 'POLLUTION_PUC', documentNumber: 'PUC-2026-99', expiryDate: '2027-01-10', isExpired: false },
    ],
  },
  {
    id: 'v-2',
    plateNumber: 'TS09UA0002',
    vehicleType: 'BUS',
    capacity: 28,
    schoolName: 'DPS — Madhapur Main',
    isGrounded: false,
    documents: [
      { id: 'd-4', documentType: 'FITNESS_CERTIFICATE', documentNumber: 'FC-TS-9872', expiryDate: '2027-08-12', isExpired: false },
      { id: 'd-5', documentType: 'INSURANCE', documentNumber: 'INS-ICICI-1122', expiryDate: '2027-05-20', isExpired: false },
    ],
  },
  {
    id: 'v-3',
    plateNumber: 'TS09UA1004',
    vehicleType: 'BUS',
    capacity: 30,
    schoolName: 'DPS — Madhapur Main',
    isGrounded: true,
    groundingReason: 'Fitness Certificate (FC) Expired on 30-Oct-2026',
    documents: [
      { id: 'd-6', documentType: 'FITNESS_CERTIFICATE', documentNumber: 'FC-TS-8841', expiryDate: '2026-10-30', isExpired: true },
      { id: 'd-7', documentType: 'INSURANCE', documentNumber: 'INS-TATA-3321', expiryDate: '2027-03-01', isExpired: false },
    ],
  },
  {
    id: 'v-4',
    plateNumber: 'TS09UB4501',
    vehicleType: 'VAN',
    capacity: 14,
    schoolName: 'DPS — Madhapur Main',
    isGrounded: false,
    documents: [
      { id: 'd-8', documentType: 'FITNESS_CERTIFICATE', documentNumber: 'FC-TS-9901', expiryDate: '2027-09-01', isExpired: false },
      { id: 'd-9', documentType: 'INSURANCE', documentNumber: 'INS-HDFC-9911', expiryDate: '2027-09-01', isExpired: false },
    ],
  },
];

export default function FleetPage() {
  const [fleet, setFleet] = useState<VehicleItem[]>(INITIAL_FLEET);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [selectedVehicleForRenewal, setSelectedVehicleForRenewal] = useState<VehicleItem | null>(null);

  // New vehicle form
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('BUS');
  const [capacity, setCapacity] = useState('30');
  const [fcExpiry, setFcExpiry] = useState('2027-11-01');
  const [insuranceExpiry, setInsuranceExpiry] = useState('2027-11-01');

  // Renewal form
  const [renewalDocType, setRenewalDocType] = useState<DocumentType>('FITNESS_CERTIFICATE');
  const [newExpiryDate, setNewExpiryDate] = useState('2027-12-31');

  const handleRegisterVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateNumber) return;

    const cleanPlate = plateNumber.trim().toUpperCase().replace(/\s+/g, '');
    if (fleet.some(v => v.plateNumber === cleanPlate)) {
      alert(`Vehicle with plate ${cleanPlate} already registered!`);
      return;
    }

    const newVehicle: VehicleItem = {
      id: `v-${Date.now()}`,
      plateNumber: cleanPlate,
      vehicleType,
      capacity: parseInt(capacity, 10) || 30,
      schoolName: 'DPS — Madhapur Main',
      isGrounded: false,
      documents: [
        {
          id: `d-${Date.now()}-1`,
          documentType: 'FITNESS_CERTIFICATE',
          documentNumber: `FC-${cleanPlate}`,
          expiryDate: fcExpiry,
          isExpired: new Date(fcExpiry) < new Date(),
        },
        {
          id: `d-${Date.now()}-2`,
          documentType: 'INSURANCE',
          documentNumber: `INS-${cleanPlate}`,
          expiryDate: insuranceExpiry,
          isExpired: new Date(insuranceExpiry) < new Date(),
        },
      ],
    };

    setFleet([...fleet, newVehicle]);
    setIsRegisterModalOpen(false);
    setPlateNumber('');
  };

  const handleRenewDocument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleForRenewal) return;

    const updatedFleet = fleet.map((v) => {
      if (v.id === selectedVehicleForRenewal.id) {
        const updatedDocs = v.documents.map((doc) => {
          if (doc.documentType === renewalDocType) {
            return {
              ...doc,
              expiryDate: newExpiryDate,
              isExpired: new Date(newExpiryDate) < new Date(),
            };
          }
          return doc;
        });

        // Recompute grounding status
        const hasExpiredDoc = updatedDocs.some((d) => d.isExpired);
        return {
          ...v,
          isGrounded: hasExpiredDoc,
          groundingReason: hasExpiredDoc ? 'Document Expired' : undefined,
          documents: updatedDocs,
        };
      }
      return v;
    });

    setFleet(updatedFleet);
    setIsRenewModalOpen(false);
  };

  return (
    <div>
      <Header
        title="Fleet Inventory & Statutory Compliance"
        subtitle="RTO vehicle registration, AIS-140 compliance, automated grounding, and document lifecycle"
        actions={
          <button
            onClick={() => setIsRegisterModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register Vehicle</span>
          </button>
        }
      />

      <div className="p-6 space-y-6">
        {/* Compliance Summary Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Dispatch Authorized</span>
              <span className="text-xl font-black text-slate-900">
                {fleet.filter((v) => !v.isGrounded).length} Vehicles
              </span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Grounded for Compliance</span>
              <span className="text-xl font-black text-rose-600">
                {fleet.filter((v) => v.isGrounded).length} Vehicles
              </span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Total Passenger Capacity</span>
              <span className="text-xl font-black text-slate-900">
                {fleet.reduce((acc, v) => acc + v.capacity, 0)} Seats
              </span>
            </div>
          </div>
        </div>

        {/* Fleet Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Registered Vehicles & Document Status</h3>
            <span className="text-xs text-slate-500">Automated Database Triggers Enforce Dispatch Grounding</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Registration Plate</th>
                  <th className="px-4 py-3">Type & Capacity</th>
                  <th className="px-4 py-3">Campus Assignment</th>
                  <th className="px-4 py-3">Compliance Documents</th>
                  <th className="px-4 py-3">Dispatch Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {fleet.map((vehicle) => (
                  <tr key={vehicle.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3.5 font-mono font-bold text-slate-900">
                      {vehicle.plateNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold text-slate-800">{vehicle.vehicleType}</span>
                      <span className="text-slate-400 block text-[11px]">{vehicle.capacity} Passenger Seats</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-slate-800">{vehicle.schoolName}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        {vehicle.documents.map((doc) => (
                          <div key={doc.id} className="flex items-center space-x-1.5 text-[11px]">
                            {doc.isExpired ? (
                              <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            )}
                            <span className={doc.isExpired ? 'font-bold text-rose-700' : 'text-slate-700'}>
                              {doc.documentType.replace('_', ' ')}:
                            </span>
                            <span className="font-mono text-slate-500">Exp {doc.expiryDate}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {vehicle.isGrounded ? (
                        <div>
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                            <ShieldAlert className="w-3 h-3" />
                            <span>GROUNDED</span>
                          </span>
                          <span className="text-[10px] text-rose-600 block mt-0.5 max-w-xs">
                            {vehicle.groundingReason}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <ShieldCheck className="w-3 h-3" />
                          <span>AUTHORIZED</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => {
                          setSelectedVehicleForRenewal(vehicle);
                          setIsRenewModalOpen(true);
                        }}
                        className="text-amber-600 font-bold hover:underline"
                      >
                        Renew Docs
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Register Vehicle Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">Register Vehicle & Upload Compliance</h3>
              <button onClick={() => setIsRegisterModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>

            <form onSubmit={handleRegisterVehicle} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Registration Plate (RTO) *</label>
                <input
                  type="text"
                  required
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. TS09UA5555"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Vehicle Type *</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  >
                    <option value="BUS">School Bus</option>
                    <option value="MINIBUS">Mini Bus</option>
                    <option value="VAN">Van</option>
                    <option value="AUTO_RICKSHAW">Auto Rickshaw</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Passenger Capacity *</label>
                  <input
                    type="number"
                    required
                    min={4}
                    max={80}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="block font-bold text-slate-800 mb-2">Statutory Documents (AIS-140)</label>
                <div className="space-y-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Fitness Certificate (FC) Expiry Date *</label>
                    <input
                      type="date"
                      required
                      value={fcExpiry}
                      onChange={(e) => setFcExpiry(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Commercial Insurance Expiry Date *</label>
                    <input
                      type="date"
                      required
                      value={insuranceExpiry}
                      onChange={(e) => setInsuranceExpiry(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
                >
                  Register Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Renew Document Modal */}
      {isRenewModalOpen && selectedVehicleForRenewal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900">Renew Compliance Document</h3>
                <p className="text-xs text-slate-500">Vehicle: {selectedVehicleForRenewal.plateNumber}</p>
              </div>
              <button onClick={() => setIsRenewModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>

            <form onSubmit={handleRenewDocument} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Document Type</label>
                <select
                  value={renewalDocType}
                  onChange={(e) => setRenewalDocType(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="FITNESS_CERTIFICATE">Fitness Certificate (FC)</option>
                  <option value="INSURANCE">Commercial Insurance</option>
                  <option value="POLLUTION_PUC">Pollution Under Control (PUC)</option>
                  <option value="PERMIT">School Bus Transport Permit</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">New Expiry Date (Valid until) *</label>
                <input
                  type="date"
                  required
                  value={newExpiryDate}
                  onChange={(e) => setNewExpiryDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px]">
                Upon updating with a future expiry date, the automated database grounding rule will lift the dispatch lock immediately.
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRenewModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg transition shadow-sm"
                >
                  Confirm Renewal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
