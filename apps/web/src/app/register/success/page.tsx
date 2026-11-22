'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  Building2,
  ArrowRight,
  Mail,
  FileCheck2,
  HelpCircle
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';

function SuccessContent() {
  const searchParams = useSearchParams();
  const regId = searchParams.get('id') || 'REG-PENDING';
  const institutionName = searchParams.get('name') || 'Your Institution';
  const institutionType = searchParams.get('type') || 'SCHOOL';
  const email = searchParams.get('email') || 'your registered email';

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-12 shadow-2xl max-w-2xl w-full text-center space-y-8">
      {/* Icon Badge */}
      <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto shadow-lg shadow-amber-500/10">
        <CheckCircle2 className="w-9 h-9" />
      </div>

      {/* Main Message */}
      <div className="space-y-3">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
          Application Received &bull; Status: PENDING_APPROVAL
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          {institutionName} Registration Submitted
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
          Your institutional transport management tenant has been initialized in compliance escrow.
          An activation notice has been recorded for <span className="font-mono text-white">{email}</span>.
        </p>
      </div>

      {/* Compliance Escrow Info Card */}
      <div className="bg-slate-950 border border-slate-800/90 rounded-2xl p-5 text-left space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-[11px]">
          <span className="text-slate-400">Application Reference ID:</span>
          <span className="font-mono font-bold text-amber-400">{regId}</span>
        </div>

        <div className="space-y-2.5">
          <h4 className="font-bold text-white uppercase text-[10px] tracking-wider text-slate-400">
            Mandatory Verification Steps Underway by {BRAND.name} Team:
          </h4>
          <div className="flex items-start gap-2.5 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>Institution recognition check with regional educational authority/university registrar.</span>
          </div>
          <div className="flex items-start gap-2.5 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>Transport fleet compliance audit (vehicle capacity &amp; route scope).</span>
          </div>
          <div className="flex items-start gap-2.5 text-slate-300">
            <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>Standard review window: <strong className="text-white">Under 24 hours</strong>.</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href={`/institution/pending-approval?name=${encodeURIComponent(institutionName)}`}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition"
        >
          View Verification Status
        </Link>
        <Link
          href="/login"
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
        >
          <span>Go to Institution Login</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="pt-2 text-center text-[11px] text-slate-500">
        <Link href="/" className="hover:text-slate-300 transition">
          Return to {BRAND.name} Homepage
        </Link>
      </div>
    </div>
  );
}

export default function RegistrationSuccessPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 font-sans selection:bg-amber-500 selection:text-slate-950">
      <Suspense fallback={<div className="text-slate-400 text-xs">Loading registration summary...</div>}>
        <SuccessContent />
      </Suspense>
    </div>
  );
}
