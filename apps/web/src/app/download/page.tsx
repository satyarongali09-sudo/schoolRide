'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Smartphone,
  Download,
  ShieldCheck,
  CheckCircle2,
  Info,
  ExternalLink,
  MonitorDown,
  RefreshCw,
  LayoutDashboard,
  ArrowLeft,
  X,
  AlertCircle,
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';
import { SchoolRideLogo } from '@/components/brand/SchoolRideLogo';
import { TopReleaseBar } from '@/components/layout/TopReleaseBar';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export default function DownloadAppPage() {
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [customApkUrl, setCustomApkUrl] = useState(BRAND.apkDownloadUrl);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaInstalled, setPwaInstalled] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('schoolride_org_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.apkDownloadUrl) setCustomApkUrl(parsed.apkDownloadUrl);
      }
    } catch {
      // Ignore
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setPwaInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setPwaInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setDownloadNotice(
        'To install SCHOOLRIDE Dashboard as a desktop/tablet app: click the Install icon in your browser address bar (Chrome / Edge -> "Install SCHOOLRIDE Control Centre") or use "Add to Home Screen" on mobile.'
      );
    }
  };

  const handleApkDownload = (edition: 'driver' | 'parent') => {
    const targetUrl = customApkUrl
      ? customApkUrl
      : `/api/v1/android/download?edition=${edition}`;

    const link = document.createElement('a');
    link.href = targetUrl;
    link.rel = 'noopener noreferrer';
    if (customApkUrl) {
      link.target = '_blank';
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadNotice(
      customApkUrl
        ? `Downloading ${edition === 'driver' ? 'Driver & Attendant' : 'Parent Companion'} APK (${BRAND.apkVersion}). Follow the 3-step Android guide below after download.`
        : `Started ${edition === 'driver' ? 'Driver & Attendant' : 'Parent Companion'} Android download (${BRAND.apkVersion}). On local builds this streams SchoolRide-Android-QA.apk directly; on cloud deployments without NEXT_PUBLIC_APK_DOWNLOAD_URL it downloads SchoolRide-Android-Setup-Guide.md.`
    );
  };

  return (
    <div className="min-h-screen bg-[var(--sr-bg)] text-[var(--sr-text-primary)] flex flex-col font-sans selection:bg-amber-200 selection:text-amber-950">
      <TopReleaseBar variant="public" />

      <header className="border-b border-[var(--sr-border)] bg-[var(--sr-surface)]/92 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center space-x-3 group">
            <SchoolRideLogo variant="horizontal" size="sm" theme="light" />
          </Link>
          <div className="flex items-center space-x-3">
            <Link
              href="/updates"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
              <span>Updates ({BRAND.apkVersion})</span>
            </Link>
            <Link
              href="/institution/dashboard"
              prefetch={false}
              className="btn-amber-primary px-4 py-2 text-xs font-bold gap-1.5"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>School Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10 w-full">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
            <Smartphone className="w-3.5 h-3.5 text-amber-600" />
            <span>Installation &amp; Release Suite &bull; {BRAND.apkVersion}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-950 tracking-tight leading-tight">
            Install {BRAND.name} Apps
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Install the Web Control Centre directly onto campus computers as a standalone desktop app (PWA), or deploy the Android clients for Drivers, Attendants, and Parents.
          </p>
        </div>

        <div className="p-6 sm:p-8 rounded-3xl bg-slate-950 text-white shadow-elevated-light flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
              <MonitorDown className="w-3.5 h-3.5" />
              <span>Web Desktop &amp; Tablet App (PWA)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              Install School Dashboard (TOCC) on Windows, macOS &amp; Tablets
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Runs in its own standalone window with zero browser clutter, instant launch from desktop/dock, and live access to the 6-Sheet Data Hub and GIS Route Builder.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={handleInstallPwa}
              className="btn-amber-primary px-6 py-3 text-xs font-bold gap-2 cursor-pointer"
            >
              <MonitorDown className="w-4 h-4" />
              <span>{pwaInstalled ? 'Dashboard App Installed' : 'Install Dashboard App'}</span>
            </button>
            <Link
              href="/institution/dashboard"
              prefetch={false}
              className="px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white border border-white/20 text-xs font-semibold text-center transition"
            >
              Open Web Dashboard &rarr;
            </Link>
          </div>
        </div>

        {downloadNotice && (
          <div
            className={`p-4 rounded-2xl text-xs flex items-start justify-between gap-3 border ${
              customApkUrl || pwaInstalled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {customApkUrl ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{downloadNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setDownloadNotice(null)}
              aria-label="Dismiss notice"
              className="text-slate-500 hover:text-slate-900 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div id="android-install" className="grid grid-cols-1 md:grid-cols-2 gap-8 scroll-mt-24">
          <div className="p-8 rounded-3xl bg-white border border-slate-200/90 shadow-card-light hover:border-amber-400 transition space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Smartphone className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold uppercase">
                  Staff &bull; Drivers &bull; Attendants
                </span>
              </div>

              <div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  Driver &amp; Attendant Console
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Headless telemetry beacon with speed-gated HUD (&gt;15 km/h touch lockout), one-tap passenger boarding checklists, and single-use 4-digit handover PIN verification.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Package Version:</span>
                  <span className="font-mono text-slate-900 font-bold">{BRAND.apkVersion}</span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Target OS:</span>
                  <span className="text-slate-700 font-medium">
                    Android 9.0+ (ARM64 / Universal)
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Offline Telemetry:</span>
                  <span className="text-emerald-700 font-bold">SQLite Encrypted Buffer</span>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-slate-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>4-digit daily shift PIN authentication.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Speed-locked display — zero distraction while driving.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Operates reliably in low-network zones via SQLite queue.</span>
                </li>
              </ul>
            </div>

            <div className="pt-4 space-y-2">
              <button
                type="button"
                onClick={() => handleApkDownload('driver')}
                className="btn-amber-primary w-full py-3.5 px-4 text-xs font-bold gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-slate-950" />
                <span>
                  {`Download Driver APK (${BRAND.apkVersion})`}
                </span>
              </button>
              <a
                href="/api/v1/android/download?edition=driver&format=setup"
                download="SchoolRide-Android-Setup-Guide.md"
                className="block text-center text-[11px] font-bold text-amber-700 hover:underline pt-1"
              >
                Download Android Setup Guide (.md)
              </a>
              <p className="text-[10px] text-center text-slate-500 font-medium">
                For school-managed dashboard tablets and staff Android devices.
              </p>
            </div>
          </div>

          <div className="p-8 rounded-3xl bg-white border border-slate-200/90 shadow-card-light hover:border-emerald-400 transition space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase">
                  Parents &bull; Guardians
                </span>
              </div>

              <div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  Parent &amp; Guardian Companion
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Real-time bus tracking radar with 1 km arrival notifications, boarding confirmations, morning/afternoon absence logger, and temporary pickup authorization.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Authentication:</span>
                  <span className="text-slate-700 font-medium">
                    OTP via Registered Mobile Number
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Arrival Alerts:</span>
                  <span className="text-emerald-700 font-bold">Automatic 1 km Geofence Ring</span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Data Protection:</span>
                  <span className="text-amber-700 font-bold">DPDP Act 2023 Child Privacy</span>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-slate-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Real-time bus location map with smooth ETA countdown.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Instant push alerts on child boarding &amp; drop-off.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Generate time-bound 4-digit Handover PINs for relatives.</span>
                </li>
              </ul>
            </div>

            <div className="pt-4 space-y-2">
              <button
                type="button"
                onClick={() => handleApkDownload('parent')}
                className="btn-navy-secondary w-full py-3.5 px-4 text-xs font-bold gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-white" />
                <span>
                  {`Download Parent App APK (${BRAND.apkVersion})`}
                </span>
              </button>
              <a
                href="/api/v1/android/download?edition=parent&format=setup"
                download="SchoolRide-Android-Setup-Guide.md"
                className="block text-center text-[11px] font-bold text-emerald-700 hover:underline pt-1"
              >
                Download Android Setup Guide (.md)
              </a>
              <p className="text-[10px] text-center text-slate-500 font-medium">
                Link your EAS build or GitHub Releases APK URL via settings or Vercel env.
              </p>
            </div>
          </div>
        </div>

        {/* Mobile App Pairing & Demo Credentials */}
        <div className="p-8 rounded-3xl bg-[var(--sr-surface)] border border-[var(--sr-border)] shadow-card-light space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#FEF6DF] text-[#9A6E04] border border-[#F3CF7A] text-[11px] font-bold mb-2">
                <span>Mobile App &harr; Web Pairing</span>
              </div>
              <h2 className="text-xl font-extrabold text-slate-950">
                App Pairing &amp; Demo Credentials ({BRAND.androidPackage})
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Sign into the SCHOOLRIDE Android app with the preset campus accounts below and claim children using their SRT registration token generated in the 6-Sheet Data Hub.
              </p>
            </div>
            <Link
              href="/institution/data-center"
              prefetch={false}
              className="btn-amber-primary px-4 py-2 text-xs font-bold shrink-0"
            >
              Load App Demo Pack &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {BRAND.demoCredentials.map((cred) => {
              const cardStyle =
                cred.role === 'DRIVER'
                  ? 'bg-[#FEF6DF]/70 border-[#F3CF7A]'
                  : cred.role === 'ATTENDANT'
                  ? 'bg-[#EAF7F1]/70 border-[#B2E1CE]'
                  : 'bg-[#EDF4FC]/70 border-[#BDDAF7]';
              const titleColor =
                cred.role === 'DRIVER'
                  ? 'text-[#9A6E04]'
                  : cred.role === 'ATTENDANT'
                  ? 'text-[#1D7A59]'
                  : 'text-[#2F6CB0]';
              return (
                <div key={cred.role} className={`p-4 rounded-2xl border space-y-1.5 ${cardStyle}`}>
                  <div className={`font-bold uppercase tracking-wider text-[10px] ${titleColor}`}>
                    {cred.title}
                  </div>
                  <div className="font-mono font-bold text-slate-900">{cred.email}</div>
                  <div className="text-slate-600">
                    Password: <span className="font-mono font-semibold text-slate-800">SchoolRide@2026</span>
                    {cred.shiftPin !== '—' && (
                      <span>
                        {' '}
                        &bull; Shift PIN:{' '}
                        <span className="font-mono font-bold text-slate-900">{cred.shiftPin}</span>
                      </span>
                    )}
                  </div>
                  <div className="text-slate-500 text-[11px]">{cred.assignment}</div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--sr-border)] text-[11px] text-slate-600">
            <span>
              Supported Mobile App Languages:{' '}
              <strong className="text-slate-900">
                {BRAND.supportedLanguages.map((l) => `${l.label} (${l.code.toUpperCase()})`).join(' · ')}
              </strong>
            </span>
            <span>Default Shared Theme: <strong className="text-slate-900">Warm Pastel School-Safety</strong></span>
          </div>
        </div>

        <div className="p-8 rounded-3xl bg-[var(--sr-surface)] border border-[var(--sr-border)] shadow-card-light space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
              <Info className="w-5 h-5 text-amber-500" />
              <span>How to Install on Android Mobile Devices</span>
            </div>
            <Link
              href="/updates"
              className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1"
            >
              <span>View Changelog &amp; Release Notes</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-600">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <span className="w-7 h-7 rounded-xl bg-amber-500 text-slate-950 font-bold flex items-center justify-center text-xs">
                1
              </span>
              <h4 className="font-bold text-slate-900 text-sm">Download the APK</h4>
              <p className="text-slate-600 leading-relaxed">
                Tap the download button above on your Android phone or dashboard tablet. The signed APK saves to your Downloads folder.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <span className="w-7 h-7 rounded-xl bg-amber-500 text-slate-950 font-bold flex items-center justify-center text-xs">
                2
              </span>
              <h4 className="font-bold text-slate-900 text-sm">Allow Unknown Sources</h4>
              <p className="text-slate-600 leading-relaxed">
                If prompted by Android Security, open Settings and enable &quot;Allow from this source&quot; for your browser to permit enterprise sideloading.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <span className="w-7 h-7 rounded-xl bg-amber-500 text-slate-950 font-bold flex items-center justify-center text-xs">
                3
              </span>
              <h4 className="font-bold text-slate-900 text-sm">Launch &amp; Enter PIN</h4>
              <p className="text-slate-600 leading-relaxed">
                Open the app, grant &quot;Background Location&quot; permission, and sign in with your institution&apos;s 4-digit shift PIN or mobile OTP.
              </p>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-slate-500 pt-4 flex items-center justify-center gap-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to SchoolRide Homepage</span>
          </Link>
          <Link href="/updates" className="hover:text-amber-700 font-bold transition">
            Release Notes &rarr;
          </Link>
        </div>
      </main>
    </div>
  );
}
