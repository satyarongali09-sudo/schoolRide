'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Mail,
  Phone,
  User,
  MapPin,
  Lock,
  Bus,
  Users
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';
import { SchoolRideLogo } from '@/components/brand/SchoolRideLogo';
import { TopReleaseBar } from '@/components/layout/TopReleaseBar';

export default function SchoolRegistrationPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    institutionType: 'SCHOOL',
    institutionName: '',
    officialEmail: '',
    contactPhone: '+91',
    adminName: '',
    adminDesignation: 'Principal',
    address: '',
    city: '',
    state: 'Telangana',
    pincode: '',
    approxStudents: '',
    approxVehicles: '',
    password: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    let phone = formData.contactPhone.trim().replace(/[\s-]/g, '');
    if (!phone.startsWith('+')) {
      if (phone.length === 10) phone = '+91' + phone;
      else if (phone.startsWith('91')) phone = '+' + phone;
    }

    const payload = {
      institutionType: 'SCHOOL',
      institutionName: formData.institutionName.trim(),
      officialEmail: formData.officialEmail.trim().toLowerCase(),
      contactPhone: phone,
      adminName: formData.adminName.trim(),
      adminDesignation: formData.adminDesignation.trim() || 'Principal',
      address: formData.address.trim(),
      city: formData.city.trim(),
      state: formData.state.trim(),
      pincode: formData.pincode.trim(),
      approxStudents: parseInt(formData.approxStudents, 10) || 0,
      approxVehicles: parseInt(formData.approxVehicles, 10) || 0,
      password: formData.password,
    };

    try {
      const res = await fetch('/api/v1/institution/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        if (json.issues && Array.isArray(json.issues)) {
          const firstErr = json.issues[0];
          throw new Error(`${firstErr.field}: ${firstErr.message}`);
        }
        throw new Error(json.error || 'Failed to submit registration');
      }

      const params = new URLSearchParams({
        id: json.registrationId || 'PENDING',
        name: payload.institutionName,
        type: 'SCHOOL',
        email: payload.officialEmail,
      });

      router.push(`/register/success?${params.toString()}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred during submission.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--sr-bg)] text-[var(--sr-text-primary)] flex flex-col font-sans selection:bg-amber-200 selection:text-amber-950">
      <TopReleaseBar variant="public" />
      {/* Header */}
      <header className="border-b border-[var(--sr-border)] bg-[var(--sr-surface)]/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3 group">
            <SchoolRideLogo variant="horizontal" size="sm" />
          </Link>
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-slate-500">Already registered?</span>
            <Link href="/institution/login" className="text-slate-800 hover:text-slate-950 font-bold px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 transition">
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Registration Form */}
      <main className="flex-1 py-12 px-4 max-w-3xl mx-auto w-full space-y-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-mono font-bold">
            <Building2 className="w-3.5 h-3.5" />
            <span>K-12 &amp; School Campus Onboarding</span>
          </div>
          <h1 className="text-3xl font-black text-slate-950 tracking-tight">Register School Campus</h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Submit your school details to initialize your transport management tenant. Your submission will be verified by our team before portal activation.
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Registration Error</p>
              <p className="text-slate-700">{errorMsg}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Section 1: Institution Info */}
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 space-y-4 shadow-card-light">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-500" />
              <span>1. School Campus Information</span>
            </h3>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Official School Name <span className="text-amber-500">*</span>
                </label>
                <input
                  type="text"
                  name="institutionName"
                  required
                  placeholder="e.g. Delhi Public School, Secunderabad"
                  value={formData.institutionName}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Official Institutional Email <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="officialEmail"
                    required
                    placeholder="transport@dpssecunderabad.in"
                    value={formData.officialEmail}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                  />
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">Used for administrator sign in and official notices.</span>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Primary Contact Mobile (+91) <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type="tel"
                    name="contactPhone"
                    required
                    placeholder="+919876543210"
                    value={formData.contactPhone}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition font-mono"
                  />
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">Standard 10-digit Indian mobile number.</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Campus Physical Address <span className="text-amber-500">*</span>
                </label>
                <textarea
                  name="address"
                  required
                  rows={2}
                  placeholder="Plot 12, Main Road, Nacharam, Secunderabad"
                  value={formData.address}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">City <span className="text-amber-500">*</span></label>
                  <input
                    type="text"
                    name="city"
                    required
                    placeholder="Hyderabad"
                    value={formData.city}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">State <span className="text-amber-500">*</span></label>
                  <input
                    type="text"
                    name="state"
                    required
                    placeholder="Telangana"
                    value={formData.state}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Pincode <span className="text-amber-500">*</span></label>
                  <input
                    type="text"
                    name="pincode"
                    required
                    placeholder="500076"
                    value={formData.pincode}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Administrative Contact */}
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 space-y-4 shadow-card-light">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <User className="w-4 h-4 text-amber-500" />
              <span>2. Authorized Administrator Credentials</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Full Name of Administrator <span className="text-amber-500">*</span>
                </label>
                <input
                  type="text"
                  name="adminName"
                  required
                  placeholder="Dr. Rajeshwari Sharma"
                  value={formData.adminName}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Designation / Role <span className="text-amber-500">*</span>
                </label>
                <input
                  type="text"
                  name="adminDesignation"
                  required
                  placeholder="Principal / Transport In-Charge"
                  value={formData.adminDesignation}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-bold mb-1">
                  Create Master Admin Password <span className="text-amber-500">*</span>
                </label>
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters with at least 1 number"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Fleet & Capacity Estimates */}
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 space-y-4 shadow-card-light">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Bus className="w-4 h-4 text-amber-500" />
              <span>3. Transport Scale Estimates</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Approximate Daily Commuter Students <span className="text-amber-500">*</span>
                </label>
                <input
                  type="number"
                  name="approxStudents"
                  required
                  min={1}
                  placeholder="e.g. 450"
                  value={formData.approxStudents}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Approximate Vehicles / Buses in Fleet <span className="text-amber-500">*</span>
                </label>
                <input
                  type="number"
                  name="approxVehicles"
                  required
                  min={1}
                  placeholder="e.g. 12"
                  value={formData.approxVehicles}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 transition font-mono"
                />
              </div>
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="btn-amber-primary w-full py-4 text-sm font-bold shadow-lg cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                  <span>Submitting School Registration...</span>
                </>
              ) : (
                <>
                  <span>Submit School Registration for Verification</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </button>
            <p className="text-[11px] text-center text-slate-500 font-medium mt-3">
              By submitting, you confirm that you are an authorized representative of this educational institution.
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
