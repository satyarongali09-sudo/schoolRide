'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Download,
  RefreshCw,
  ArrowUpRight,
  LayoutDashboard,
  ExternalLink,
  Smartphone,
} from 'lucide-react';
import { BRAND } from '@/lib/brand.config';

interface TopReleaseBarProps {
  variant?: 'public' | 'portal';
}

export function TopReleaseBar({ variant = 'public' }: TopReleaseBarProps) {
  const [customApkUrl, setCustomApkUrl] = useState(BRAND.apkDownloadUrl);
  const [customUpdatesUrl, setCustomUpdatesUrl] = useState(BRAND.updatesUrl);

  useEffect(() => {
    const syncLinks = () => {
      try {
        const raw = localStorage.getItem('schoolride_org_settings');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.apkDownloadUrl) setCustomApkUrl(parsed.apkDownloadUrl);
          if (parsed.updatesUrl) setCustomUpdatesUrl(parsed.updatesUrl);
        }
      } catch {
        // Ignore storage parse error
      }
    };

    syncLinks();
    window.addEventListener('schoolride:org-updated', syncLinks);
    return () => window.removeEventListener('schoolride:org-updated', syncLinks);
  }, []);

  const apkTarget = customApkUrl || `${BRAND.installUrl}#android-install`;
  const isExternalApk = Boolean(customApkUrl);

  return (
    <div
      style={{
        backgroundColor: 'var(--sr-text-primary)',
        borderColor: 'rgba(229, 221, 208, 0.2)',
      }}
      className="text-[#FAF7F2] border-b text-[11px] z-50 shrink-0"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-[36px] py-1.5 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Release Badge & Updates Hyperlink */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            style={{
              backgroundColor: 'rgba(246, 189, 65, 0.16)',
              color: 'var(--sr-primary)',
              borderColor: 'rgba(246, 189, 65, 0.4)',
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono font-bold text-[10px] shrink-0"
          >
            <Sparkles className="w-3 h-3" />
            <span>{BRAND.apkVersion}</span>
          </span>
          <Link
            href={customUpdatesUrl || '/updates'}
            className="text-[#F4EFE6] hover:text-[var(--sr-primary)] underline decoration-[#7B8794] hover:decoration-[var(--sr-primary)] underline-offset-2 font-medium truncate transition-colors inline-flex items-center gap-1"
          >
            <span>SchoolRide Updates &amp; Release Notes ({BRAND.apkReleaseDate})</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" />
          </Link>
        </div>

        {/* Right: Quick Installation & Navigation Hyperlinks */}
        <nav
          aria-label="Installation and Updates"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold"
        >
          <Link
            href="/download"
            style={{ color: 'var(--sr-primary)' }}
            className="inline-flex items-center gap-1 hover:opacity-85 underline underline-offset-2 transition-opacity"
          >
            <Download className="w-3 h-3" />
            <span>Install App (PWA &amp; Android)</span>
          </Link>

          {isExternalApk ? (
            <a
              href={apkTarget}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 text-[#A7F3D0] hover:text-white underline underline-offset-2 transition-colors"
            >
              <Smartphone className="w-3 h-3" />
              <span>Direct APK</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          ) : (
            <Link
              href="/download#android-install"
              className="hidden sm:inline-flex items-center gap-1 text-[#E5DDD0] hover:text-white underline decoration-[#7B8794] underline-offset-2 transition-colors"
            >
              <Smartphone className="w-3 h-3" />
              <span>Android App</span>
            </Link>
          )}

          <Link
            href="/updates"
            className="inline-flex items-center gap-1 text-[#E5DDD0] hover:text-white underline decoration-[#7B8794] underline-offset-2 transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Updates</span>
          </Link>

          {BRAND.githubRepoUrl && (
            <a
              href={BRAND.githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 text-[#E5DDD0] hover:text-white underline decoration-[#7B8794] underline-offset-2 transition-colors"
            >
              <span>GitHub</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}

          {variant === 'public' ? (
            <Link
              href="/institution/dashboard"
              prefetch={false}
              style={{
                backgroundColor: 'var(--sr-primary)',
                color: 'var(--sr-text-inverse)',
              }}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full hover:opacity-90 font-extrabold transition-opacity"
            >
              <LayoutDashboard className="w-3 h-3" />
              <span>School Dashboard</span>
            </Link>
          ) : (
            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1 text-[#E5DDD0] hover:text-white underline decoration-[#7B8794] underline-offset-2 transition-colors"
            >
              <span>Public Site</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
