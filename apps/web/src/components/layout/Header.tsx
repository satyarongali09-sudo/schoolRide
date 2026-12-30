'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Activity,
  Menu,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Download,
  RefreshCw,
} from 'lucide-react';
import { AnalyticsService } from '@/services';
import { BRAND } from '@/lib/brand.config';

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

interface AlertNotification {
  id: string;
  title: string;
  description: string;
  href: string;
  tone: 'warning' | 'info' | 'success';
}

export function Header({ title, subtitle, actions }: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertNotification[]>([]);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadAlerts = async () => {
      try {
        const kpis = await AnalyticsService.getComplianceKPIs();
        const items: AlertNotification[] = [];

        if (kpis.groundedVehicles > 0) {
          items.push({
            id: 'grounded',
            title: `${kpis.groundedVehicles} Grounded Vehicle(s)`,
            description: `Expired compliance certificates on ${kpis.groundedPlates.join(', ')}. Renew to restore dispatch.`,
            href: '/institution/fleet',
            tone: 'warning',
          });
        }

        const unassigned = kpis.totalStudents - kpis.assignedStudentsCount;
        if (unassigned > 0) {
          items.push({
            id: 'unassigned',
            title: `${unassigned} Unassigned Student(s)`,
            description: 'Map enrolled students to morning & afternoon bus stops.',
            href: '/institution/routes/assign',
            tone: 'info',
          });
        }

        if (kpis.totalFleet === 0 || kpis.totalStudents === 0) {
          items.push({
            id: 'onboarding',
            title: 'SchoolRide 6-Sheet Data Hub Ready',
            description:
              'Load the Mobile App Demo Pack or upload Excel/CSV sheets in the Data Hub.',
            href: '/institution/data-center',
            tone: 'info',
          });
        }

        items.push({
          id: 'release',
          title: `SchoolRide ${BRAND.apkVersion} App-Synced`,
          description:
            'Warm Pastel School-Safety UI, SRT tokens, and 6th Custody PIN sheet active.',
          href: '/updates',
          tone: 'success',
        });

        setAlerts(items);
      } catch {
        // Ignore
      }
    };

    loadAlerts();
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const hasUrgent = alerts.some((a) => a.tone === 'warning');

  return (
    <header className="bg-[var(--sr-surface)] border-b border-[var(--sr-border)] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('schoolride:toggle-sidebar'))}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl border border-[var(--sr-border)] text-[var(--sr-text-primary)] hover:bg-[var(--sr-surface-elevated)] shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-extrabold text-[var(--sr-text-primary)] tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-[var(--sr-text-secondary)] mt-0.5 line-clamp-1">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center flex-wrap gap-2 sm:gap-3">
        {/* Realtime Gateway Status Badge */}
        <div className="hidden xl:flex items-center space-x-2 px-3 py-1 bg-[var(--sr-success-bg)] text-[var(--sr-success-light)] border border-[var(--sr-success)]/30 rounded-full text-xs font-semibold">
          <Activity className="w-3.5 h-3.5 animate-pulse" />
          <span>App Sync: Active</span>
        </div>

        {/* Quick Install & Updates Hyperlinks */}
        <div className="hidden md:flex items-center gap-1.5 text-[11px] font-semibold">
          <Link
            href="/download"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sr-surface-elevated)] hover:bg-[var(--sr-primary-soft)] text-[var(--sr-text-primary)] border border-[var(--sr-border)] transition-colors"
          >
            <Download className="w-3 h-3 text-[var(--sr-primary-light)]" />
            <span>Install</span>
          </Link>
          <Link
            href="/updates"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sr-surface-elevated)] hover:bg-[var(--sr-surface-high)] text-[var(--sr-text-primary)] border border-[var(--sr-border)] transition-colors"
          >
            <RefreshCw className="w-3 h-3 text-[var(--sr-text-secondary)]" />
            <span>Updates</span>
          </Link>
        </div>

        {actions && <div className="flex items-center flex-wrap gap-2">{actions}</div>}

        {/* Notification Center */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="View notifications"
            aria-expanded={notifOpen}
            className="p-2 text-[var(--sr-text-secondary)] hover:text-[var(--sr-text-primary)] hover:bg-[var(--sr-surface-elevated)] rounded-lg transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            <span
              className={`w-2 h-2 rounded-full absolute top-1.5 right-1.5 ring-2 ring-white ${
                hasUrgent ? 'bg-[var(--sr-danger)]' : 'bg-[var(--sr-primary)]'
              }`}
            />
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-[var(--sr-surface)] rounded-2xl border border-[var(--sr-border)] shadow-elevated-light z-50 overflow-hidden">
              <div className="px-4 py-3 bg-[var(--sr-surface-elevated)] border-b border-[var(--sr-border)] flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--sr-text-primary)]">
                  SchoolRide Alerts ({alerts.length})
                </span>
                <Link
                  href="/updates"
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] font-bold text-[var(--sr-primary-light)] hover:underline"
                >
                  Release Notes
                </Link>
              </div>
              <div className="divide-y divide-[var(--sr-border-subtle)] max-h-80 overflow-y-auto">
                {alerts.map((alert) => (
                  <Link
                    key={alert.id}
                    href={alert.href}
                    onClick={() => setNotifOpen(false)}
                    className="p-3.5 hover:bg-[var(--sr-surface-elevated)] transition-colors flex items-start gap-2.5 block"
                  >
                    {alert.tone === 'warning' ? (
                      <ShieldAlert className="w-4 h-4 text-[var(--sr-danger-light)] shrink-0 mt-0.5" />
                    ) : alert.tone === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--sr-success-light)] shrink-0 mt-0.5" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-[var(--sr-primary-dark)] shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[var(--sr-text-primary)]">
                        {alert.title}
                      </p>
                      <p className="text-[11px] text-[var(--sr-text-secondary)] mt-0.5 leading-relaxed">
                        {alert.description}
                      </p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--sr-text-muted)] shrink-0 mt-0.5" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
