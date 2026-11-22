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
        .eq('profile_id', user.id);

      if (roles && roles.length > 0) {
        const org = (roles[0] as any).organizations;
        if (org && org.status === 'ACTIVE') {
          router.push('/institution/dashboard');
          return;
        }
      }

      setStatusMsg('Status Checked: Application remains under compliance review. Standard review time: 24-48 business hours.');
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
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-12 shadow-2xl max-w-xl w-full text-center space-y-6">
      <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto shadow-lg shadow-amber-500/10">
        <Clock className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
          Escrow Status: PENDING_APPROVAL
        </span>
        <h1 className="text-2xl font-black text-white tracking-tight">
          {institutionName} Verification Pending
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Access to the Transport Operations Control Centre is gated until regulatory validation
          and AIS-140 vehicle telemetry checks are completed.
        </p>
      </div>

      {statusMsg && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 animate-in fade-in flex items-start gap-2 text-left">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Compliance Timeline Check */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-left space-y-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Identity &amp; official administrator email recorded</span>
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <Clock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Department of Transport &amp; Board compliance verification in progress</span>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
          <span>Final tenant cryptographic keys generation</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          onClick={checkLiveStatus}
          disabled={checking}
          className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          {checking ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span>Re-check Approval Status</span>
        </button>

        <button
          onClick={handleSignOut}
          className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <p className="text-[11px] text-slate-500 pt-2">
        Need expedited verification? Contact support at <span className="font-mono text-slate-400">compliance@schoolride.in</span>
      </p>
    </div>
  );
}

export default function PendingApprovalPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 font-sans selection:bg-amber-500 selection:text-slate-950">
      <Suspense fallback={<div className="text-slate-400 text-xs">Loading status...</div>}>
        <PendingApprovalContent />
      </Suspense>
    </div>
  );
}
