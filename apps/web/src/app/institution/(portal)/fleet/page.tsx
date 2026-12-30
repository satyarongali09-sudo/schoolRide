'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import {
  Bus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Truck,
  RefreshCw,
  Search,
  Download,
  Edit2,
  Trash2,
  X,
} from 'lucide-react';
import type { VehicleType, DocumentType } from '@schoolride/types';
import { FleetService, type VehicleItem } from '@/services';
import { buildCsvString, triggerCsvDownload } from '@/lib/sheet-engine';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';

export default function FleetPage() {
  const [fleet, setFleet] = useState<VehicleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AUTHORIZED' | 'GROUNDED'>('ALL');
  const [toast, setToast] = useState<ToastState | null>(null);

  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [selectedVehicleForRenewal, setSelectedVehicleForRenewal] = useState<VehicleItem | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<VehicleItem | null>(null);

  // New vehicle form
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('BUS');
  const [capacity, setCapacity] = useState('30');
  const [fcExpiry, setFcExpiry] = useState('2027-11-01');
  const [insuranceExpiry, setInsuranceExpiry] = useState('2027-11-01');

  // Renewal form
  const [renewalDocType, setRenewalDocType] = useState<DocumentType>('FITNESS_CERTIFICATE');
  const [newExpiryDate, setNewExpiryDate] = useState('2027-12-31');

  const loadFleet = useCallback(async () => {
    setIsLoading(true);
    try {
      const loaded = await FleetService.getFleet();
      setFleet(loaded);
    } catch (err) {
      console.warn('[FleetPage] Failed to load fleet:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFleet();
  }, [loadFleet]);

  const filteredFleet = fleet.filter((v) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      v.plateNumber.toLowerCase().includes(q) ||
      v.vehicleType.toLowerCase().includes(q) ||
      v.schoolName.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'AUTHORIZED' && !v.isGrounded) ||
      (statusFilter === 'GROUNDED' && v.isGrounded);
    return matchesSearch && matchesStatus;
  });

  const handleRegisterVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateNumber) return;

    const cleanPlate = plateNumber.trim().toUpperCase().replace(/\s+/g, '-');
    if (fleet.some((v) => v.plateNumber.toUpperCase() === cleanPlate)) {
      setToast({ type: 'error', message: `Vehicle ${cleanPlate} is already registered.` });
      return;
    }

    try {
      const registered = await FleetService.registerVehicle({
        plateNumber: cleanPlate,
        vehicleType,
        capacity: parseInt(capacity, 10) || 30,
        fcExpiry,
        insuranceExpiry,
      });

      const updated = [registered, ...fleet];
      setFleet(updated);
      FleetService.persistFleet(updated);
      setIsRegisterModalOpen(false);
      setPlateNumber('');
      setToast({
        type: 'success',
        message: `Registered vehicle ${registered.plateNumber} (${registered.capacity} seats).`,
      });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Failed to register vehicle.' });
    }
  };

  const handleSaveEditVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicle) return;
    await FleetService.updateVehicle(editingVehicle);
    setFleet((prev) =>
      prev.map((v) => (v.plateNumber === editingVehicle.plateNumber ? editingVehicle : v))
    );
    setToast({
      type: 'success',
      message: `Updated ${editingVehicle.plateNumber} specifications.`,
    });
    setEditingVehicle(null);
  };

  const handleDeleteVehicle = async (plate: string) => {
    await FleetService.deleteVehicle(plate);
    setFleet((prev) => prev.filter((v) => v.plateNumber !== plate));
    setToast({ type: 'info', message: `Removed vehicle ${plate} from fleet.` });
  };

  const handleRenewDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleForRenewal) return;

    const updatedVeh = await FleetService.renewDocument(
      selectedVehicleForRenewal.plateNumber,
      renewalDocType,
      newExpiryDate
    );

    const reloaded = await FleetService.getFleet();
    setFleet(reloaded);
    setIsRenewModalOpen(false);
    setSelectedVehicleForRenewal(null);
    setToast({
      type: updatedVeh?.isGrounded ? 'info' : 'success',
      message: updatedVeh?.isGrounded
        ? `Updated ${renewalDocType.replace('_', ' ')} for ${selectedVehicleForRenewal.plateNumber}. Other documents still require renewal.`
        : `Renewed ${renewalDocType.replace('_', ' ')} for ${selectedVehicleForRenewal.plateNumber}. Dispatch authorized.`,
    });
  };

  const handleExportCsv = () => {
    const csv = buildCsvString(
      'fleet',
      filteredFleet.map((v) => ({
        plate_number: v.plateNumber,
        vehicle_type: v.vehicleType,
        passenger_capacity: String(v.capacity),
        fc_expiry_date:
          v.documents.find((d) => d.documentType === 'FITNESS_CERTIFICATE')?.expiryDate || '',
        insurance_expiry_date:
          v.documents.find((d) => d.documentType === 'INSURANCE')?.expiryDate || '',
        ownership_model: v.ownershipModel || 'CAPTIVE',
      }))
    );
    triggerCsvDownload(`fleet_inventory_${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div>
      <Header
        title="Fleet Inventory & Statutory Compliance"
        subtitle="RTO vehicle registration, AIS-140 compliance, automated grounding, and document lifecycle"
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={loadFleet}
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
              disabled={filteredFleet.length === 0}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setIsRegisterModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Vehicle</span>
            </button>
          </div>
        }
      />

      <div className="p-6 space-y-6">
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {/* Compliance Summary Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Dispatch Authorized</span>
              <span className="text-xl font-black text-slate-900 tabular-nums">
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
              <span className="text-xl font-black text-rose-600 tabular-nums">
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
              <span className="text-xl font-black text-slate-900 tabular-nums">
                {fleet.reduce((acc, v) => acc + v.capacity, 0)} Seats
              </span>
            </div>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by plate number, vehicle type..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="ALL">All Vehicles ({fleet.length})</option>
            <option value="AUTHORIZED">
              Authorized ({fleet.filter((v) => !v.isGrounded).length})
            </option>
            <option value="GROUNDED">
              Grounded ({fleet.filter((v) => v.isGrounded).length})
            </option>
          </select>
        </div>

        {/* Fleet Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Registered Vehicles &amp; Document Status
            </h3>
            <span className="text-xs text-slate-500">
              Automated Grounding Enforces Dispatch Compliance
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Registration Plate</th>
                  <th className="px-4 py-3">Type &amp; Capacity</th>
                  <th className="px-4 py-3">Campus / Ownership</th>
                  <th className="px-4 py-3">Compliance Documents</th>
                  <th className="px-4 py-3">Dispatch Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                      Loading fleet inventory...
                    </td>
                  </tr>
                ) : filteredFleet.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                          <Bus className="w-6 h-6 text-slate-400" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {fleet.length === 0
                            ? 'No Fleet Vehicles Registered'
                            : 'No Vehicles Match Filter'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          Register buses, vans, or contractor vehicles with seating capacity and FC/insurance documents.
                        </p>
                        <div className="flex items-center gap-2 mt-4">
                          <button
                            type="button"
                            onClick={() => setIsRegisterModalOpen(true)}
                            className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition"
                          >
                            Register Vehicle
                          </button>
                          <Link
                            href="/institution/data-center"
                            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                          >
                            Upload Fleet Sheet
                          </Link>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredFleet.map((vehicle) => (
                    <tr key={vehicle.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900">
                        {vehicle.plateNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-slate-800">{vehicle.vehicleType}</span>
                        <span className="text-slate-400 block text-[11px] tabular-nums">
                          {vehicle.capacity} Passenger Seats
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-medium text-slate-800 block">
                          {vehicle.schoolName}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {vehicle.ownershipModel || 'CAPTIVE'}
                        </span>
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
                              <span
                                className={
                                  doc.isExpired ? 'font-bold text-rose-700' : 'text-slate-700'
                                }
                              >
                                {doc.documentType.replace(/_/g, ' ')}:
                              </span>
                              <span className="font-mono text-slate-500">
                                Exp {doc.expiryDate}
                              </span>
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
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingVehicle({ ...vehicle })}
                            title="Edit Vehicle"
                            className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVehicle(vehicle.plateNumber)}
                            title="Delete Vehicle"
                            className="p-1.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedVehicleForRenewal(vehicle);
                              setIsRenewModalOpen(true);
                            }}
                            className="text-amber-600 font-bold hover:underline"
                          >
                            Renew Docs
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
      </div>

      {/* Register Vehicle Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900">
                Register Vehicle &amp; Compliance
              </h3>
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterVehicle} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Registration Plate (RTO) *
                </label>
                <input
                  type="text"
                  required
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. TS-09-UA-5555"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Vehicle Type *</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium"
                  >
                    <option value="BUS">School Bus</option>
                    <option value="MINIBUS">Mini Bus</option>
                    <option value="VAN">Van</option>
                    <option value="AUTO">Auto Rickshaw</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Passenger Capacity *
                  </label>
                  <input
                    type="number"
                    required
                    min={3}
                    max={80}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="block font-bold text-slate-800 mb-2">
                  Statutory Documents (AIS-140)
                </label>
                <div className="space-y-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Fitness Certificate (FC) Expiry Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={fcExpiry}
                      onChange={(e) => setFcExpiry(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Commercial Insurance Expiry Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={insuranceExpiry}
                      onChange={(e) => setInsuranceExpiry(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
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

      {/* Edit Vehicle Modal */}
      {editingVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900">Edit Vehicle</h3>
                <p className="text-xs text-slate-500 font-mono">{editingVehicle.plateNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVehicle(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditVehicle} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Vehicle Type</label>
                <select
                  value={editingVehicle.vehicleType}
                  onChange={(e) =>
                    setEditingVehicle({
                      ...editingVehicle,
                      vehicleType: e.target.value as VehicleType,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-medium"
                >
                  <option value="BUS">School Bus</option>
                  <option value="MINIBUS">Mini Bus</option>
                  <option value="VAN">Van</option>
                  <option value="AUTO">Auto Rickshaw</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Capacity (Seats)</label>
                <input
                  type="number"
                  min={3}
                  max={80}
                  value={editingVehicle.capacity}
                  onChange={(e) =>
                    setEditingVehicle({
                      ...editingVehicle,
                      capacity: parseInt(e.target.value, 10) || 30,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Ownership Model</label>
                <select
                  value={editingVehicle.ownershipModel || 'CAPTIVE'}
                  onChange={(e) =>
                    setEditingVehicle({
                      ...editingVehicle,
                      ownershipModel: e.target.value as any,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-medium"
                >
                  <option value="CAPTIVE">CAPTIVE</option>
                  <option value="LEASED">LEASED</option>
                  <option value="CONTRACTOR">CONTRACTOR</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingVehicle(null)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg shadow-sm"
                >
                  Save Changes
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
                <h3 className="font-bold text-base text-slate-900">
                  Renew Compliance Document
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  Vehicle: {selectedVehicleForRenewal.plateNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRenewModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRenewDocument} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Document Type</label>
                <select
                  value={renewalDocType}
                  onChange={(e) => setRenewalDocType(e.target.value as DocumentType)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium"
                >
                  <option value="FITNESS_CERTIFICATE">Fitness Certificate (FC)</option>
                  <option value="INSURANCE">Commercial Insurance</option>
                  <option value="POLLUTION_PUC">Pollution Under Control (PUC)</option>
                  <option value="PERMIT">School Bus Transport Permit</option>
                  <option value="REGISTRATION_RC">Registration Certificate (RC)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  New Expiry Date (Valid until) *
                </label>
                <input
                  type="date"
                  required
                  value={newExpiryDate}
                  onChange={(e) => setNewExpiryDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] leading-relaxed">
                Upon updating with a future expiry date, the automated grounding rule lifts the dispatch lock as soon as all documents are valid.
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
