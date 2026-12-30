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
    <div className="bg-white border border-slate-200/90 rounded-3xl p-8 sm:p-12 shadow-card-light max-w-2xl w-full text-center space-y-8">
      {/* Icon Badge */}
      <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-sm">
        <CheckCircle2 className="w-9 h-9" />
      </div>

      {/* Main Message */}
      <div className="space-y-3">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
          Application Received &bull; Status: PENDING_APPROVAL
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
          {institutionName} Registration Submitted
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
          Your institutional transport management tenant has been initialized in compliance escrow.
          An activation notice has been recorded for <span className="font-mono text-slate-900 font-bold">{email}</span>.
        </p>
      </div>

      {/* Compliance Escrow Info Card */}
      <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-6 text-left space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 text-[11px]">
          <span className="text-slate-500 font-medium">Application Reference ID:</span>
          <span className="font-mono font-bold text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-md">{regId}</span>
        </div>

        <div className="space-y-2.5">
          <h4 className="font-extrabold uppercase text-[10px] tracking-wider text-slate-500">
            Mandatory Verification Steps Underway by SchoolRide Team:
          </h4>
          <div className="flex items-start gap-2.5 text-slate-700">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>Institution recognition check with regional educational authority/university registrar.</span>
          </div>
          <div className="flex items-start gap-2.5 text-slate-700">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>Transport fleet compliance audit (vehicle capacity &amp; route scope).</span>
          </div>
          <div className="flex items-start gap-2.5 text-slate-700">
            <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>Standard review window: <strong className="text-slate-900">Under 24 hours</strong>.</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href={`/institution/pending-approval?name=${encodeURIComponent(institutionName)}`}
          className="btn-outline-light w-full sm:w-auto px-6 py-3 text-xs font-bold"
        >
          View Verification Status
        </Link>
        <Link
          href="/institution/login"
          className="btn-amber-primary w-full sm:w-auto px-6 py-3 text-xs font-bold gap-1.5"
        >
          <span>Go to Institution Login</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="pt-2 text-center text-xs text-slate-500">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-900 font-semibold transition">
          <ArrowRight className="w-3.5 h-3.5 rotate-180" />
          <span>Return to SchoolRide Homepage</span>
        </Link>
      </div>
    </div>
  );
}

export default function RegistrationSuccessPage() {
  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900 flex flex-col justify-center items-center p-4 font-sans selection:bg-amber-200 selection:text-amber-950">
      <Suspense fallback={<div className="p-8 text-center text-slate-500">Loading confirmation details...</div>}>
        <SuccessContent />
      </Suspense>
    </div>
  );
}
