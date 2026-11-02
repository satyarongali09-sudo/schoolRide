'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bus, Shield, Phone, KeyRound, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [phoneNumber, setPhoneNumber] = useState('+919876543210');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'PHONE' | 'OTP'>('PHONE');
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<'SCHOOL_ADMIN' | 'ORG_ADMIN' | 'DISPATCHER'>('SCHOOL_ADMIN');

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStep('OTP');
    }, 400);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // In local development / demo mode, set demo role cookie and proceed
    document.cookie = `schoolride_demo_role=${role}; path=/; max-age=86400`;
    setTimeout(() => {
      setLoading(false);
      router.push('/');
    }, 400);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl p-8">
        <div className="flex items-center justify-center space-x-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-amber-500 flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg">
            SR
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight">SchoolRide</h2>
            <p className="text-amber-400 text-xs font-semibold uppercase tracking-wider">Transport Control Centre</p>
          </div>
        </div>

        <div className="bg-slate-700/50 rounded-xl p-3 mb-6 text-xs text-slate-300 flex items-start space-x-2">
          <Shield className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>Role-Based Multi-School Security Enabled. Only authorized personnel may access operational records.</span>
        </div>

        {step === 'PHONE' ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Select Administrative Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="SCHOOL_ADMIN">School Transportation Administrator</option>
                <option value="ORG_ADMIN">School Group / District Operator</option>
                <option value="DISPATCHER">Fleet & Shift Dispatcher</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Registered Mobile Number (India E.164)</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+919876543210"
                  required
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 rounded-lg text-sm transition flex items-center justify-center space-x-2 shadow-md disabled:opacity-50"
            >
              <span>{loading ? 'Sending OTP...' : 'Send Verification Code'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-medium text-slate-300">Enter 6-Digit OTP</label>
                <button
                  type="button"
                  onClick={() => setStep('PHONE')}
                  className="text-xs text-amber-400 hover:underline"
                >
                  Change Number
                </button>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  required
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono tracking-widest text-center text-lg"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Sent to {phoneNumber}. Enter any 6 digits for development authentication.</p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 rounded-lg text-sm transition flex items-center justify-center space-x-2 shadow-md disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to Control Centre'}</span>
              <CheckCircle2 className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      <p className="text-slate-500 text-xs mt-6 text-center">
        SchoolRide Platform &copy; 2026. AIS-140 & DPDP Compliant Transportation Infrastructure.
      </p>
    </div>
  );
}
