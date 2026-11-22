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
import { TransoraLogo } from '@/components/brand/TransoraLogo';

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

    // Normalize phone number to E.164 if needed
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

      // Success -> Redirect to confirmation screen with query parameters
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Header */}
      <header className="border-b border-slate-800 bg-[#070A13]/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3 group">
            <TransoraLogo variant="horizontal" size="sm" />
          </Link>
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-slate-400">Already registered?</span>
            <Link href="/institution/login" className="text-amber-400 hover:text-amber-300 font-semibold px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08]">
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Registration Form */}
      <main className="flex-1 py-12 px-4 max-w-3xl mx-auto w-full space-y-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-mono font-bold">
            <Building2 className="w-3.5 h-3.5" />
            <span>K-12 &amp; School Campus Onboarding</span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Register School Campus</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Submit your school details to initialize your transport management tenant. Your submission will be verified by our team before portal activation.
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-950/40 border border-red-800 text-red-200 text-xs flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Registration Error</p>
              <p className="text-slate-300">{errorMsg}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Section 1: Institution Info */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-400" />
              <span>1. School Campus Information</span>
            </h3>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Official School Name <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  name="institutionName"
                  required
                  placeholder="e.g. Delhi Public School, Secunderabad"
                  value={formData.institutionName}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Official Institutional Email <span className="text-amber-400">*</span>
                  </label>
                  <input
                    type="email"
                    name="officialEmail"
                    required
                    placeholder="transport@dpssecunderabad.in"
                    value={formData.officialEmail}
                    onChange={handleChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                  />
                  <span className="text-[10px] text-slate-400 font-medium mt-1 block">Used for administrator sign in and official notices.</span>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Primary Contact Mobile (+91) <span className="text-amber-400">*</span>
                  </label>
                  <input
                    type="tel"
                    name="contactPhone"
                    required
                    placeholder="+919876543210"
                    value={formData.contactPhone}
                    onChange={handleChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition font-mono"
                  />
                  <span className="text-[10px] text-slate-400 font-medium mt-1 block">Standard 10-digit Indian mobile number.</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Campus Physical Address <span className="text-amber-400">*</span>
                </label>
                <textarea
                  name="address"
                  required
                  rows={2}
                  placeholder="Plot 12, Main Road, Nacharam, Secunderabad"
                  value={formData.address}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">City <span className="text-amber-400">*</span></label>
                  <input
                    type="text"
                    name="city"
                    required
                    placeholder="Hyderabad"
                    value={formData.city}
                    onChange={handleChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">State <span className="text-amber-400">*</span></label>
                  <input
                    type="text"
                    name="state"
                    required
                    placeholder="Telangana"
                    value={formData.state}
                    onChange={handleChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Pincode <span className="text-amber-400">*</span></label>
                  <input
                    type="text"
                    name="pincode"
                    required
                    placeholder="500076"
                    value={formData.pincode}
                    onChange={handleChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Administrative Contact */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <User className="w-4 h-4 text-amber-400" />
              <span>2. Authorized Administrator Credentials</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Full Name of Administrator <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  name="adminName"
                  required
                  placeholder="Dr. Rajeshwari Sharma"
                  value={formData.adminName}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Designation / Role <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  name="adminDesignation"
                  required
                  placeholder="Principal / Transport In-Charge"
                  value={formData.adminDesignation}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-300 font-medium mb-1">
                  Create Master Admin Password <span className="text-amber-400">*</span>
                </label>
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters with at least 1 number"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Fleet & Capacity Estimates */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Bus className="w-4 h-4 text-amber-400" />
              <span>3. Transport Scale Estimates</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Approximate Daily Commuter Students <span className="text-amber-400">*</span>
                </label>
                <input
                  type="number"
                  name="approxStudents"
                  required
                  min={1}
                  placeholder="e.g. 450"
                  value={formData.approxStudents}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Approximate Vehicles / Buses in Fleet <span className="text-amber-400">*</span>
                </label>
                <input
                  type="number"
                  name="approxVehicles"
                  required
                  min={1}
                  placeholder="e.g. 12"
                  value={formData.approxVehicles}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition font-mono"
                />
              </div>
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl shadow-amber-500/20 hover:shadow-amber-500/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Submitting School Registration...</span>
                </>
              ) : (
                <>
                  <span>Submit School Registration for Verification</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
            <p className="text-[11px] text-center text-slate-400 font-medium mt-3">
              By submitting, you confirm that you are an authorized representative of this educational institution.
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
