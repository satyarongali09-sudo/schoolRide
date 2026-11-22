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
import { TransoraLogo } from '@/components/brand/TransoraLogo';

export default function RegisterSelectionPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-[#070A13]/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3 group">
            <TransoraLogo variant="horizontal" size="sm" />
          </Link>
          <div className="flex items-center space-x-3 text-xs">
            <span className="text-slate-400">Already registered?</span>
            <Link
              href="/institution/login"
              className="text-amber-400 hover:text-amber-300 font-semibold px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Selection Body */}
      <main className="flex-1 flex flex-col justify-center items-center px-4 py-16 max-w-4xl mx-auto w-full space-y-10">
        <div className="text-center space-y-3 max-w-xl">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-400 font-mono">
            Institutional Onboarding Portal
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Select Your Campus Category
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed">
            {BRAND.name} configures specialized safety policies, custody handovers, and route matrices based on your institution type.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
          {/* Option 1: School */}
          <Link
            href="/register/school"
            className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/60 rounded-2xl p-8 flex flex-col justify-between transition-all group hover:shadow-2xl hover:shadow-amber-500/10"
          >
            <div className="space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
                <Building2 className="w-8 h-8" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider block mb-1">
                  K-12 &bull; Primary &bull; Secondary &bull; CBSE/ICSE
                </span>
                <h2 className="text-2xl font-bold text-white tracking-tight">School Campus</h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Engineered for elementary and high schools requiring verified guardian custody tracking, one-tap attendant rosters, and geo-fenced arrival rings for parents.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-300 border-t border-slate-800/80 pt-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Student-guardian custody &amp; 4-digit handover PINs</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Morning &amp; Afternoon separate stop sequencing</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Attendant escort passenger attendance rosters</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Bulk student &amp; bus Excel sheet onboarding</span>
                </li>
              </ul>
            </div>

            <div className="pt-8">
              <div className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition shadow-md">
                <span>Register School Campus</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </Link>

          {/* Option 2: College / University */}
          <Link
            href="/register/college"
            className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/60 rounded-2xl p-8 flex flex-col justify-between transition-all group hover:shadow-2xl hover:shadow-amber-500/10"
          >
            <div className="space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
                <GraduationCap className="w-8 h-8" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider block mb-1">
                  Higher Education &bull; University &bull; Polytechnic
                </span>
                <h2 className="text-2xl font-bold text-white tracking-tight">College / University</h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Engineered for large-scale commuter fleets, inter-campus shuttles, semester cohort route optimization, and digital commuter verification.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-300 border-t border-slate-800/80 pt-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Large-scale metro route &amp; stop planning</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Hostel &amp; lab shuttle scheduling matrix</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Fleet contractor multi-bus management</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Semester student roster spreadsheet ingestion</span>
                </li>
              </ul>
            </div>

            <div className="pt-8">
              <div className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition border border-slate-700 shadow-md">
                <span>Register College / University</span>
                <ArrowRight className="w-4 h-4 text-amber-400" />
              </div>
            </div>
          </Link>
        </div>

        {/* Security & Verification Guarantee */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-center gap-3 text-xs text-slate-400 max-w-lg w-full text-center">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>
            Every application undergoes administrative verification by our compliance team before tenant activation.
          </span>
        </div>
      </main>
    </div>
  );
}
