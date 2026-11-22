'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Smartphone,
  Download,
  Shield,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  AlertCircle,
  Cpu,
  Lock,
  Compass,
  FileCheck2,
  Clock,
  QrCode,
  ExternalLink,
  ChevronRight,
  Info
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';
import { TransoraLogo } from '@/components/brand/TransoraLogo';

export default function DownloadAppPage() {
  const [downloadStarted, setDownloadStarted] = useState(false);

  const handleDownload = () => {
    setDownloadStarted(true);
    // Trigger download of demo APK / bundle
    const link = document.createElement('a');
    link.href = BRAND.apkDownloadUrl;
    link.download = `${BRAND.name.toLowerCase()}-transport-v1.0.apk`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-[#070A13]/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3 group">
            <TransoraLogo variant="horizontal" size="sm" />
          </Link>
          <div className="flex items-center space-x-3">
            <Link
              href="/institution/login"
              className="text-xs text-slate-300 hover:text-white px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] transition"
            >
              Institution Portal Login
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-12 w-full">
        {/* Title */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs font-semibold text-amber-400">
            <Smartphone className="w-3.5 h-3.5 text-amber-400" />
            <span>Native Mobile Platform Ecosystem</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Download {BRAND.name} Mobile Apps
          </h1>
          <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
            High-resilience, battery-optimized mobile clients engineered for School Bus Drivers, Trip Attendants, and Commuter Parents — connected live with the Transport Operations Control Centre.
          </p>
        </div>

        {/* Primary Download Cards (Staff Mode vs Parent Mode) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Card 1: Driver & Attendant Fleet Edition */}
          <div className="p-8 rounded-3xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 transition space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-lg">
                  <Smartphone className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold uppercase">
                  Staff &bull; Drivers &bull; Attendants
                </span>
              </div>

              <div>
                <h3 className="text-xl font-bold text-white">Driver &amp; Attendant Console</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Headless telemetry beacon with speed-gated HUD (&gt;5 km/h touch lockout), one-tap passenger boarding checklists, and single-use 4-digit handover PIN verification.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>Package Version:</span>
                  <span className="font-mono text-white font-bold">{BRAND.apkVersion}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>Target OS:</span>
                  <span className="text-slate-300">Android 9.0+ (ARM64 / Universal)</span>
                </div>
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>Offline Telemetry:</span>
                  <span className="text-emerald-400 font-medium">SQLite Encrypted Buffer</span>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>4-digit daily shift PIN authentication.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>Speed-locked display — zero distraction while driving.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>Operates with screen turned off to save device battery.</span>
                </li>
              </ul>
            </div>

            <div className="pt-4 space-y-2">
              <button
                onClick={handleDownload}
                className="w-full py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-amber-500/20"
              >
                <Download className="w-4 h-4 text-slate-950" />
                <span>Download Driver APK (Universal)</span>
              </button>
              <p className="text-[10px] text-center text-slate-500">
                For school-managed dashboard tablets and staff Android devices.
              </p>
            </div>
          </div>

          {/* Card 2: Parent & Guardian Companion */}
          <div className="p-8 rounded-3xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 transition space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-lg">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold uppercase">
                  Parents &bull; Guardians
                </span>
              </div>

              <div>
                <h3 className="text-xl font-bold text-white">Parent &amp; Guardian Companion</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Real-time bus tracking radar with 1 km arrival notifications, boarding confirmations, morning/afternoon absence logger, and temporary pickup authorization.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>Authentication:</span>
                  <span className="text-slate-300">OTP via Registered Mobile Number</span>
                </div>
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>Arrival Alerts:</span>
                  <span className="text-emerald-400 font-medium">Automatic 1 km Geofence Ring</span>
                </div>
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>Data Protection:</span>
                  <span className="text-amber-400 font-medium">DPDP Act 2023 Child Privacy</span>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Real-time bus location map with smooth ETA countdown.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Instant push alerts on child boarding &amp; drop-off.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Generate time-bound 4-digit Handover PINs for relatives.</span>
                </li>
              </ul>
            </div>

            <div className="pt-4 space-y-2">
              <button
                onClick={handleDownload}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 transition"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                <span>Download Parent Companion App (APK)</span>
              </button>
              <p className="text-[10px] text-center text-slate-500">
                Also coming soon to Google Play Store and Apple TestFlight.
              </p>
            </div>
          </div>
        </div>

        {/* Download Started Notice */}
        {downloadStarted && (
          <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-800/40 text-emerald-200 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Download initiated. Follow the Android installation guide below to install on your mobile device.</span>
            </div>
            <button onClick={() => setDownloadStarted(false)} className="text-slate-400 hover:text-white">
              ✕
            </button>
          </div>
        )}

        {/* Installation Instructions */}
        <div className="p-8 rounded-3xl bg-slate-900 border border-slate-800 space-y-6">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <Info className="w-5 h-5 text-amber-400" />
            <span>How to Install on Android Mobile Devices</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-300">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2">
              <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center text-xs">
                1
              </span>
              <h4 className="font-bold text-white">Download the APK</h4>
              <p className="text-slate-400 leading-relaxed">
                Click the download button above on your Android phone or dashboard tablet. The file will save to your Downloads folder.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2">
              <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center text-xs">
                2
              </span>
              <h4 className="font-bold text-white">Allow Unknown Sources</h4>
              <p className="text-slate-400 leading-relaxed">
                If prompted by Android Security, tap Settings and enable "Allow from this source" for your browser to permit enterprise sideloading.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2">
              <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center text-xs">
                3
              </span>
              <h4 className="font-bold text-white">Launch &amp; Enter PIN</h4>
              <p className="text-slate-400 leading-relaxed">
                Open the application, grant "Background Location" permission, and sign in with your institution's 4-digit shift PIN or mobile OTP.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Link */}
        <div className="text-center text-xs text-slate-500 pt-4">
          <Link href="/" className="hover:text-slate-300 transition">
            ← Return to {BRAND.name} Homepage
          </Link>
        </div>
      </main>
    </div>
  );
}
