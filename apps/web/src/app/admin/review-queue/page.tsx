'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Building2,
  GraduationCap,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Search,
  Filter,
  Eye,
  Mail,
  Phone,
  MapPin,
  Bus,
  Users,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  X
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';

interface Registration {
  id: string;
  organization_id: string;
  institution_type: 'SCHOOL' | 'COLLEGE' | 'OPERATOR';
  institution_name: string;
  official_email: string;
  contact_phone: string;
  admin_name: string;
  admin_designation: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  approx_students: number;
  approx_vehicles: number;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED';
  created_at: string;
  reviewed_at?: string;
  rejection_reason?: string;
}

export default function AdminReviewQueuePage() {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<'OK' | 'UNAUTHORIZED' | 'FORBIDDEN'>('OK');
  const [confirmModal, setConfirmModal] = useState<{
    registration: Registration;
    action: 'APPROVE' | 'REJECT';
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchRegistrations = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin/registrations');
      if (res.status === 401) {
        setAuthStatus('UNAUTHORIZED');
        setRegistrations([]);
        return;
      }
      if (res.status === 403) {
        setAuthStatus('FORBIDDEN');
        setRegistrations([]);
        return;
      }
      const data = await res.json();
      if (data.success) {
        setAuthStatus('OK');
        setRegistrations(data.registrations || []);
      } else {
        setToastMsg({ type: 'error', text: data.error || 'Failed to fetch registrations' });
      }
    } catch {
      setToastMsg({ type: 'error', text: 'Network error fetching review queue' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegistrations();
  }, []);

  const handleAction = async (registrationId: string, action: 'APPROVE' | 'REJECT', reason?: string) => {
    if (actionLoading) return;
    setActionLoading(registrationId);
    setToastMsg(null);
    try {
      const res = await fetch('/api/v1/admin/registrations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationId,
          action,
          ...(action === 'REJECT' && reason?.trim() ? { rejectionReason: reason.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setToastMsg({ type: 'success', text: data.message });
        setConfirmModal(null);
        setRejectionReason('');
        fetchRegistrations();
      } else {
        setToastMsg({ type: 'error', text: data.error || 'Failed to process action' });
      }
    } catch {
      setToastMsg({ type: 'error', text: 'Error submitting action' });
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = registrations.filter((r) => {
    const matchesFilter = filterStatus === 'ALL' || r.status === filterStatus;
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      r.institution_name.toLowerCase().includes(term) ||
      r.official_email.toLowerCase().includes(term) ||
      r.city.toLowerCase().includes(term) ||
      r.admin_name.toLowerCase().includes(term);
    return matchesFilter && matchesSearch;
  });

  const pendingCount = registrations.filter((r) => r.status === 'PENDING_APPROVAL').length;
  const activeCount = registrations.filter((r) => r.status === 'ACTIVE').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-white text-sm">{BRAND.name} Team</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold">
                Verification Queue
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={fetchRegistrations}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 flex items-center gap-1.5 border border-slate-800 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              href="/login"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition"
            >
              <span>Portal Login</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        {/* Toast Alert */}
        {toastMsg && (
          <div
            className={`p-4 rounded-xl text-xs flex items-center justify-between border ${
              toastMsg.type === 'success'
                ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                : 'bg-red-950/40 border-red-800 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {toastMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400" />
              )}
              <span>{toastMsg.text}</span>
            </div>
            <button onClick={() => setToastMsg(null)} aria-label="Dismiss alert" className="text-slate-400 hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Title & Stats */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">Institutional Registration Verification</h1>
            <p className="text-xs text-slate-400">
              Verify submitted school and college transport requests, review campus legitimacy, and activate institutional portals.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 uppercase font-mono">Pending</span>
              <p className="text-lg font-black text-amber-400 font-mono">{pendingCount}</p>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 uppercase font-mono">Active</span>
              <p className="text-lg font-black text-emerald-400 font-mono">{activeCount}</p>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 uppercase font-mono">Total</span>
              <p className="text-lg font-black text-white font-mono">{registrations.length}</p>
            </div>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, email, city..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            {['ALL', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  filterStatus === st
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white bg-slate-950/60'
                }`}
              >
                {st === 'ALL' ? 'All Records' : st.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Registrations List */}
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading institutional applications">
            {[1, 2].map((idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 animate-pulse">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-800" />
                    <div className="space-y-2">
                      <div className="h-4 w-52 rounded bg-slate-800" />
                      <div className="h-3 w-36 rounded bg-slate-800/80" />
                    </div>
                  </div>
                  <div className="h-6 w-28 rounded-full bg-slate-800" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="h-10 rounded bg-slate-800/70" />
                  <div className="h-10 rounded bg-slate-800/70" />
                  <div className="h-10 rounded bg-slate-800/70" />
                  <div className="h-10 rounded bg-slate-800/70" />
                </div>
              </div>
            ))}
          </div>
        ) : authStatus !== 'OK' ? (
          <div className="p-12 text-center rounded-2xl bg-slate-900/60 border border-amber-500/30 space-y-3">
            <ShieldCheck className="w-10 h-10 mx-auto text-amber-400" />
            <h2 className="text-lg font-bold text-white">
              {authStatus === 'UNAUTHORIZED'
                ? 'Super Admin Sign-In Required'
                : 'Access Restricted'}
            </h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {authStatus === 'UNAUTHORIZED'
                ? 'You must sign in with an authorized SchoolRide SUPER_ADMIN account to review institutional registrations.'
                : 'Your signed-in account does not hold the SUPER_ADMIN role required to view or modify institutional approvals.'}
            </p>
            <div className="pt-2">
              <Link
                href="/institution/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
              >
                <span>Go to Portal Sign-In</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800 text-slate-400 space-y-2">
            <ShieldCheck className="w-8 h-8 mx-auto text-slate-600" />
            <p className="text-sm font-semibold text-slate-300">No registrations found matching this filter</p>
            <p className="text-xs text-slate-500">
              When schools or colleges register on the website, their requests appear here for your verification.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div className="flex items-center space-x-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        item.institution_type === 'COLLEGE'
                          ? 'bg-blue-500/10 text-blue-400'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}
                    >
                      {item.institution_type === 'COLLEGE' ? (
                        <GraduationCap className="w-5 h-5" />
                      ) : (
                        <Building2 className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-white">{item.institution_name}</h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold uppercase">
                          {item.institution_type}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        {item.city}, {item.state} &bull; Reg Ref: <span className="font-mono text-slate-300">{item.id.substring(0, 8)}...</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full border ${
                        item.status === 'ACTIVE'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : item.status === 'PENDING_APPROVAL'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse'
                          : 'bg-red-500/10 text-red-400 border-red-500/30'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                  <div className="space-y-1">
                    <span className="text-slate-500 uppercase text-[10px] tracking-wider block">Administrator</span>
                    <p className="text-white font-semibold">{item.admin_name}</p>
                    <p className="text-slate-400 text-[11px]">{item.admin_designation}</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-500 uppercase text-[10px] tracking-wider block">Contact Information</span>
                    <p className="text-amber-400 flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      <span>{item.official_email}</span>
                    </p>
                    <p className="text-slate-300 flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3" />
                      <span>{item.contact_phone}</span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-500 uppercase text-[10px] tracking-wider block">Estimated Scale</span>
                    <p className="text-slate-300 flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-400" />
                      <span>~{item.approx_students} Commuters</span>
                    </p>
                    <p className="text-slate-300 flex items-center gap-1">
                      <Bus className="w-3 h-3 text-slate-400" />
                      <span>~{item.approx_vehicles} Fleet Vehicles</span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-500 uppercase text-[10px] tracking-wider block">Submitted On</span>
                    <p className="text-slate-300 font-mono text-[11px]">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Address Bar */}
                <div className="text-xs text-slate-400 bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>{item.address}, {item.city}, {item.state} - {item.pincode}</span>
                </div>

                {/* Team Action Bar */}
                <div className="flex items-center justify-between pt-2">
                  <div className="text-[11px] text-slate-500">
                    {item.reviewed_at && (
                      <span>Reviewed on: {new Date(item.reviewed_at).toLocaleDateString()}</span>
                    )}
                    {item.rejection_reason && (
                      <span className="text-red-400 ml-2">Reason: {item.rejection_reason}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {item.status === 'PENDING_APPROVAL' && (
                      <>
                        <button
                          onClick={() => {
                            setRejectionReason('');
                            setConfirmModal({ registration: item, action: 'APPROVE' });
                          }}
                          disabled={actionLoading !== null}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve &amp; Activate Tenant</span>
                        </button>
                        <button
                          onClick={() => {
                            setRejectionReason('');
                            setConfirmModal({ registration: item, action: 'REJECT' });
                          }}
                          disabled={actionLoading !== null}
                          className="px-3 py-1.5 rounded-lg bg-red-950 hover:bg-red-900 text-red-300 border border-red-800 font-semibold text-xs flex items-center gap-1.5 transition disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {item.status === 'ACTIVE' && (
                      <button
                        onClick={() => {
                          setRejectionReason('');
                          setConfirmModal({ registration: item, action: 'REJECT' });
                        }}
                        disabled={actionLoading !== null}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300 text-xs transition disabled:opacity-50"
                      >
                        Suspend Access
                      </button>
                    )}

                    {item.status === 'SUSPENDED' && (
                      <button
                        onClick={() => {
                          setRejectionReason('');
                          setConfirmModal({ registration: item, action: 'APPROVE' });
                        }}
                        disabled={actionLoading !== null}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition disabled:opacity-50"
                      >
                        Re-Activate Tenant
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {confirmModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <h3 id="review-confirm-title" className="text-base font-bold text-white">
              {confirmModal.action === 'APPROVE'
                ? 'Confirm Tenant Activation'
                : 'Confirm Rejection / Suspension'}
            </h3>
            <p className="text-xs text-slate-300">
              {confirmModal.action === 'APPROVE'
                ? `Approve and activate "${confirmModal.registration.institution_name}"? Administrators will immediately gain portal access.`
                : `Reject or suspend "${confirmModal.registration.institution_name}"? Active administrative access will be blocked.`}
            </p>
            {confirmModal.action === 'REJECT' && (
              <div className="space-y-1">
                <label htmlFor="rejection-reason" className="block text-[11px] font-semibold text-slate-400">
                  Rejection Reason (optional)
                </label>
                <textarea
                  id="rejection-reason"
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Provide verification notes..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() =>
                  handleAction(confirmModal.registration.id, confirmModal.action, rejectionReason)
                }
                className={`px-4 py-2 rounded-lg text-xs font-bold transition disabled:opacity-50 ${
                  confirmModal.action === 'APPROVE'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-red-600 hover:bg-red-500 text-white'
                }`}
              >
                {actionLoading === confirmModal.registration.id
                  ? 'Processing...'
                  : confirmModal.action === 'APPROVE'
                  ? 'Confirm Approve'
                  : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
