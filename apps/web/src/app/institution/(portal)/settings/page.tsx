'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/layout/Header';
import {
  Building2,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Save,
  Phone,
  Radio,
  Lock,
  CheckCircle2
} from 'lucide-react';

export default function SettingsPage() {
  const [orgName, setOrgName] = useState('Delhi Public School — Madhapur');
  const [orgType, setOrgType] = useState('SCHOOL');
  const [contactPhone, setContactPhone] = useState('+919876543210');
  const [geofenceRadius, setGeofenceRadius] = useState(250);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedName = localStorage.getItem('schoolride_org_name');
      const savedType = localStorage.getItem('schoolride_org_type');
      if (savedName) setOrgName(savedName);
      if (savedType) setOrgType(savedType);
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      localStorage.setItem('schoolride_org_name', orgName);
      localStorage.setItem('schoolride_org_type', orgType);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-50 font-sans">
      <Header
        title="Institution &amp; Campus Settings"
        subtitle="Manage campus geofencing, regulatory compliance contacts, and transport gateway configuration"
      />

      <div className="p-6 max-w-4xl mx-auto w-full space-y-6">
        {saved && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3 flex items-center space-x-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Campus configurations updated successfully.</span>
          </div>
        )}

        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 shadow-sm">
          {/* Section 1 */}
          <div className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono pb-2 border-b border-slate-100 flex items-center justify-between">
              <span>1. Institutional Identity</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                {orgType}
              </span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Campus / Institution Name</label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Institution Category</label>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="SCHOOL">K-12 School</option>
                  <option value="COLLEGE">College / University</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Transport Control Phone Number</label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Section 2: Geofencing & Telemetry */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono pb-2 border-b border-slate-100">
              2. Campus Geofencing &amp; AIS-140 Parameters
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Arrival Geofence Radius (Meters)
                </label>
                <input
                  type="number"
                  min={50}
                  max={1000}
                  value={geofenceRadius}
                  onChange={(e) => setGeofenceRadius(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">Recommended: 200m - 300m for urban campuses</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Speed Enforcement Threshold
                </label>
                <input
                  type="text"
                  disabled
                  value="110 km/h (Statutory Limit)"
                  className="w-full bg-slate-100 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-500 font-mono cursor-not-allowed"
                />
                <p className="text-[11px] text-slate-400 mt-1">Mandated by CMVR Rule 125H</p>
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center space-x-2 transition shadow-sm"
            >
              <Save className="w-4 h-4 text-amber-400" />
              <span>Save Configurations</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
