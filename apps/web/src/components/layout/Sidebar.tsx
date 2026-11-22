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
  AlertTriangle
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BRAND } from '@/lib/brand.config';
import { TransoraLogo } from '@/components/brand/TransoraLogo';

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [orgName, setOrgName] = useState('Your Institution');
  const [orgType, setOrgType] = useState<'SCHOOL' | 'COLLEGE'>('SCHOOL');
  const [userRole, setUserRole] = useState('SCHOOL_ADMIN');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedName = localStorage.getItem('schoolride_org_name');
      const savedType = localStorage.getItem('schoolride_org_type') as 'SCHOOL' | 'COLLEGE';
      const savedRole = localStorage.getItem('schoolride_current_role');

      if (savedName) setOrgName(savedName);
      if (savedType) setOrgType(savedType);
      if (savedRole) setUserRole(savedRole);
    }
  }, []);

  const isCollege = orgType === 'COLLEGE';

  const navItems = [
    { label: 'Control Centre (TOCC)', href: '/institution/dashboard', icon: LayoutDashboard },
    { label: 'Sheet Data Hub (Bulk)', href: '/institution/data-center', icon: FileSpreadsheet },
    { label: isCollege ? 'Students & Transit' : 'Students & Custody', href: '/institution/students', icon: Users },
    { label: 'Fleet & Compliance', href: '/institution/fleet', icon: Bus },
    { label: 'Drivers & Crew', href: '/institution/drivers', icon: UserCheck },
    { label: isCollege ? 'Transit Lines & Stops' : 'Route & Stop Builder', href: '/institution/routes', icon: MapPin },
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

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col h-screen border-r border-slate-800 shrink-0">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-3 group">
          <TransoraLogo variant="horizontal" size="sm" />
        </Link>
      </div>

      {/* Institution Campus Scope Selector */}
      <div className="p-3 border-b border-slate-800">
        <div className="bg-slate-800/80 rounded-lg p-2.5 flex items-center space-x-2 text-xs">
          {isCollege ? (
            <GraduationCap className="w-4 h-4 text-blue-400 shrink-0" />
          ) : (
            <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <div className="truncate flex-1">
            <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
              {isCollege ? 'College Scope' : 'Campus Scope'}
            </span>
            <span className="text-white font-medium truncate block">{orgName}</span>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                  : 'hover:bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Grounding / Compliance Widget in Sidebar */}
      <div className="p-3">
        <div className="bg-amber-950/40 border border-amber-800/50 rounded-lg p-2.5 text-xs text-amber-200">
          <div className="flex items-center space-x-1.5 font-semibold text-amber-400 mb-0.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[11px]">Compliance Engine</span>
          </div>
          <p className="text-[10px] text-amber-300/80 leading-relaxed">
            Automated grounding active: Expired FC or Insurance locks dispatch automatically.
          </p>
        </div>
      </div>

      {/* Footer Profile & Logout */}
      <div className="p-3 border-t border-slate-800 flex items-center justify-between">
        <div className="flex items-center space-x-2 min-w-0">
          <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center font-bold text-xs text-white shrink-0">
            {userRole.substring(0, 2)}
          </div>
          <div className="truncate">
            <p className="text-xs font-medium text-white truncate">{userRole.replace('_', ' ')}</p>
            <p className="text-[10px] text-slate-400 truncate">Control Centre Session</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-rose-400 rounded transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
