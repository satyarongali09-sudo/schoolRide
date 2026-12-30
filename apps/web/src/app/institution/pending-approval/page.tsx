'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Clock,
  ShieldCheck,
  Building2,
  AlertCircle,
  RefreshCw,
  LogOut,
  Mail,
  PhoneCall,
  CheckCircle2
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

function PendingApprovalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const institutionName = searchParams.get('name') || 'Your Institution';
  const orgId = searchParams.get('orgId');

  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const supabase = createClient();

  const checkLiveStatus = async () => {
    setChecking(true);
    setStatusMsg(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setStatusMsg('No authenticated session found. Please sign in again.');
        setChecking(false);
        return;
      }

      // Check organization status
      const { data: roles } = await supabase
        .from('user_roles')
        .select('organization_id, organizations(status, name)')
        .eq('user_id', user.id);

      if (roles && roles.length > 0) {
        const org = (roles[0] as any).organizations;
        if (org && org.status === 'ACTIVE') {
          router.push('/institution/dashboard');
          return;
        }
      }

      setStatusMsg('Status Checked: Application remains under compliance review. Standard review time: under 24 business hours.');
    } catch (err: any) {
      setStatusMsg('Unable to refresh status. Please try again shortly.');
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    document.cookie = 'schoolride_demo_role=; path=/; max-age=0';
    document.cookie = 'schoolride_org_id=; path=/; max-age=0';
    document.cookie = 'schoolride_school_id=; path=/; max-age=0';
    router.push('/institution/login');
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-8 sm:p-12 shadow-card-light max-w-xl w-full text-center space-y-6">
      <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-sm">
        <Clock className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
          Escrow Status: PENDING_APPROVAL
        </span>
        <h1 className="text-2xl font-black text-slate-950 tracking-tight">
          {institutionName} Verification In Progress
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Access to the Transport Operations Control Centre is gated until regulatory validation
          and AIS-140 vehicle telemetry checks are completed.
        </p>
      </div>

      {statusMsg && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 animate-in fade-in flex items-start gap-2 text-left">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Compliance Timeline Check */}
      <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 text-left space-y-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Identity &amp; official administrator email recorded</span>
        </div>
        <div className="flex items-center gap-2 text-slate-700">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Department of Transport &amp; Board compliance verification in progress</span>
        </div>
        <div className="flex items-center gap-2 text-slate-500">
          <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
          <span>Final tenant cryptographic keys generation</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          onClick={checkLiveStatus}
          disabled={checking}
          className="btn-amber-primary w-full sm:w-auto px-5 py-2.5 text-xs font-bold gap-2 cursor-pointer disabled:opacity-50"
        >
          {checking ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span>Re-check Approval Status</span>
        </button>

        <button
          onClick={handleSignOut}
          className="btn-outline-light w-full sm:w-auto px-5 py-2.5 text-xs font-bold gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <p className="text-[11px] text-slate-500 pt-2">
        Need expedited verification? Contact support at <span className="font-mono text-slate-800 font-bold">compliance@schoolride.in</span>
      </p>
    </div>
  );
}

export default function PendingApprovalPage() {
  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900 flex flex-col justify-center items-center p-4 font-sans selection:bg-amber-200 selection:text-amber-950">
      <Suspense fallback={<div className="text-slate-500 text-xs">Loading status...</div>}>
        <PendingApprovalContent />
      </Suspense>
    </div>
  );
}
