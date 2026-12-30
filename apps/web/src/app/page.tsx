'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ShieldCheck,
  Users,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  Radio,
  Menu,
  X,
  Sparkles,
  Download,
  ExternalLink,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';
import { SchoolRideLogo } from '@/components/brand/SchoolRideLogo';
import { TopReleaseBar } from '@/components/layout/TopReleaseBar';
import { InteractiveTransitRadar } from '@/components/interactive/InteractiveTransitRadar';
import { InteractiveJourneyStoryboard } from '@/components/interactive/InteractiveJourneyStoryboard';

export default function SchoolRideLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeStakeholder, setActiveStakeholder] = useState<
    'command' | 'guardian' | 'driver' | 'attendant' | 'contractor'
  >('command');

  const stakeholders = [
    {
      id: 'command',
      role: 'Institutional Command (TOCC)',
      badge: 'Control Centre Web Suite',
      title: 'Full Operations Oversight Across Every Campus Shift',
      description:
        'Unified desktop console providing transport directors with real-time AIS-140 GPS telematics, live occupancy heatmaps, statutory document expiry locks, and automated route reconciliation.',
      features: [
        'Live fleet velocity and geofence breach monitoring',
        'Automated vehicle grounding upon certificate expiry (Fitness/PUC/Insurance)',
        'Multi-campus route optimization and bidirectional scheduling',
        'One-click emergency broadcast to affected guardian channels',
      ],
      previewHeadline: 'Transport Operations Control Centre (TOCC)',
      previewBadge: 'Live Operations',
    },
    {
      id: 'guardian',
      role: 'Parents & Guardians',
      badge: 'Parent Mobile App',
      title: 'Real-Time Peace of Mind for Every Morning & Afternoon Commute',
      description:
        'No more waiting in rain or traffic. Parents receive high-precision GPS tracking, geofence arrival countdowns, one-tap absence logging, and cryptographic handover PINs.',
      features: [
        'Live bus arrival countdowns with 1,000m stop geofence pings',
        'Single-use 4-digit Handover PIN to authorize non-guardian child collection',
        'Instant WhatsApp & push notification upon verified NFC boarding',
        'Advance student absence reporting to skip stops automatically',
      ],
      previewHeadline: 'Guardian Live Commute Shield',
      previewBadge: 'Child Protected',
    },
    {
      id: 'driver',
      role: 'Transit Pilots & Drivers',
      badge: 'Driver Pilot App',
      title: 'Zero Distraction Behind the Wheel, Guaranteed',
      description:
        'Designed specifically for bus drivers. High-contrast turn guidance, automated touch-lockout above 15 km/h, 4-digit shift PIN, and mandatory pre-trip mechanical sign-offs.',
      features: [
        'Automatic screen lockout above 15 km/h to prevent driver phone usage',
        'Daily 4-digit shift PIN unlock without SMS OTP friction',
        'Mandatory 4-point digital pre-trip safety checklist before departure',
        'Audio-visual turn navigation optimized for heavy commercial vehicles',
      ],
      previewHeadline: 'Driver Hands-Free Cockpit',
      previewBadge: 'Touch Lockout Armed',
    },
    {
      id: 'attendant',
      role: 'Safety Attendants & Escorts',
      badge: 'Attendant Mobile Roster',
      title: 'Sub-Second Student Boarding with 100% Offline Resilience',
      description:
        'Attendants manage student manifests seamlessly. Tap student NFC cards or tap names to record boarding and drop-off, even in cellular dead zones, with monotonic queue sync.',
      features: [
        'Offline-first SQLite architecture with zero cellular deadlock',
        'One-tap boarding and drop-off verification per stop',
        'In-app verification of parent-authorized 4-digit Handover PINs',
        'Instant SOS panic button connected to campus security desk',
      ],
      previewHeadline: 'Attendant Offline Roster',
      previewBadge: 'SQLite Synced',
    },
    {
      id: 'contractor',
      role: 'Transport Operators & Contractors',
      badge: 'Operator Analytics Portal',
      title: 'Audited Telematics, Fuel Compliance & Fleet Dispatch',
      description:
        'Fleet owners manage vehicle compliance, driver shifts, and statutory fitness records with complete audit readiness for school management boards and state transport authorities.',
      features: [
        'Detailed AIS-140 compliance export for RTO and school inspections',
        'Driver shift utilization, punctuality scoring, and speed violation logs',
        'Maintenance scheduling and certificate renewal alerts',
        'Multi-contractor billing reconciliation per kilometer / per student',
      ],
      previewHeadline: 'Contractor Telematics Ledger',
      previewBadge: 'MoRTH Audited',
    },
  ];

  const currentStakeholder =
    stakeholders.find((s) => s.id === activeStakeholder) || stakeholders[0];

  return (
    <div className="min-h-screen bg-[var(--sr-bg)] text-[var(--sr-text-primary)] flex flex-col font-sans selection:bg-amber-200 selection:text-amber-950">
      {/* Top-of-Site Installation & Updates Hyperlink Bar */}
      <TopReleaseBar variant="public" />

      {/* ==================================================================== */}
      {/* 1. TOP NAVIGATION HEADER                                             */}
      {/* ==================================================================== */}
      <header className="sticky top-0 z-40 bg-[var(--sr-surface)]/92 backdrop-blur-xl border-b border-[var(--sr-border)] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center space-x-3 group shrink-0">
            <SchoolRideLogo variant="horizontal" size="md" theme="light" />
          </Link>

          {/* Center Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-7 text-sm font-semibold text-slate-600">
            <a href="#overview" className="hover:text-slate-950 transition-colors">
              Platform
            </a>
            <a href="#live-radar" className="hover:text-slate-950 transition-colors">
              Live Radar
            </a>
            <a href="#safety-journey" className="hover:text-slate-950 transition-colors">
              Safety Journey
            </a>
            <a href="#stakeholders" className="hover:text-slate-950 transition-colors">
              Ecosystem
            </a>
            <Link
              href="/download"
              className="hover:text-amber-700 transition-colors inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" />
              <span>Install App</span>
            </Link>
            <Link
              href="/updates"
              className="hover:text-amber-700 transition-colors inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
              <span>Updates</span>
            </Link>
          </nav>

          {/* Right Header CTAs */}
          <div className="hidden sm:flex items-center space-x-3">
            <Link
              href="/institution/login"
              className="text-sm font-bold text-slate-700 hover:text-slate-900 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="btn-amber-primary px-5 py-2.5 text-xs font-bold shadow-md cursor-pointer"
            >
              <span>Register Campus</span>
              <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center ml-2">
                <ArrowUpRight className="w-3 h-3" />
              </span>
            </Link>
          </div>

          {/* Mobile Hamburger Toggle */}
          <div className="lg:hidden flex items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-3 pb-6 space-y-3">
            <a
              href="#overview"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-semibold text-slate-700"
            >
              Platform Overview
            </a>
            <a
              href="#live-radar"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-semibold text-slate-700"
            >
              Live Radar Demo
            </a>
            <a
              href="#safety-journey"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-semibold text-slate-700"
            >
              Safety Journey
            </a>
            <a
              href="#stakeholders"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-semibold text-slate-700"
            >
              Ecosystem
            </a>
            <Link
              href="/download"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-semibold text-amber-700"
            >
              Install Apps (PWA &amp; Android APK)
            </Link>
            <Link
              href="/updates"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-semibold text-slate-700"
            >
              Updates &amp; Release Notes ({BRAND.apkVersion})
            </Link>
            <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
              <Link
                href="/institution/login"
                className="w-full text-center py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800"
              >
                Institutional Sign In
              </Link>
              <Link
                href="/register"
                className="btn-amber-primary w-full py-2.5 text-xs font-bold text-center"
              >
                Register Your Campus
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ==================================================================== */}
      {/* 2. HERO SECTION                                                      */}
      {/* ==================================================================== */}
      <section id="overview" className="relative pt-12 pb-20 overflow-hidden bg-[var(--sr-bg)]">
        <div className="absolute inset-0 bg-light-dot-grid opacity-60 pointer-events-none" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-amber-200/35 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[var(--sr-surface)] border border-[var(--sr-border)] shadow-sm">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-bold text-slate-700">
                AIS-140 Verified Telematics &bull; DPDP Act 2023 Child Protection &bull; Web &harr; Mobile Synced
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-950 tracking-tight leading-[1.12]">
              Every morning begins with trust. We ensure every child arrives safely.
            </h1>

            <p className="text-lg sm:text-xl text-slate-600 font-normal leading-relaxed max-w-2xl mx-auto">
              From neighborhood doorstep pickups to campus gate reconciliations, SCHOOLRIDE connects your campus dashboard directly with the Driver Cabin, Attendant Terminal, and Parent Portal mobile apps.
            </p>

            {/* Interconnected Mobile Roles & Multilingual Strip */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
              <span className="px-3 py-1 rounded-full bg-[#FEF6DF] text-[#9A6E04] border border-[#F3CF7A]">
                Driver Cabin App
              </span>
              <span className="px-3 py-1 rounded-full bg-[#EAF7F1] text-[#1D7A59] border border-[#B2E1CE]">
                Attendant Terminal App
              </span>
              <span className="px-3 py-1 rounded-full bg-[#EDF4FC] text-[#2F6CB0] border border-[#BDDAF7]">
                Parent Portal App
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F3EFFB] text-[#644AA8] border border-[#D4C8F2]">
                {BRAND.supportedLanguages.map((l) => l.label).join(' · ')}
              </span>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/institution/dashboard"
                prefetch={false}
                className="btn-amber-primary px-8 py-3.5 text-sm font-bold shadow-lg"
              >
                <span>Open School Dashboard</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
              <Link
                href="/register"
                className="btn-outline-light px-7 py-3.5 text-sm font-bold"
              >
                <span>Register Campus</span>
              </Link>
              <Link
                href="/download"
                className="btn-outline-light px-6 py-3.5 text-sm font-bold gap-2 text-slate-700"
              >
                <Download className="w-4 h-4 text-amber-600" />
                <span>Install Apps</span>
              </Link>
              <Link
                href="/updates"
                className="btn-outline-light px-6 py-3.5 text-sm font-bold gap-2 text-slate-700"
              >
                <RefreshCw className="w-4 h-4 text-slate-600" />
                <span>Updates</span>
              </Link>
            </div>
          </div>

          {/* Trust Metrics Bar */}
          <div className="mt-14 max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-white border border-slate-200/80 shadow-card-light">
            <div className="p-3 text-center sm:text-left sm:border-r border-slate-100">
              <div className="text-2xl sm:text-3xl font-black text-slate-950 tabular-nums">
                420,000+
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">
                Daily Student Journeys
              </div>
            </div>

            <div className="p-3 text-center sm:text-left sm:border-r border-slate-100">
              <div className="text-2xl sm:text-3xl font-black text-slate-950 tabular-nums">
                84
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">
                Partner Schools &amp; Colleges
              </div>
            </div>

            <div className="p-3 text-center sm:text-left sm:border-r border-slate-100">
              <div className="text-2xl sm:text-3xl font-black text-emerald-600 tabular-nums">
                99.98%
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">
                Telematics Uptime SLA
              </div>
            </div>

            <div className="p-3 text-center sm:text-left">
              <div className="text-2xl sm:text-3xl font-black text-amber-600 tabular-nums">
                &lt; 5 sec
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">
                Proximity GPS Frequency
              </div>
            </div>
          </div>

          {/* Real Photography Feature Banner */}
          <div className="mt-12 max-w-5xl mx-auto rounded-3xl overflow-hidden border-2 border-slate-200/90 shadow-elevated-light relative bg-slate-900 group">
            <div className="relative h-64 sm:h-80 lg:h-96 w-full">
              <Image
                src="/brand/hero-transit.jpg"
                alt="SchoolRide Real-Time Transit Fleet Operations"
                fill
                className="object-cover opacity-90 group-hover:scale-102 transition-transform duration-700"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
            </div>

            <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
              <div>
                <span className="px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-xs font-black uppercase tracking-wider">
                  Campus Mobility Grid
                </span>
                <h3 className="text-xl sm:text-2xl font-bold mt-2 text-white">
                  Modern Fleet Logistics for Indian Schools &amp; Universities
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                  Automated vehicle fitness grounding, dynamic morning and afternoon route reversal, and instant parent proximity push alerts.
                </p>
              </div>

              <Link
                href="/institution/login"
                className="btn-amber-primary px-5 py-2.5 text-xs font-bold"
              >
                <span>Launch Control Centre</span>
                <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. INTERACTIVE SECTION: LIVE TRANSIT RADAR & GPS TELEMETRY           */}
      {/* ==================================================================== */}
      <section id="live-radar" className="py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
              <Radio className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
              <span>Interactive Simulator</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
              Test-Drive the Live Operations Radar
            </h2>
            <p className="text-base text-slate-600">
              Interact with the vector map below. Click waypoints, inspect vehicle telematics, and test live RFID student boarding.
            </p>
          </div>

          <InteractiveTransitRadar />
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 4. INTERACTIVE SECTION: 5-STAGE STUDENT SAFETY JOURNEY               */}
      {/* ==================================================================== */}
      <section id="safety-journey" className="py-20 bg-[var(--sr-bg)] border-t border-[var(--sr-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
              <span>Zero-Failure Protocol</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
              The 5-Stage Child Custody Verification Flow
            </h2>
            <p className="text-base text-slate-600">
              How SchoolRide guarantees zero student overlooks, zero distracted driving, and zero unauthorized child handovers from door to desk.
            </p>
          </div>

          <InteractiveJourneyStoryboard />
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 5. INTERACTIVE SECTION: STAKEHOLDER ECOSYSTEM EXPLORER               */}
      {/* ==================================================================== */}
      <section id="stakeholders" className="py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-bold">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <span>Role-Based Ecosystem</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
              One Cohesive Platform. Purpose-Built Tools for Everyone.
            </h2>
            <p className="text-base text-slate-600">
              Choose your role below to inspect how SchoolRide streamlines daily operations for your transport desk, parents, drivers, and fleet operators.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {stakeholders.map((s) => (
              <button
                type="button"
                key={s.id}
                onClick={() => setActiveStakeholder(s.id as any)}
                className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-colors ${
                  activeStakeholder === s.id
                    ? 'bg-slate-950 text-white shadow-md'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {s.role}
              </button>
            ))}
          </div>

          <div className="p-8 sm:p-12 rounded-3xl bg-[var(--sr-bg)] border border-[var(--sr-border)] shadow-card-light grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                {currentStakeholder.badge}
              </span>

              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {currentStakeholder.title}
              </h3>

              <p className="text-slate-600 text-base leading-relaxed">
                {currentStakeholder.description}
              </p>

              <div className="space-y-3 pt-2">
                {currentStakeholder.features.map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="text-sm font-medium text-slate-700">{feat}</span>
                  </div>
                ))}
              </div>

              <div className="pt-4">
                <Link
                  href="/register"
                  className="btn-amber-primary px-6 py-3 text-xs font-bold gap-2"
                >
                  <span>Onboard Campus</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900">
                  {currentStakeholder.previewHeadline}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  {currentStakeholder.previewBadge}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <span className="text-slate-600">Active Shift State</span>
                  <span className="font-bold text-slate-900">Normal Transit</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <span className="text-slate-600">Geofence Compliance</span>
                  <span className="font-bold text-emerald-600">100% On-Route</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <span className="text-slate-600">Data Cryptography</span>
                  <span className="font-bold text-slate-900">AES-256 GCM</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                <Zap className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Zero-Distraction Invariant:</strong> High-risk interactions strictly locked during active driving.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 6. CALL-TO-ACTION & CAMPUS ONBOARDING SECTION                        */}
      {/* ==================================================================== */}
      <section className="py-20 bg-[var(--sr-bg)] border-t border-[var(--sr-border)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-14 rounded-3xl bg-slate-950 text-white shadow-elevated-light text-center space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 blur-[100px] rounded-full pointer-events-none" />

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-400 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Modernize Your Institution Today</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight max-w-2xl mx-auto">
              Ready to Upgrade Your Institution&apos;s Transit Standards?
            </h2>

            <p className="text-slate-300 text-base max-w-xl mx-auto font-normal">
              Join leading schools and universities operating zero-unaccounted commutes with AIS-140 compliance, live telematics, and parent trust.
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/register/school"
                className="btn-amber-primary px-7 py-3.5 text-xs font-bold shadow-lg"
              >
                <span>Register K-12 School</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
              <Link
                href="/register/college"
                className="px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition"
              >
                <span>Register University / College</span>
              </Link>
              <Link
                href="/download"
                className="px-6 py-3.5 rounded-full bg-transparent hover:bg-white/5 text-slate-300 border border-slate-700 text-xs font-semibold transition"
              >
                <span>Install Apps</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 7. FOOTER                                                            */}
      {/* ==================================================================== */}
      <footer className="bg-[var(--sr-surface)] border-t border-[var(--sr-border)] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-4 md:col-span-1">
            <SchoolRideLogo variant="horizontal" size="sm" theme="light" />
            <p className="text-xs text-slate-500 leading-relaxed">
              Unified School &amp; College Transit Intelligence Platform. Built for verified student custody, AIS-140 vehicle compliance, and automated campus gate reconciliations.
            </p>
            <div className="text-[11px] text-slate-400">
              &copy; {new Date().getFullYear()} {BRAND.legalEntity}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Platform
            </h4>
            <ul className="space-y-2 text-xs text-slate-600 font-medium">
              <li>
                <a href="#live-radar" className="hover:text-slate-900">
                  Interactive Radar
                </a>
              </li>
              <li>
                <a href="#safety-journey" className="hover:text-slate-900">
                  Safety Journey
                </a>
              </li>
              <li>
                <Link href="/download" className="hover:text-slate-900">
                  Install Apps (PWA &amp; APK)
                </Link>
              </li>
              <li>
                <Link href="/updates" className="hover:text-slate-900">
                  Updates &amp; Release Notes
                </Link>
              </li>
              <li>
                <Link href="/institution/login" className="hover:text-slate-900">
                  Institutional Login
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Campus Onboarding
            </h4>
            <ul className="space-y-2 text-xs text-slate-600 font-medium">
              <li>
                <Link href="/register/school" className="hover:text-slate-900">
                  K-12 School Registration
                </Link>
              </li>
              <li>
                <Link href="/register/college" className="hover:text-slate-900">
                  University / College Transit
                </Link>
              </li>
              <li>
                <Link href="/institution/pending-approval" className="hover:text-slate-900">
                  Escrow Status Check
                </Link>
              </li>
              <li>
                <Link href="/institution/forgot-password" className="hover:text-slate-900">
                  Password Recovery
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Statutory Compliance
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              MoRTH AIS-140 Intelligent Transportation Systems standard. Fully compliant with Digital Personal Data Protection (DPDP) Act 2023 for child privacy.
            </p>
            <div className="pt-2 text-xs text-slate-600 font-medium">
              Support: <span className="text-slate-900 font-bold">{BRAND.supportEmail}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
