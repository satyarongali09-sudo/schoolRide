'use client';

import React from 'react';
import Link from 'next/link';
import {
  Building2,
  GraduationCap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Users,
  Bus,
  Lock,
  FileSpreadsheet
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';
import { SchoolRideLogo } from '@/components/brand/SchoolRideLogo';
import { TopReleaseBar } from '@/components/layout/TopReleaseBar';

export default function RegisterSelectionPage() {
  return (
    <div className="min-h-screen bg-[var(--sr-bg)] text-[var(--sr-text-primary)] flex flex-col font-sans">
      <TopReleaseBar variant="public" />
      {/* Top Bar */}
      <header className="border-b border-[var(--sr-border)] bg-[var(--sr-surface)]/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3 group">
            <SchoolRideLogo variant="horizontal" size="sm" theme="light" />
          </Link>
          <div className="flex items-center space-x-3 text-xs">
            <span className="text-slate-500">Already registered?</span>
            <Link
              href="/institution/login"
              className="text-slate-800 hover:text-slate-950 font-bold px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Selection Body */}
      <main className="flex-1 flex flex-col justify-center items-center px-4 py-16 max-w-4xl mx-auto w-full space-y-10">
        <div className="text-center space-y-3 max-w-xl">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-700 font-mono">
            Institutional Onboarding Portal
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
            Select Your Campus Category
          </h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            SchoolRide configures specialized safety policies, custody handovers, and route matrices based on your institution type.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
          {/* Option 1: School */}
          <Link
            href="/register/school"
            className="bg-white border border-slate-200/90 hover:border-amber-400 rounded-3xl p-8 flex flex-col justify-between transition-all group shadow-card-light hover:shadow-xl"
          >
            <div className="space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-lg group-hover:scale-105 transition-transform">
                <Building2 className="w-8 h-8" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold text-amber-700 uppercase tracking-wider block mb-1">
                  K-12 &bull; Primary &bull; Secondary &bull; CBSE/ICSE
                </span>
                <h2 className="text-2xl font-black text-slate-950 tracking-tight">K-12 School Campus</h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Engineered for elementary and high schools requiring verified guardian custody tracking, one-tap attendant rosters, and geo-fenced arrival rings for parents.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Student-guardian custody &amp; 4-digit handover PINs</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Morning &amp; Afternoon separate stop sequencing</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Attendant escort passenger attendance rosters</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Bulk student &amp; bus Excel sheet onboarding</span>
                </li>
              </ul>
            </div>

            <div className="pt-8">
              <div className="btn-amber-primary w-full py-3 px-4 text-xs font-bold gap-2">
                <span>Register School Campus</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </Link>

          {/* Option 2: College */}
          <Link
            href="/register/college"
            className="bg-white border border-slate-200/90 hover:border-blue-400 rounded-3xl p-8 flex flex-col justify-between transition-all group shadow-card-light hover:shadow-xl"
          >
            <div className="space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-lg group-hover:scale-105 transition-transform">
                <GraduationCap className="w-8 h-8" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold text-blue-700 uppercase tracking-wider block mb-1">
                  University &bull; Engineering &bull; Medical &bull; Polytechnic
                </span>
                <h2 className="text-2xl font-black text-slate-950 tracking-tight">College / University</h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Tailored for university bus fleets, high-capacity commuter buses, multi-campus inter-city links, and department shift tracking.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Multi-campus inter-city lines &amp; express corridors</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>University shift timings &amp; department transit quotas</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Direct scholar OTP boarding &amp; shuttle dispatch</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Contractor vehicle compliance &amp; fuel telematics</span>
                </li>
              </ul>
            </div>

            <div className="pt-8">
              <div className="btn-navy-secondary w-full py-3 px-4 text-xs font-bold gap-2">
                <span>Register College / University</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </Link>
        </div>

        {/* Security & Isolation Callout */}
        <div className="p-4 rounded-2xl bg-slate-100/80 border border-slate-200 text-xs text-slate-600 flex items-center gap-3 max-w-xl">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            <strong>Statutory Compliance Guard:</strong> Newly registered institutions enter verified escrow until accreditation and administrative signatory verification is confirmed.
          </span>
        </div>
      </main>
    </div>
  );
}
