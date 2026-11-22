'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Bus,
  Shield,
  ShieldCheck,
  MapPin,
  Users,
  Smartphone,
  Navigation,
  Activity,
  CheckCircle2,
  ArrowRight,
  Clock,
  Radio,
  FileSpreadsheet,
  AlertTriangle,
  ChevronRight,
  Menu,
  X,
  Building2,
  GraduationCap,
  Sparkles,
  Lock,
  Compass,
  Download,
  Check,
  Layers,
  Zap,
  BarChart3,
  Truck,
  RotateCw,
  Signal,
  Gauge,
  UserCheck
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';
import { TransoraLogo } from '@/components/brand/TransoraLogo';

export default function TransoraNavixLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Telemetry simulation state
  const [simSpeed, setSimSpeed] = useState(38);
  const [boardedCount, setBoardedCount] = useState(28);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  // Journey Storyboard Active Step (0 - 4)
  const [storyStep, setStoryStep] = useState(1);

  // Operations Radar Fleet State
  const [selectedBusId, setSelectedBusId] = useState<'BUS-08' | 'BUS-14' | 'BUS-22'>('BUS-08');

  // Stakeholder Tabs
  const [activeStakeholder, setActiveStakeholder] = useState<
    'command' | 'guardian' | 'driver' | 'attendant' | 'contractor'
  >('command');

  // Ingestion Demo State
  const [sheetParsed, setSheetParsed] = useState(false);

  // Periodic Telematics Speed Ticker
  useEffect(() => {
    const interval = setInterval(() => {
      setSimSpeed((prev) => {
        const delta = Math.floor(Math.random() * 5) - 2;
        return Math.max(26, Math.min(48, prev + delta));
      });
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  const triggerStudentBoarding = () => {
    if (boardedCount < 34) {
      const names = ['Aarav Sharma', 'Diya Patel', 'Rohan Iyer', 'Ananya Gupta', 'Kavya Nair'];
      const picked = names[Math.floor(Math.random() * names.length)];
      setBoardedCount((c) => c + 1);
      setLiveToast(`✓ RFID Tap Verified: ${picked} boarded Bus 08 • WhatsApp alert dispatched`);
      setTimeout(() => setLiveToast(null), 4000);
    }
  };

  const busesData = {
    'BUS-08': {
      plate: 'KA 01 MJ 4920',
      route: 'North Ring Road — Route 08',
      driver: 'Rajesh Kumar',
      attendant: 'Sunita Devi',
      speed: simSpeed,
      students: `${boardedCount} / 32`,
      nextStop: 'Greenwood Heights (Stop 3)',
      eta: '2 min',
      status: 'On Schedule',
      statusColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      telemetry: '12.9716° N, 77.5946° E • 11 Sats',
    },
    'BUS-14': {
      plate: 'KA 03 HK 8812',
      route: 'University Tech Corridor Shuttle',
      driver: 'Manjunath Gowda',
      attendant: 'Kishore B.',
      speed: 44,
      students: '42 / 45',
      nextStop: 'Metro Station Gate 4',
      eta: '6 min',
      status: 'Cruising',
      statusColor: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
      telemetry: '12.9352° N, 77.6245° E • 14 Sats',
    },
    'BUS-22': {
      plate: 'KA 04 TC 1029',
      route: 'East Suburb Express — Route 22',
      driver: 'Ahmed Khan',
      attendant: 'Lakshmi R.',
      speed: 18,
      students: '19 / 30',
      nextStop: 'Flyover Junction',
      eta: '8 min (Traffic)',
      status: 'Congestion Alert',
      statusColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      telemetry: '12.9840° N, 77.6710° E • 9 Sats',
    },
  };

  const journeyStages = [
    {
      id: 0,
      phase: 'STAGE 01',
      title: 'Pre-Trip Inspection & Roster Calibration',
      subtitle: 'Attendant Check-in & Speed Lock Arming',
      description:
        'Before departure, the crew completes a digital 14-point safety audit. Transora auto-calibrates stop sequences and arms the >5 km/h zero-touch lock.',
      badge: 'Zero Departure Without Sign-off',
      badgeColor: 'border-sky-500/30 text-sky-400 bg-sky-500/10',
      icon: ShieldCheck,
      metric: '100% Pre-Trip Compliance',
    },
    {
      id: 1,
      phase: 'STAGE 02',
      title: 'Attendant Boarding & Offline RFID Tap',
      subtitle: 'Zero Cellular Dead Zones',
      description:
        'Students tap RFID at neighborhood stops. Queued locally in encrypted SQLite and synced instantly upon cellular edge detection.',
      badge: 'Offline-First SQLite Sync',
      badgeColor: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10',
      icon: Users,
      metric: 'Zero Student Overlooks',
    },
    {
      id: 2,
      phase: 'STAGE 03',
      title: 'Speed-Gated Zero-Touch Cockpit',
      subtitle: 'Zero Distracted Driving Above 5 km/h',
      description:
        'The moment speed exceeds 5 km/h, the driver display locks into a high-contrast HUD showing turn navigation and speed limits only.',
      badge: 'Automated Lockout > 5 km/h',
      badgeColor: 'border-amber-500/30 text-amber-400 bg-amber-500/10',
      icon: Gauge,
      metric: 'Zero Driver Distraction',
    },
    {
      id: 3,
      phase: 'STAGE 04',
      title: 'The 1km Geofence Ring & Handover PIN Shield',
      subtitle: 'Single-Use 4-Digit Dynamic Guardian Handover',
      description:
        'As the vehicle breaches the 1,000-meter radius around the child’s home stop, the parent’s phone chimes. Handover requires a single-use 4-digit PIN.',
      badge: 'DPDP Act Child Custody Shield',
      badgeColor: 'border-purple-500/30 text-purple-400 bg-purple-500/10',
      icon: Lock,
      metric: 'Triple-Attempt Lockout Guard',
    },
    {
      id: 4,
      phase: 'STAGE 05',
      title: 'Institutional Arrival & TOCC Auto-Reconciliation',
      subtitle: '100% Headcount Reconciliation',
      description:
        'Automated RFID gate scanners cross-match the live onboard manifest against classroom attendance records. Roster closes with zero unaccounted students.',
      badge: 'Automated Campus Gate Audit',
      badgeColor: 'border-sky-500/30 text-sky-400 bg-sky-500/10',
      icon: Building2,
      metric: 'No Child Left Behind Invariant',
    },
  ];

  return (
    <div className="min-h-screen bg-[#030F1C] text-slate-100 flex flex-col font-sans selection:bg-sky-400 selection:text-slate-950">
      {/* Toast Notification Container */}
      {liveToast && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce">
          <div className="px-5 py-3 rounded-2xl bg-white text-[#030F1C] font-bold text-sm shadow-2xl backdrop-blur-md flex items-center gap-3 border border-white/20">
            <CheckCircle2 className="w-5 h-5 text-sky-600" />
            <span>{liveToast}</span>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 1. TOP NAVIGATION HEADER (Matching Navix Style)                       */}
      {/* ==================================================================== */}
      <header className="sticky top-0 z-50 bg-[#061E34]/80 backdrop-blur-xl border-b border-white/[0.08] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center space-x-3 group shrink-0">
            <TransoraLogo variant="horizontal" size="md" />
          </Link>

          {/* Center Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-8 text-sm font-medium text-slate-300">
            <a href="#hero" className="hover:text-white transition-colors">
              Product
            </a>
            <a href="#safety-journey" className="hover:text-white transition-colors">
              Safety &amp; DPDP
            </a>
            <a href="#radar-dispatch" className="hover:text-white transition-colors">
              Operations Radar
            </a>
            <a href="#spreadsheet" className="hover:text-white transition-colors">
              Data Center
            </a>
            <a href="#stakeholders" className="hover:text-white transition-colors">
              Ecosystem
            </a>
          </nav>

          {/* Right Header CTAs (Navix White Pill Button + Sign In) */}
          <div className="hidden sm:flex items-center space-x-6">
            <Link
              href="/institution/login"
              className="text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="btn-navix-primary px-4 py-2 text-xs font-semibold shadow-lg"
            >
              <span>Register Campus</span>
              <span className="w-5 h-5 rounded-md bg-sky-500 text-white flex items-center justify-center ml-2 text-[10px] font-bold">
                ↗
              </span>
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-slate-300 hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden px-4 pt-3 pb-6 bg-[#061E34] border-b border-white/[0.08] space-y-3">
            <a
              href="#hero"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-slate-200"
            >
              Product
            </a>
            <a
              href="#safety-journey"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-slate-200"
            >
              Safety &amp; DPDP
            </a>
            <a
              href="#radar-dispatch"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-slate-200"
            >
              Operations Radar
            </a>
            <a
              href="#spreadsheet"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-slate-200"
            >
              Data Center
            </a>
            <div className="pt-4 border-t border-white/[0.08] flex flex-col gap-2">
              <Link
                href="/institution/login"
                className="w-full text-center py-2 text-sm text-slate-300"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="w-full text-center py-2.5 rounded-full bg-white text-[#030F1C] font-semibold text-xs"
              >
                Register Campus ↗
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ==================================================================== */}
      {/* 2. HERO SECTION (Exact Navix Composition & Atmospheric Lighting)    */}
      {/* ==================================================================== */}
      <section
        id="hero"
        className="relative pt-6 pb-12 lg:pt-8 lg:pb-16 bg-navix-twilight bg-ray-pattern overflow-hidden text-center"
      >
        {/* Soft atmospheric radial glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-sky-500/15 rounded-full blur-[160px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Centered Master Headline */}
          <div className="space-y-5 max-w-4xl mx-auto">
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-white leading-[1.12]">
              Transport Management Software
              <br className="hidden sm:inline" /> tailored for institutional fleets.
            </h1>

            <p className="text-base sm:text-lg text-slate-300/90 max-w-2xl mx-auto leading-relaxed font-normal">
              Oversee and coordinate all your transports on a single platform—guaranteeing DPDP child safety
              compliance, speed-locked driver HUDs, real-time cost insights, and smooth campus teamwork.
            </p>

            {/* Centered Action Buttons (Navix Style) */}
            <div className="flex items-center justify-center gap-4 pt-2">
              <Link href="/register" className="btn-navix-primary px-6 py-3 text-sm">
                <span>Book a demo</span>
                <span className="w-5 h-5 rounded-md bg-sky-500 text-white flex items-center justify-center ml-2 text-xs font-bold">
                  ↗
                </span>
              </Link>
              <Link href="/institution/login" className="btn-navix-glass px-6 py-3 text-sm">
                <span>Sign in</span>
              </Link>
            </div>
          </div>

          {/* ================================================================ */}
          {/* THE CINEMATIC TRANSPORT STAGE WITH FLOATING GLASS CARDS          */}
          {/* ================================================================ */}
          <div className="mt-6 sm:mt-8 relative max-w-5xl mx-auto">
            {/* Cinematic Background Transport Visual on Highway Flyover */}
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-white/10 aspect-[16/9] sm:aspect-[21/10] bg-[#041424]">
              <Image
                src="/brand/hero-transit.jpg"
                alt="Transora modern institutional fleet transit on highway flyover at twilight"
                fill
                priority
                className="object-cover object-center opacity-85"
              />

              {/* Seamless atmospheric twilight gradient vignette */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#030F1C] via-transparent to-transparent opacity-90" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#030F1C]/60 via-transparent to-[#030F1C]/60" />

              {/* Highway speed light streaks overlay */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none opacity-40"
                viewBox="0 0 1000 500"
                fill="none"
              >
                <path
                  d="M -100 450 Q 400 380 1100 420"
                  stroke="url(#speedLightGrad)"
                  strokeWidth="3"
                />
                <path
                  d="M -50 480 Q 450 410 1150 450"
                  stroke="#38BDF8"
                  strokeWidth="2"
                  strokeDasharray="12 18"
                  className="animate-dash-move"
                />
                <defs>
                  <linearGradient id="speedLightGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
                    <stop offset="50%" stopColor="#38BDF8" stopOpacity="1" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* FLOATING FROSTED GLASS CARD 1 (Left: "Offer Status" -> "Route 08 Status") */}
            <div className="absolute -bottom-6 sm:bottom-16 left-2 sm:left-6 z-20 glass-navix rounded-2xl p-4 sm:p-5 w-60 sm:w-68 shadow-2xl text-left animate-float-gentle">
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-white/10">
                <div className="w-5 h-5 rounded bg-sky-500/20 text-sky-400 flex items-center justify-center">
                  <Navigation className="w-3 h-3" />
                </div>
                <span className="text-xs font-semibold text-white tracking-wide">
                  Route 08 Status
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2.5 text-slate-100 font-medium">
                  <span className="w-4 h-4 rounded-full bg-white text-slate-950 flex items-center justify-center text-[10px] font-black shrink-0">
                    ✓
                  </span>
                  <span>Pre-trip HUD verified</span>
                </div>

                <div className="flex items-center gap-2.5 text-slate-100 font-medium">
                  <span className="w-4 h-4 rounded-full bg-white text-slate-950 flex items-center justify-center text-[10px] font-black shrink-0">
                    ✓
                  </span>
                  <span>Attendant offline check-in</span>
                </div>

                <div className="flex items-center gap-2.5 text-slate-300 font-medium">
                  <span className="w-4 h-4 rounded-full border border-sky-400 bg-sky-400/20 flex items-center justify-center shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                  </span>
                  <span>{boardedCount} Students onboard</span>
                </div>

                <div className="flex items-center gap-2.5 text-slate-400">
                  <span className="w-4 h-4 rounded-full border border-slate-500 shrink-0" />
                  <span>1km Parent proximity chime</span>
                </div>

                <div className="flex items-center gap-2.5 text-slate-400">
                  <span className="w-4 h-4 rounded-full border border-slate-500 shrink-0" />
                  <span>Campus gate reconciliation</span>
                </div>
              </div>
            </div>

            {/* FLOATING PILL 2 (Center: Floating directly above the vehicle on the bridge) */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
              <div className="glass-navix-pill px-4 py-2 rounded-full text-xs font-medium text-white shadow-2xl flex items-center gap-2.5 backdrop-blur-xl">
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500" />
                </span>
                <span>Live En Route • {simSpeed} km/h</span>
                <span className="text-white/40">|</span>
                <span className="text-sky-300">Stop 3 Approaching</span>
              </div>
            </div>

            {/* FLOATING FROSTED GLASS CARD 3 (Right: Exact Navix Stat Card "$4,500" -> "100%") */}
            <div className="absolute -bottom-6 sm:bottom-16 right-2 sm:right-6 z-20 glass-navix rounded-2xl p-4 sm:p-5 w-52 sm:w-60 shadow-2xl text-left animate-float-delayed">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-2">
                <span className="w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center text-[10px] font-black shrink-0">
                  ✓
                </span>
                <span>Headcount Reconciled</span>
              </div>

              <div className="text-3xl sm:text-4xl font-bold text-white tracking-tight my-2">
                100%
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                <span>Due arrival</span>
                <span className="text-white font-medium">07:55 AM</span>
              </div>

              <div className="mt-2 text-[10px] font-mono text-slate-500 text-right">
                TR-849201
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. TRUSTED INSTITUTIONAL METRICS                                     */}
      {/* ==================================================================== */}
      <section className="py-16 bg-[#030F1C] border-y border-white/[0.08] relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                &lt; 300<span className="text-sky-400 text-xl font-normal">ms</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                Live GPS AIS-140 Latency
              </p>
            </div>

            <div>
              <div className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                100<span className="text-emerald-400 text-xl font-normal">%</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                DPDP Act 2023 Child Privacy
              </p>
            </div>

            <div>
              <div className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                &gt; 5 <span className="text-sky-400 text-xl font-normal">km/h</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                Zero-Touch Driver HUD Lockout
              </p>
            </div>

            <div>
              <div className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                99.98<span className="text-emerald-400 text-xl font-normal">%</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                TOCC Fleet Telematics Uptime
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 4. THE 5-STAGE COMMUTE SHIELD                                        */}
      {/* ==================================================================== */}
      <section id="safety-journey" className="py-24 lg:py-32 bg-navix-deep relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <span className="text-xs font-semibold text-sky-400 uppercase tracking-widest">
              FAIL-SAFE COMMUTE PIPELINE
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight">
              The 5-Stage Commute Shield
            </h2>
            <p className="text-slate-300 text-base leading-relaxed">
              Every campus transit run is governed by a strictly audited, tamper-proof digital pipeline.
              From morning departure to campus gate arrival, every student is accounted for.
            </p>
          </div>

          {/* Interactive Steps Switcher */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-12">
            {journeyStages.map((stage, idx) => (
              <button
                key={stage.id}
                type="button"
                onClick={() => setStoryStep(idx)}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  storyStep === idx
                    ? 'bg-white text-slate-950 font-semibold shadow-lg'
                    : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1] hover:text-white border border-white/[0.1]'
                }`}
              >
                {stage.phase} • {stage.title.split('&')[0]}
              </button>
            ))}
          </div>

          {/* Active Stage Card */}
          <div className="glass-navix rounded-3xl p-8 sm:p-12 max-w-4xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4 text-left">
                <span className="text-xs font-mono font-bold text-sky-400">
                  {journeyStages[storyStep].phase}
                </span>
                <h3 className="text-2xl font-bold text-white tracking-tight">
                  {journeyStages[storyStep].title}
                </h3>
                <p className="text-sm text-sky-300 font-medium">
                  {journeyStages[storyStep].subtitle}
                </p>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {journeyStages[storyStep].description}
                </p>
                <div className="pt-2">
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{journeyStages[storyStep].metric}</span>
                  </span>
                </div>
              </div>

              {/* Stage Visual Simulation */}
              <div className="rounded-2xl bg-[#041424] border border-white/10 p-6 space-y-4 text-left">
                <div className="flex items-center justify-between pb-3 border-b border-white/10 text-xs font-medium text-slate-300">
                  <span>TELEMETRY ENFORCEMENT</span>
                  <span className="text-emerald-400">● LIVE</span>
                </div>

                {storyStep === 0 && (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04]">
                      <span className="text-slate-300">Crew Biometric Authentication</span>
                      <span className="text-emerald-400 font-bold">✓ Signed Off</span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04]">
                      <span className="text-slate-300">14-Point Vehicle Safety Checklist</span>
                      <span className="text-emerald-400 font-bold">✓ 100% Passed</span>
                    </div>
                  </div>
                )}

                {storyStep === 1 && (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                      <div className="font-bold text-emerald-400">Offline SQLite Roster Active</div>
                      <div className="text-slate-300 mt-1">Zero cellular dead zone dependency. Instant sync upon reconnect.</div>
                    </div>
                    <div className="flex items-center justify-between text-slate-300 p-2 bg-white/[0.02] rounded">
                      <span>Rohan M. (Grade 5)</span>
                      <span className="text-emerald-400 font-mono">07:18 AM ✓</span>
                    </div>
                  </div>
                )}

                {storyStep === 2 && (
                  <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/20 text-center space-y-2">
                    <Lock className="w-6 h-6 text-sky-400 mx-auto" />
                    <div className="text-sm font-bold text-white">Touch Input Locked &gt; 5 km/h</div>
                    <div className="text-xs text-slate-400">Screen lock prevents distracted driver interactions.</div>
                  </div>
                )}

                {storyStep === 3 && (
                  <div className="space-y-2 text-center">
                    <div className="text-xs text-slate-400">Guardian Verification Passcode</div>
                    <div className="text-2xl font-mono font-bold text-white py-2 tracking-[0.25em] bg-black/40 rounded-xl">
                      8 4 9 2
                    </div>
                    <div className="text-[11px] text-slate-400">Single-use PIN • 3 attempts max</div>
                  </div>
                )}

                {storyStep === 4 && (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 text-emerald-300">
                      <span>Gate Headcount Check:</span>
                      <span className="font-bold">32 / 32 Accounted</span>
                    </div>
                    <div className="text-slate-400">Automated classroom roster reconciliation complete.</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 5. TOCC OPERATIONS RADAR                                             */}
      {/* ==================================================================== */}
      <section id="radar-dispatch" className="py-24 lg:py-32 bg-[#030F1C] relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 text-left">
            <div className="space-y-3">
              <span className="text-xs font-semibold text-sky-400 uppercase tracking-widest">
                REAL-TIME TELEMETRY
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                Operations Radar &amp; Flight Deck
              </h2>
              <p className="text-slate-400 text-sm max-w-xl">
                Simulated live dispatch room for transport directors. Select any vehicle to inspect coordinates,
                passenger rosters, and speed lock enforcement.
              </p>
            </div>

            <Link
              href="/institution/dashboard"
              className="btn-navix-primary px-4 py-2 text-xs font-semibold self-start md:self-auto"
            >
              <span>Launch Full TOCC Dashboard</span>
              <span className="w-5 h-5 rounded-md bg-sky-500 text-white flex items-center justify-center ml-2 text-[10px]">
                ↗
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Vehicle Selector */}
            <div className="lg:col-span-4 space-y-3 text-left">
              {(Object.keys(busesData) as Array<keyof typeof busesData>).map((busKey) => {
                const b = busesData[busKey];
                const isSelected = selectedBusId === busKey;
                return (
                  <div
                    key={busKey}
                    onClick={() => setSelectedBusId(busKey)}
                    className={`p-4 rounded-2xl cursor-pointer border transition-all ${
                      isSelected
                        ? 'bg-white/[0.08] border-white/30 shadow-xl'
                        : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Bus className={`w-4 h-4 ${isSelected ? 'text-sky-400' : 'text-slate-400'}`} />
                        <span className="font-mono font-bold text-sm text-white">{busKey}</span>
                      </div>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${b.statusColor}`}>
                        {b.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 font-medium mt-2">{b.route}</div>
                    <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>Speed: {b.speed} km/h</span>
                      <span>Pax: {b.students}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Selected Vehicle Deep Telemetry */}
            <div className="lg:col-span-8">
              <div className="glass-navix rounded-3xl p-6 sm:p-8 text-left space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
                  <div>
                    <div className="text-2xl font-bold text-white flex items-center gap-3">
                      <span>{selectedBusId}</span>
                      <span className="text-xs font-mono font-normal px-2.5 py-1 rounded bg-white/[0.06] text-slate-300">
                        {busesData[selectedBusId].plate}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {busesData[selectedBusId].route}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-mono text-slate-400">GPS TELEMETRY</div>
                    <div className="text-xs font-mono text-emerald-400">
                      {busesData[selectedBusId].telemetry}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
                  <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <div className="text-[10px] uppercase text-slate-400">Driver</div>
                    <div className="text-sm font-bold text-white mt-1">
                      {busesData[selectedBusId].driver}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <div className="text-[10px] uppercase text-slate-400">Attendant</div>
                    <div className="text-sm font-bold text-white mt-1">
                      {busesData[selectedBusId].attendant}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <div className="text-[10px] uppercase text-slate-400">Next Waypoint</div>
                    <div className="text-sm font-bold text-sky-400 mt-1 truncate">
                      {busesData[selectedBusId].nextStop}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <div className="text-[10px] uppercase text-slate-400">ETA</div>
                    <div className="text-sm font-bold text-white mt-1">
                      {busesData[selectedBusId].eta}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-[#020A13] border border-white/[0.08] p-4 font-mono text-xs space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.08] text-[11px] text-slate-400">
                    <span>TELEMETRY EVENT STREAM</span>
                    <span className="text-emerald-400">● 5Hz ACTIVE</span>
                  </div>
                  <div className="text-slate-400 space-y-1 text-[11px]">
                    <div>
                      <span className="text-slate-600">[07:22:15]</span>{' '}
                      <span className="text-white font-bold">{selectedBusId}</span>: Geofence ring breached at Sector 4 Waypoint.
                    </div>
                    <div>
                      <span className="text-slate-600">[07:22:19]</span>{' '}
                      <span className="text-white font-bold">{selectedBusId}</span>: Attendant logged RFID verification for boarding students.
                    </div>
                    <div>
                      <span className="text-slate-600">[07:22:22]</span>{' '}
                      <span className="text-emerald-400">NOTIFICATION</span>: WhatsApp alert broadcast to guardian devices.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 6. SPREADSHEET INGESTION ENGINE                                      */}
      {/* ==================================================================== */}
      <section id="spreadsheet" className="py-24 lg:py-32 bg-navix-deep relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center text-left">
            <div className="lg:col-span-6 space-y-6">
              <span className="text-xs font-semibold text-sky-400 uppercase tracking-widest">
                ZERO MANUAL SETUP
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                Upload Your Raw Spreadsheet.<br />We Auto-Cluster Your Routes.
              </h2>
              <p className="text-slate-300 text-base leading-relaxed">
                Ingest existing Excel student rosters in seconds. Transora normalizes phone numbers,
                auto-clusters morning and afternoon stops, and builds driver manifests automatically.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Independent morning pickup and afternoon drop stop assignments</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Automated Indian phone number validation (+91 normalization)</span>
                </div>
              </div>

              <div className="pt-4">
                <Link
                  href="/institution/data-center"
                  className="btn-navix-primary px-5 py-2.5 text-xs font-semibold"
                >
                  <span>Open Institutional Data Center</span>
                  <span className="w-5 h-5 rounded-md bg-sky-500 text-white flex items-center justify-center ml-2 text-[10px]">
                    ↗
                  </span>
                </Link>
              </div>
            </div>

            {/* Interactive Spreadsheet Demo */}
            <div className="lg:col-span-6">
              <div className="glass-navix rounded-3xl p-6 sm:p-8">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                    <span className="text-xs font-mono font-bold text-white">
                      students_roster_2026.xlsx
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSheetParsed(!sheetParsed)}
                    className="btn-navix-primary px-3 py-1.5 text-xs font-semibold"
                  >
                    <span>{sheetParsed ? 'Reset Preview' : 'Parse & Auto-Cluster'}</span>
                  </button>
                </div>

                <div className="mt-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-[#020A13]">
                  <table className="w-full text-left text-xs font-mono">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-slate-400">
                        <th className="px-3 py-2.5 font-semibold text-slate-300">Student</th>
                        <th className="px-3 py-2.5 font-semibold text-slate-300">Class</th>
                        <th className="px-3 py-2.5 font-semibold text-slate-300">Morning Stop</th>
                        <th className="px-3 py-2.5 font-semibold text-slate-300">Route</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04] text-slate-300">
                      <tr>
                        <td className="px-3 py-2.5 font-sans font-medium text-white whitespace-nowrap">Aarav Sharma</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">Grade 5-B</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">Greenwood Heights</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {sheetParsed ? (
                            <span className="text-emerald-400 font-bold">✓ Bus 08</span>
                          ) : (
                            <span className="text-slate-500">Unassigned</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 font-sans font-medium text-white whitespace-nowrap">Diya Patel</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">Grade 8-A</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">Metro Flyover</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {sheetParsed ? (
                            <span className="text-emerald-400 font-bold">✓ Bus 08</span>
                          ) : (
                            <span className="text-slate-500">Unassigned</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 font-sans font-medium text-white whitespace-nowrap">Rohan Iyer</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">Grade 11-C</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">East Gate Suburb</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {sheetParsed ? (
                            <span className="text-emerald-400 font-bold">✓ Bus 14</span>
                          ) : (
                            <span className="text-slate-500">Unassigned</span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {sheetParsed && (
                  <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center justify-between">
                    <span>✓ 342 Records Parsed • 4 Routes Optimized</span>
                    <span className="font-bold uppercase text-[10px]">Ready</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 7. FIVE STAKEHOLDERS, ONE PLATFORM                                   */}
      {/* ==================================================================== */}
      <section id="stakeholders" className="py-24 lg:py-32 bg-[#030F1C] relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <span className="text-xs font-semibold text-sky-400 uppercase tracking-widest">
              UNIFIED ECOSYSTEM
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Purpose-Built For All 5 Transportation Roles
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
            {[
              { id: 'command', label: 'Command (Administration)' },
              { id: 'guardian', label: 'Guardian (Parents)' },
              { id: 'driver', label: 'Driver (Zero-Touch HUD)' },
              { id: 'attendant', label: 'Attendant (Offline Boarding)' },
              { id: 'contractor', label: 'Contractor (Fleet Partner)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveStakeholder(tab.id as typeof activeStakeholder)}
                className={`px-4 py-2.5 rounded-full text-xs font-medium transition-all ${
                  activeStakeholder === tab.id
                    ? 'bg-white text-slate-950 font-semibold shadow-lg'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white border border-white/[0.08]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="glass-navix rounded-3xl p-8 sm:p-12 max-w-4xl mx-auto text-left">
            {activeStakeholder === 'command' && (
              <div className="space-y-4">
                <span className="text-xs font-mono font-bold text-sky-400 uppercase">TRANSORA COMMAND</span>
                <h3 className="text-2xl font-bold text-white">Institutional Governance Suite</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  For Principals and Transport Directors. Real-time fleet oversight, compliance logs, route delay heatmaps, and audit-grade headcount reconciliation.
                </p>
              </div>
            )}

            {activeStakeholder === 'guardian' && (
              <div className="space-y-4">
                <span className="text-xs font-mono font-bold text-sky-400 uppercase">TRANSORA GUARDIAN</span>
                <h3 className="text-2xl font-bold text-white">Peace of Mind For Every Parent</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Real-time arrival radar only when child is on board, 1km proximity buzz, single-use handover PIN, and driver emergency contacts.
                </p>
              </div>
            )}

            {activeStakeholder === 'driver' && (
              <div className="space-y-4">
                <span className="text-xs font-mono font-bold text-sky-400 uppercase">TRANSORA DRIVER</span>
                <h3 className="text-2xl font-bold text-white">Zero-Touch Cockpit HUD</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  High-contrast navigation HUD with automated touchscreen lockout above 5 km/h to eliminate distracted driving.
                </p>
              </div>
            )}

            {activeStakeholder === 'attendant' && (
              <div className="space-y-4">
                <span className="text-xs font-mono font-bold text-sky-400 uppercase">TRANSORA ATTENDANT</span>
                <h3 className="text-2xl font-bold text-white">One-Tap Offline Boarding</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Conductor app with offline SQLite sync, RFID badge tap, and single-use PIN verification before releasing children.
                </p>
              </div>
            )}

            {activeStakeholder === 'contractor' && (
              <div className="space-y-4">
                <span className="text-xs font-mono font-bold text-sky-400 uppercase">TRANSORA FLEET</span>
                <h3 className="text-2xl font-bold text-white">Multi-School Contractor Dispatch</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Fleet partners manage vehicles and drivers across multiple institutions without compromising student privacy.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 8. FOOTER (Matching Navix Style with Transora Brand)                 */}
      {/* ==================================================================== */}
      <footer className="bg-[#020A13] border-t border-white/[0.08] py-16 text-slate-400 text-xs text-left">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-10 border-b border-white/[0.08]">
            <TransoraLogo variant="full" size="lg" showTagline={true} />
            <div className="flex items-center gap-6">
              <span className="text-slate-300 font-mono text-xs">● All Systems Operational</span>
              <Link
                href="/register"
                className="btn-navix-primary px-4 py-2 text-xs font-semibold"
              >
                <span>Register Campus</span>
                <span className="w-4 h-4 rounded bg-sky-500 text-white flex items-center justify-center ml-2 text-[9px]">
                  ↗
                </span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
            <div className="space-y-3">
              <div className="font-semibold text-white">Platform</div>
              <ul className="space-y-2">
                <li><a href="#hero" className="hover:text-white">Product Overview</a></li>
                <li><a href="#safety-journey" className="hover:text-white">5-Stage Commute Shield</a></li>
                <li><a href="#radar-dispatch" className="hover:text-white">Operations Radar</a></li>
                <li><a href="#spreadsheet" className="hover:text-white">Data Center Import</a></li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="font-semibold text-white">Stakeholders</div>
              <ul className="space-y-2">
                <li><Link href="/register/school" className="hover:text-white">K-12 Schools</Link></li>
                <li><Link href="/register/college" className="hover:text-white">Colleges &amp; Universities</Link></li>
                <li><Link href="/register" className="hover:text-white">Fleet Contractors</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="font-semibold text-white">Portals</div>
              <ul className="space-y-2">
                <li><Link href="/institution/login" className="hover:text-white">Command Center Sign In</Link></li>
                <li><Link href="/institution/dashboard" className="hover:text-white">Live Flight Room</Link></li>
                <li><Link href="/admin/review-queue" className="hover:text-white">Transora Ops Verification</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="font-semibold text-white">Compliance</div>
              <ul className="space-y-2">
                <li className="text-slate-300">DPDP Act 2023 Compliant</li>
                <li className="text-slate-300">AIS-140 GPS Telematics</li>
                <li className="text-slate-300">Multi-Tenant PostgreSQL RLS</li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
            <div>
              &copy; {new Date().getFullYear()} {BRAND.legalEntity} All rights reserved.
            </div>
            <div className="flex items-center gap-4">
              <span>Privacy Policy</span>
              <span>•</span>
              <span>Terms of Telematics Service</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
