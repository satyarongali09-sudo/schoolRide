'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bus,
  Users,
  UploadCloud,
  ShieldCheck,
  UserCheck,
  MapPin,
  Route as RouteIcon,
  LayoutDashboard,
  LogOut,
  Building2,
  GraduationCap,
  FileSpreadsheet,
  Settings,
  Download,
  RefreshCw,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BRAND } from '@/lib/brand.config';
import { SchoolRideLogo } from '@/components/brand/SchoolRideLogo';

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [orgName, setOrgName] = useState('Your Institution');
  const [orgType, setOrgType] = useState<'SCHOOL' | 'COLLEGE'>('SCHOOL');
  const [userRole, setUserRole] = useState('SCHOOL_ADMIN');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const syncOrgState = () => {
      if (typeof window !== 'undefined') {
        const rawName = localStorage.getItem('schoolride_org_name');
        const savedType = localStorage.getItem('schoolride_org_type') as 'SCHOOL' | 'COLLEGE' | null;
        const savedRole = localStorage.getItem('schoolride_current_role');

        if (rawName) {
          const cleanName = /transora/i.test(rawName)
            ? rawName.replace(/transora/gi, 'SchoolRide')
            : rawName;
          if (cleanName !== rawName) {
            localStorage.setItem('schoolride_org_name', cleanName);
          }
          setOrgName(cleanName);
        }
        if (savedType) setOrgType(savedType);
        if (savedRole) setUserRole(savedRole);
      }
    };

    const handleToggleDrawer = () => setMobileOpen((prev) => !prev);
    const handleCloseDrawer = () => setMobileOpen(false);

    syncOrgState();
    window.addEventListener('schoolride:org-updated', syncOrgState);
    window.addEventListener('schoolride:toggle-sidebar', handleToggleDrawer);
    window.addEventListener('schoolride:close-sidebar', handleCloseDrawer);
    return () => {
      window.removeEventListener('schoolride:org-updated', syncOrgState);
      window.removeEventListener('schoolride:toggle-sidebar', handleToggleDrawer);
      window.removeEventListener('schoolride:close-sidebar', handleCloseDrawer);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const isCollege = orgType === 'COLLEGE';

  const navItems = [
    { label: 'Control Centre (TOCC)', href: '/institution/dashboard', icon: LayoutDashboard },
    { label: 'Sheet Data Hub (6-in-1)', href: '/institution/data-center', icon: FileSpreadsheet },
    {
      label: isCollege ? 'Students & Transit' : 'Students & SRT',
      href: '/institution/students',
      icon: Users,
      matchPrefix: '/institution/students',
    },
    { label: 'Fleet & Compliance', href: '/institution/fleet', icon: Bus },
    { label: 'Drivers & Crew', href: '/institution/drivers', icon: UserCheck },
    {
      label: isCollege ? 'Transit Lines & Stops' : 'Route & Stop Builder',
      href: '/institution/routes',
      icon: MapPin,
      exact: true,
    },
    { label: 'Transit Assignments', href: '/institution/routes/assign', icon: RouteIcon },
    { label: 'Transport Reports', href: '/institution/reports', icon: UploadCloud },
    { label: 'Campus Settings', href: '/institution/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore if offline
    }
    document.cookie = 'schoolride_demo_role=; path=/; max-age=0';
    document.cookie = 'schoolride_org_id=; path=/; max-age=0';
    document.cookie = 'schoolride_school_id=; path=/; max-age=0';
    localStorage.removeItem('schoolride_current_role');
    router.push('/institution/login');
  };

  const sidebarContent = (
    <aside className="w-64 bg-[var(--sr-surface)] text-[var(--sr-text-secondary)] flex flex-col h-full border-r border-[var(--sr-border)] shrink-0 shadow-[1px_0_4px_rgba(31,41,55,0.03)]">
      {/* Brand Header */}
      <div className="p-4 border-b border-[var(--sr-border-subtle)] flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-3 group">
          <SchoolRideLogo variant="horizontal" size="sm" theme="light" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-[var(--sr-text-secondary)] hover:bg-[var(--sr-surface-elevated)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Institution Campus Scope Selector */}
      <div className="p-3 border-b border-[var(--sr-border-subtle)]">
        <div className="bg-[var(--sr-surface-elevated)] border border-[var(--sr-border)] rounded-xl p-2.5 flex items-center space-x-2 text-xs">
          {isCollege ? (
            <GraduationCap className="w-4 h-4 text-[var(--sr-info-light)] shrink-0" />
          ) : (
            <Building2 className="w-4 h-4 text-[var(--sr-primary-light)] shrink-0" />
          )}
          <div className="truncate flex-1">
            <span className="text-[var(--sr-text-muted)] block text-[10px] uppercase font-bold tracking-wider">
              {isCollege ? 'College Scope' : 'Campus Scope'}
            </span>
            <span className="text-[var(--sr-text-primary)] font-bold truncate block">
              {orgName}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : item.matchPrefix
            ? pathname.startsWith(item.matchPrefix)
            : pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-[var(--sr-primary)] text-[var(--sr-text-inverse)] font-extrabold shadow-xs'
                  : 'hover:bg-[var(--sr-surface-elevated)] text-[var(--sr-text-secondary)] hover:text-[var(--sr-text-primary)]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[var(--sr-text-inverse)]' : 'text-[var(--sr-text-muted)]'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        {/* Install & Updates Links inside Sidebar */}
        <div className="pt-3 mt-3 border-t border-[var(--sr-border-subtle)] space-y-1">
          <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-[var(--sr-text-muted)] block">
            Mobile &amp; Updates
          </span>
          <Link
            href="/download"
            className="flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--sr-text-secondary)] hover:bg-[var(--sr-surface-elevated)] hover:text-[var(--sr-text-primary)] transition-colors"
          >
            <Download className="w-4 h-4 text-[var(--sr-primary-light)] shrink-0" />
            <span className="truncate">Install Apps (PWA / APK)</span>
          </Link>
          <Link
            href="/updates"
            className="flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--sr-text-secondary)] hover:bg-[var(--sr-surface-elevated)] hover:text-[var(--sr-text-primary)] transition-colors"
          >
            <RefreshCw className="w-4 h-4 text-[var(--sr-text-muted)] shrink-0" />
            <span className="truncate">Updates ({BRAND.apkVersion})</span>
          </Link>
        </div>
      </nav>

      {/* Compliance Widget */}
      <div className="p-3">
        <div className="bg-[var(--sr-primary-soft)] border border-[var(--sr-border)] rounded-xl p-2.5 text-xs text-[var(--sr-primary-ink)]">
          <div className="flex items-center space-x-1.5 font-bold mb-0.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--sr-primary-light)]" />
            <span className="text-[11px]">School Safety Active</span>
          </div>
          <p className="text-[10px] leading-relaxed font-medium opacity-90">
            Synced with SchoolRide Android apps: expired vehicle certificates block dispatch.
          </p>
        </div>
      </div>

      {/* Footer Profile & Logout */}
      <div className="p-3 border-t border-[var(--sr-border-subtle)] flex items-center justify-between">
        <div className="flex items-center space-x-2 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[var(--sr-surface-elevated)] border border-[var(--sr-border)] flex items-center justify-center font-bold text-xs text-[var(--sr-text-primary)] shrink-0">
            {userRole.substring(0, 2)}
          </div>
          <div className="truncate">
            <p className="text-xs font-bold text-[var(--sr-text-primary)] truncate">
              {userRole.replace('_', ' ')}
            </p>
            <p className="text-[10px] text-[var(--sr-text-muted)] truncate">
              SchoolRide Session
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          aria-label="Sign Out"
          className="p-2 hover:bg-[var(--sr-danger-bg)] text-[var(--sr-text-muted)] hover:text-[var(--sr-danger-light)] rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{sidebarContent}</div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
