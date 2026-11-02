'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  AlertTriangle
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Control Centre (TOCC)', href: '/', icon: LayoutDashboard },
  { label: 'Students & Custody', href: '/students', icon: Users },
  { label: 'Bulk CSV Importer', href: '/students/import', icon: UploadCloud },
  { label: 'Fleet & Compliance', href: '/fleet', icon: Bus },
  { label: 'Drivers & Crew', href: '/drivers', icon: UserCheck },
  { label: 'Route & Stop Builder', href: '/routes', icon: MapPin },
  { label: 'Student Assignments', href: '/routes/assign', icon: RouteIcon },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col h-screen border-r border-slate-800 shrink-0">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800 flex items-center space-x-3">
        <div className="w-10 h-10 rounded-lg bg-amber-500 flex items-center justify-center text-slate-950 font-black text-xl shadow-md">
          SR
        </div>
        <div>
          <h1 className="text-white font-bold text-base leading-tight tracking-tight">SchoolRide</h1>
          <p className="text-amber-400 text-xs font-semibold tracking-wider uppercase">Transport Control</p>
        </div>
      </div>

      {/* School Campus Selector */}
      <div className="p-3 border-b border-slate-800">
        <div className="bg-slate-800/80 rounded-lg p-2 flex items-center space-x-2 text-xs">
          <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
          <div className="truncate flex-1">
            <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Campus Scope</span>
            <span className="text-white font-medium truncate block">DPS — Madhapur Main</span>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                  : 'hover:bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Grounding / Alert Widget in Sidebar */}
      <div className="p-3">
        <div className="bg-amber-950/40 border border-amber-800/50 rounded-lg p-3 text-xs text-amber-200">
          <div className="flex items-center space-x-1.5 font-semibold text-amber-400 mb-1">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Compliance Engine</span>
          </div>
          <p className="text-[11px] text-amber-300/80 leading-relaxed">
            Automated grounding active: Any vehicle with expired FC or Insurance is locked from trip dispatch.
          </p>
        </div>
      </div>

      {/* Footer Profile & Logout */}
      <div className="p-3 border-t border-slate-800 flex items-center justify-between">
        <div className="flex items-center space-x-2 min-w-0">
          <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center font-bold text-xs text-white shrink-0">
            SA
          </div>
          <div className="truncate">
            <p className="text-xs font-medium text-white truncate">Admin Operations</p>
            <p className="text-[10px] text-slate-400 truncate">admin@schoolride.in</p>
          </div>
        </div>
        <Link
          href="/login"
          title="Sign Out"
          className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-rose-400 rounded transition"
        >
          <LogOut className="w-4 h-4" />
        </Link>
      </div>
    </aside>
  );
}
