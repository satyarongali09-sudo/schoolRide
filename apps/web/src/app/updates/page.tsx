'use client';

import React from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Download,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  FileSpreadsheet,
  Smartphone,
  LayoutDashboard,
  ExternalLink,
  Layers,
  GitBranch,
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';
import { SchoolRideLogo } from '@/components/brand/SchoolRideLogo';
import { TopReleaseBar } from '@/components/layout/TopReleaseBar';

export default function UpdatesPage() {
  const latest = BRAND.releases[0];

  const getBadgeStyle = (channel: 'STABLE' | 'RC' | 'PATCH') => {
    if (channel === 'STABLE') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (channel === 'RC') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="min-h-screen bg-[var(--sr-bg)] text-[var(--sr-text-primary)] flex flex-col font-sans selection:bg-amber-200 selection:text-amber-950">
      <TopReleaseBar variant="public" />

      <header className="border-b border-[var(--sr-border)] bg-[var(--sr-surface)]/92 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center space-x-3 group">
            <SchoolRideLogo variant="horizontal" size="sm" theme="light" />
          </Link>
          <div className="flex items-center space-x-3 text-xs font-bold">
            <Link
              href="/download"
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-slate-950 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition"
            >
              <Download className="w-3.5 h-3.5 text-amber-600" />
              <span>Install Apps</span>
            </Link>
            <Link
              href="/institution/dashboard"
              prefetch={false}
              className="btn-amber-primary px-4 py-2 text-xs font-bold gap-1.5"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Open Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full space-y-10">
        {/* Hero */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Platform Release Channel &bull; {latest.version}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
            {BRAND.name} Updates, Changelogs &amp; Installations
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
            Track every dashboard capability, spreadsheet engine improvement, Android fleet client build, and AIS-140 compliance update deployed to your campus control centre.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/download"
              className="btn-amber-primary px-5 py-2.5 text-xs font-bold gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Go to Installation Hub</span>
            </Link>
            <Link
              href="/institution/data-center"
              className="btn-outline-light px-5 py-2.5 text-xs font-bold gap-2"
            >
              <FileSpreadsheet className="w-4 h-4 text-amber-600" />
              <span>Open 6-Sheet Data Hub</span>
            </Link>
            {BRAND.githubRepoUrl && (
              <a
                href={`${BRAND.githubRepoUrl}/releases`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline-light px-5 py-2.5 text-xs font-bold gap-2"
              >
                <GitBranch className="w-4 h-4 text-slate-700" />
                <span>GitHub Releases</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Compatibility Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card-light">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Web Control Centre
            </span>
            <p className="text-lg font-black text-slate-950 mt-1 tabular-nums">Next.js 15</p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
              Vercel Edge + PWA Ready
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card-light">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Android Client
            </span>
            <p className="text-lg font-black text-slate-950 mt-1 tabular-nums">
              {BRAND.apkVersion}
            </p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
              Android 9.0+ (ARM64)
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card-light">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Sheet Importer
            </span>
            <p className="text-lg font-black text-slate-950 mt-1 tabular-nums">6 Entities</p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
              .XLSX, .CSV &amp; Paste
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-card-light">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Compliance Standard
            </span>
            <p className="text-lg font-black text-slate-950 mt-1">AIS-140</p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
              DPDP Act 2023 RLS
            </p>
          </div>
        </div>

        {/* Release Timeline */}
        <div className="space-y-6">
          {BRAND.releases.map((rel, idx) => (
            <article
              key={rel.version}
              className={`p-6 sm:p-8 rounded-3xl bg-white border shadow-card-light space-y-5 ${
                idx === 0 ? 'border-amber-300 ring-1 ring-amber-200/70' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full bg-slate-950 text-white font-mono text-xs font-bold">
                    {rel.version}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${getBadgeStyle(
                      rel.channel
                    )}`}
                  >
                    {rel.channel}
                  </span>
                  {idx === 0 && (
                    <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                      Latest Release
                    </span>
                  )}
                </div>
                <span className="text-xs font-mono text-slate-500">{rel.date}</span>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-950">{rel.title}</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                  {rel.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {rel.highlights.map((h, hIdx) => (
                  <div
                    key={hIdx}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 block mb-0.5">{h.area}</span>
                      <span className="text-slate-600 leading-relaxed">{h.text}</span>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>

        <div className="pt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 border-t border-slate-200">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-950 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to SchoolRide Homepage</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/download" className="font-bold text-amber-700 hover:underline">
              Installation Hub &rarr;
            </Link>
            <Link
              href="/institution/dashboard"
              prefetch={false}
              className="font-bold text-slate-900 hover:underline"
            >
              Launch Dashboard &rarr;
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
