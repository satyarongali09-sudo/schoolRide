'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Lock,
  Mail,
  Phone,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ArrowLeft
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { IndianPhoneNumberSchema } from '@schoolride/validators';
import { BRAND } from '@/lib/brand.config';
import { SchoolRideLogo } from '@/components/brand/SchoolRideLogo';
import { TopReleaseBar } from '@/components/layout/TopReleaseBar';

function normalizeE164(input: string): string {
  let cleaned = input.trim().replace(/[\s\-()]/g, '');
  if (!cleaned.startsWith('+')) {
    if (cleaned.length === 10) {
      cleaned = '+91' + cleaned;
    } else if (cleaned.startsWith('91') && cleaned.length === 12) {
      cleaned = '+' + cleaned;
    }
  }
  return cleaned;
}

export default function InstitutionLoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [authMode, setAuthMode] = useState<'PASSWORD' | 'OTP'>('PASSWORD');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Phone OTP States
  const [phone, setPhone] = useState('+919876543210');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Common verification gate after successful Supabase Auth
  const verifyInstitutionAccess = async (userId: string) => {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, is_active, full_name')
      .eq('id', userId)
      .maybeSingle();

    if (profile && !profile.is_active) {
      setErrorMsg('Access Denied: This administrator account has been deactivated by administration.');
      await supabase.auth.signOut();
      setLoading(false);
      return;
    }

    const { data: userRole, error: roleErr } = await supabase
      .from('user_roles')
      .select(`
        id,
        role_id,
        organization_id,
        is_active,
        roles!inner(name),
        organizations!inner(id, name, status, org_type)
      `)
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (roleErr || !userRole) {
      setErrorMsg('No active institutional transport roles mapped to your account. Please contact campus administration.');
      setLoading(false);
      return;
    }

    const roleName = (userRole.roles as any)?.name;
    const org = userRole.organizations as any;

    if (!['SUPER_ADMIN', 'SCHOOL_ADMIN', 'COLLEGE_ADMIN', 'TRANSPORT_MANAGER'].includes(roleName)) {
      setErrorMsg(`Access Denied: Role "${roleName}" is not authorized for the institutional command portal.`);
      setLoading(false);
      return;
    }

    if (org?.status === 'PENDING_APPROVAL') {
      router.push(`/institution/pending-approval?name=${encodeURIComponent(org.name)}`);
      return;
    }

    if (org?.status === 'SUSPENDED') {
      setErrorMsg('Access Restricted: This educational institution is currently suspended.');
      setLoading(false);
      return;
    }

    document.cookie = `schoolride_demo_role=${roleName}; path=/; max-age=86400; SameSite=Lax`;
    if (org?.id) {
      document.cookie = `schoolride_org_id=${org.id}; path=/; max-age=86400; SameSite=Lax`;
      document.cookie = `schoolride_school_id=${org.id}; path=/; max-age=86400; SameSite=Lax`;
    }

    localStorage.setItem('schoolride_current_role', roleName);
    localStorage.setItem('schoolride_org_name', org?.name || 'Your Institution');
    localStorage.setItem('schoolride_org_type', org?.org_type || 'SCHOOL');

    window.location.assign('/institution/dashboard');
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes('invalid login credentials')) {
          setErrorMsg('Invalid credentials. Please verify your official email and password.');
        } else {
          setErrorMsg(error.message || 'Authentication failed. Please try again.');
        }
        setLoading(false);
        return;
      }

      if (!data?.user) {
        setErrorMsg('Authentication succeeded but user session could not be established.');
        setLoading(false);
        return;
      }

      await verifyInstitutionAccess(data.user.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred during login.');
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const normalized = normalizeE164(phone);
    const validation = IndianPhoneNumberSchema.safeParse(normalized);
    if (!validation.success) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number (+91XXXXXXXXXX)');
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signInWithOtp({ phone: normalized });
      if (error) {
        if (error.message.toLowerCase().includes('unsupported phone provider') || error.code === 'phone_provider_disabled') {
          setErrorMsg('Notice: Phone Provider is currently disabled in Supabase. Please sign in via Official Email & Password.');
        } else {
          setErrorMsg(error.message || 'Failed to dispatch verification code.');
        }
        setLoading(false);
        return;
      }

      setOtpSent(true);
      setInfoMsg(`Passcode sent to ${normalized}. Enter the 6-digit code received.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to connect to authentication server.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const normalized = normalizeE164(phone);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        phone: normalized,
        token: otp.trim(),
        type: 'sms',
      });

      if (error) {
        setErrorMsg(error.message || 'Invalid or expired verification passcode.');
        setLoading(false);
        return;
      }

      if (!data?.user) {
        setErrorMsg('Passcode verified but session could not be established.');
        setLoading(false);
        return;
      }

      await verifyInstitutionAccess(data.user.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'Passcode verification failed.');
      setLoading(false);
    }
  };

  const handleEnterDemoCampus = () => {
    document.cookie = 'schoolride_demo_role=SCHOOL_ADMIN; path=/; max-age=86400; SameSite=Lax';
    document.cookie = 'schoolride_org_id=org-demo-campus; path=/; max-age=86400; SameSite=Lax';
    document.cookie = 'schoolride_school_id=sch-demo-campus; path=/; max-age=86400; SameSite=Lax';
    localStorage.setItem('schoolride_current_role', 'SCHOOL_ADMIN');
    if (!localStorage.getItem('schoolride_org_name')) {
      localStorage.setItem('schoolride_org_name', 'SchoolRide Demo Campus');
    }
    if (!localStorage.getItem('schoolride_org_type')) {
      localStorage.setItem('schoolride_org_type', 'SCHOOL');
    }
    window.location.assign('/institution/dashboard');
  };

  return (
    <div className="min-h-screen bg-[var(--sr-bg)] text-[var(--sr-text-primary)] flex flex-col font-sans">
      <TopReleaseBar variant="public" />
      <div className="flex-1 flex flex-col justify-center items-center p-4">
      {/* Top Brand Link */}
      <div className="w-full max-w-md mb-6 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2 text-xs font-bold text-[var(--sr-text-secondary)] hover:text-[var(--sr-text-primary)] transition">
          <ArrowLeft className="w-4 h-4" />
          <span>SchoolRide Home</span>
        </Link>
        <Link href="/register" className="text-xs text-[var(--sr-primary-light)] hover:underline font-bold">
          Register New Campus
        </Link>
      </div>

      <div className="w-full max-w-md bg-[var(--sr-surface)] border border-[var(--sr-border)] rounded-3xl p-8 shadow-card-light relative overflow-hidden">
        {/* Header */}
        <div className="flex flex-col space-y-3 mb-6">
          <SchoolRideLogo variant="horizontal" size="sm" theme="light" />
          <div>
            <h1 className="text-xl font-black text-slate-950 tracking-tight">Institution Portal Sign In</h1>
            <p className="text-[11px] text-amber-700 font-bold uppercase tracking-wider mt-0.5">
              Transport Operations Control Centre (TOCC)
            </p>
          </div>
        </div>

        {/* Security Notice */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 mb-6 text-xs text-slate-600 flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Server-Verified Multi-Tenant Row Level Security Active</span>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-xs text-red-900 flex items-start space-x-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-900 flex items-start space-x-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{infoMsg}</span>
          </div>
        )}

        {/* Auth Method Switcher Tabs */}
        <div className="flex border-b border-slate-200 mb-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setAuthMode('PASSWORD'); setErrorMsg(null); }}
            className={`flex-1 pb-2.5 text-center transition border-b-2 ${
              authMode === 'PASSWORD'
                ? 'border-amber-500 text-slate-950 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            Official Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => { setAuthMode('OTP'); setErrorMsg(null); }}
            className={`flex-1 pb-2.5 text-center transition border-b-2 ${
              authMode === 'OTP'
                ? 'border-amber-500 text-slate-950 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            Mobile OTP Login
          </button>
        </div>

        {/* Form: Email & Password */}
        {authMode === 'PASSWORD' ? (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Official Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  disabled={loading}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@school.edu.in"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 font-mono disabled:opacity-60 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Account Password</label>
                <Link
                  href="/institution/forgot-password"
                  className="text-[11px] text-amber-700 hover:text-amber-800 font-semibold hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  disabled={loading}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 disabled:opacity-60 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-amber-primary w-full py-3.5 text-xs font-bold shadow-md cursor-pointer disabled:opacity-50 mt-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </button>
          </form>
        ) : (
          /* Form: Mobile OTP */
          <div>
            {!otpSent ? (
              <form onSubmit={handleSendPhoneOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Registered Mobile Number (India E.164)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      required
                      disabled={loading}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 font-mono focus:bg-white focus:outline-none focus:border-amber-500 disabled:opacity-60 transition"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Enter the phone number registered with your school or college tenant.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-amber-primary w-full py-3.5 text-xs font-bold shadow-md cursor-pointer disabled:opacity-50 mt-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                      <span>Sending Passcode...</span>
                    </>
                  ) : (
                    <>
                      <span>Send Passcode</span>
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyPhoneOtp} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">Enter 6-Digit Passcode</label>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => { setOtpSent(false); setOtp(''); }}
                      className="text-[11px] text-amber-700 hover:underline font-bold"
                    >
                      Change Phone
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      maxLength={6}
                      required
                      autoFocus
                      disabled={loading}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••••"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-lg text-center tracking-widest text-slate-900 font-mono focus:bg-white focus:outline-none focus:border-amber-500 disabled:opacity-60 transition"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-amber-primary w-full py-3.5 text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                      <span>Verifying Passcode...</span>
                    </>
                  ) : (
                    <span>Verify &amp; Enter Dashboard</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-slate-100 space-y-3 text-center text-xs text-slate-500">
          <button
            type="button"
            onClick={handleEnterDemoCampus}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Enter Sandbox / Demo Campus</span>
            <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
          </button>
          <div>
            <p className="font-semibold text-slate-700">SchoolRide Transport Operations Control Centre</p>
            <p className="text-[10px] text-slate-400 mt-0.5 font-mono">AIS-140 &bull; DPDP Act 2023 &bull; Multi-Tenant RLS</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
