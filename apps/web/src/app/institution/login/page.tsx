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
  Shield,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ArrowLeft
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { IndianPhoneNumberSchema } from '@schoolride/validators';
import { BRAND } from '@/lib/brand.config';
import { TransoraLogo } from '@/components/brand/TransoraLogo';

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
    // 1. Verify User Profile & Active Account State
    const { data: profile, error: profileErr } = await supabase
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

    // 2. Query Trusted Institutional Membership from Database
    const { data: roles, error: rolesErr } = await supabase
      .from('user_roles')
      .select(`
        role,
        organization_id,
        school_id,
        organizations (
          id,
          name,
          status,
          org_type
        )
      `)
      .eq('profile_id', userId);

    if (!roles || roles.length === 0) {
      // Fallback check: Platform Super Admin or newly registered admin
      const { data: superAdminRole } = await supabase
        .from('user_roles')
        .select('role')
        .eq('profile_id', userId)
        .eq('role', 'SUPER_ADMIN')
        .maybeSingle();

      if (superAdminRole) {
        document.cookie = `schoolride_demo_role=SUPER_ADMIN; path=/; max-age=86400; SameSite=Lax`;
        router.push('/institution/dashboard');
        return;
      }

      setErrorMsg('Unauthorized: No institutional administrative role is associated with this verified user.');
      await supabase.auth.signOut();
      setLoading(false);
      return;
    }

    const primaryMembership = roles[0];
    const org = primaryMembership.organizations as any;
    const orgStatus = org?.status || 'PENDING_APPROVAL';

    // 3. Institution Status Gates
    if (orgStatus === 'PENDING_APPROVAL') {
      router.push(
        `/institution/pending-approval?orgId=${encodeURIComponent(
          primaryMembership.organization_id
        )}&name=${encodeURIComponent(org?.name || 'Your Institution')}`
      );
      return;
    }

    if (orgStatus === 'SUSPENDED') {
      setErrorMsg(
        'Access Suspended: This institution’s transport operations have been suspended. Please contact platform administration.'
      );
      await supabase.auth.signOut();
      setLoading(false);
      return;
    }

    // 4. Role Authorization Check
    const allowedRoles = ['SCHOOL_ADMIN', 'COLLEGE_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'SUPER_ADMIN', 'TRANSPORT_MANAGER'];
    if (!allowedRoles.includes(primaryMembership.role)) {
      setErrorMsg(
        `Unauthorized Role (${primaryMembership.role}): Institution management access requires School/College Admin authority.`
      );
      await supabase.auth.signOut();
      setLoading(false);
      return;
    }

    // 5. Establish Session Context
    document.cookie = `schoolride_demo_role=${primaryMembership.role}; path=/; max-age=86400; SameSite=Lax`;
    document.cookie = `schoolride_org_id=${primaryMembership.organization_id}; path=/; max-age=86400; SameSite=Lax`;
    if (primaryMembership.school_id) {
      document.cookie = `schoolride_school_id=${primaryMembership.school_id}; path=/; max-age=86400; SameSite=Lax`;
    }

    localStorage.setItem('schoolride_current_role', primaryMembership.role);
    localStorage.setItem('schoolride_org_name', org?.name || 'Institution');
    localStorage.setItem('schoolride_org_type', org?.org_type || 'SCHOOL');

    router.push('/institution/dashboard');
  };

  // Handler: Email + Password Authentication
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

  // Handler: Phone OTP Send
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

  // Handler: Phone OTP Verify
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Top Brand Link */}
      <div className="w-full max-w-md mb-6 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2 text-xs font-semibold text-slate-400 hover:text-white transition">
          <ArrowLeft className="w-4 h-4" />
          <span>{BRAND.name} Home</span>
        </Link>
        <Link href="/register" className="text-xs text-amber-400 hover:text-amber-300 font-semibold">
          Register New Institution
        </Link>
      </div>

      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        {/* Header */}
        <div className="flex flex-col space-y-3 mb-6">
          <TransoraLogo variant="horizontal" size="sm" />
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Institution Portal</h1>
            <p className="text-[11px] text-amber-400 font-semibold uppercase tracking-wider">
              Control Centre &bull; TOCC Access
            </p>
          </div>
        </div>

        {/* Security Notice */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 mb-6 text-xs text-slate-300 flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Server-Verified Multi-Tenant Row Level Security Active</span>
        </div>

        {errorMsg && (
          <div className="bg-rose-950/80 border border-rose-800 rounded-xl p-3 mb-4 text-xs text-rose-200 flex items-start space-x-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="bg-amber-950/40 border border-amber-800/60 rounded-xl p-3 mb-4 text-xs text-amber-200 flex items-start space-x-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{infoMsg}</span>
          </div>
        )}

        {/* Auth Method Switcher Tabs */}
        <div className="flex border-b border-slate-800 mb-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => { setAuthMode('PASSWORD'); setErrorMsg(null); }}
            className={`flex-1 pb-2.5 text-center transition border-b-2 ${
              authMode === 'PASSWORD'
                ? 'border-amber-500 text-white font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Official Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => { setAuthMode('OTP'); setErrorMsg(null); }}
            className={`flex-1 pb-2.5 text-center transition border-b-2 ${
              authMode === 'OTP'
                ? 'border-amber-500 text-white font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Mobile OTP Login
          </button>
        </div>

        {/* Form: Email & Password */}
        {authMode === 'PASSWORD' ? (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Official Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  disabled={loading}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@school.edu.in"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-300">Account Password</label>
                <Link
                  href="/institution/forgot-password"
                  className="text-[11px] text-amber-400 hover:text-amber-300 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  disabled={loading}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center space-x-2 transition disabled:opacity-50 mt-2 shadow-md shadow-amber-500/20"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Registered Mobile Number (India E.164)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="tel"
                      required
                      disabled={loading}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-60"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Enter the phone number registered with your school or college tenant.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center space-x-2 transition disabled:opacity-50 mt-2 shadow-md shadow-amber-500/20"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Sending Passcode...</span>
                    </>
                  ) : (
                    <>
                      <span>Send Passcode</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyPhoneOtp} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-300">Enter 6-Digit Passcode</label>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => { setOtpSent(false); setOtp(''); }}
                      className="text-[11px] text-amber-400 hover:underline"
                    >
                      Change Phone
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      maxLength={6}
                      required
                      autoFocus
                      disabled={loading}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••••"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-lg text-center tracking-widest text-white font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-60"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center space-x-2 transition disabled:opacity-50 shadow-md shadow-amber-500/20"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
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

        <div className="mt-8 pt-4 border-t border-slate-800 text-center text-xs text-slate-400">
          <p>{BRAND.name} Transport Operations Control Centre</p>
          <p className="text-[10px] text-slate-500 mt-0.5 font-mono">AIS-140 &bull; DPDP Act 2023 &bull; Multi-Tenant RLS</p>
        </div>
      </div>
    </div>
  );
}
