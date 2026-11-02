'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { 
  Bus, 
  Users, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  ArrowUpRight, 
  ShieldAlert,
  Radio,
  FileSpreadsheet
} from 'lucide-react';

export default function DashboardPage() {
  return (
    <div>
      <Header 
        title="Transport Operations Control Centre (TOCC)" 
        subtitle="Real-time campus mobility status, active trip monitoring, and compliance alerts"
        actions={
          <div className="flex items-center space-x-2">
            <Link
              href="/students/import"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
              <span>Import Roster</span>
            </Link>
            <Link
              href="/routes"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition shadow-sm"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Route Builder</span>
            </Link>
          </div>
        }
      />

      <div className="p-6 space-y-6">
        {/* Grounding Alert Banner */}
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start space-x-3 text-rose-900 shadow-sm">
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-rose-900">1 Vehicle Automatically Grounded (Safety Rule Violation)</h2>
              <Link href="/fleet" className="text-xs font-bold text-rose-700 hover:underline flex items-center">
                <span>Inspect Fleet</span>
                <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
              </Link>
            </div>
            <p className="text-xs text-rose-700 mt-0.5">
              Bus <span className="font-mono font-semibold">TS09UA1004</span> Fitness Certificate (FC) expired on 30-Oct-2026. Automatic database grounding trigger revoked dispatch authorization.
            </p>
          </div>
        </div>

        {/* Operational Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active Trips</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Radio className="w-4 h-4 animate-pulse" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2">14 / 18</p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">Morning Session in Progress</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Students in Transit</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2">412</p>
            <p className="text-[11px] text-slate-500 mt-1">94% Boarding Verified</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active Fleet</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Bus className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2">17</p>
            <p className="text-[11px] text-rose-600 font-semibold mt-1">1 Grounded for Compliance</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Schedule Adherence</span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2">98.2%</p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">Average Delay &lt; 3 mins</p>
          </div>
        </div>

        {/* Live Trip Activity Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Live Trip Monitoring & Boarding Progress</h2>
              <p className="text-xs text-slate-500">Real-time GPS telemetry updates streaming every 5 seconds</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              Live Updates Active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Route Name</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Assigned Driver</th>
                  <th className="px-4 py-3">Current Stop</th>
                  <th className="px-4 py-3">Boarded / Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr className="hover:bg-slate-50/80 transition">
                  <td className="px-4 py-3.5 font-semibold text-slate-900">Route 101 — Jubilee Hills Express</td>
                  <td className="px-4 py-3.5 font-mono text-slate-800">TS09UA0001 (Bus)</td>
                  <td className="px-4 py-3.5">Ramesh Kumar (+919877770001)</td>
                  <td className="px-4 py-3.5 flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Stop 4: Road No. 36 Circle</span>
                  </td>
                  <td className="px-4 py-3.5 font-medium">24 / 28</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                      IN_PROGRESS
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href="/routes" className="text-amber-600 font-bold hover:underline">
                      Track Live
                    </Link>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50/80 transition">
                  <td className="px-4 py-3.5 font-semibold text-slate-900">Route 102 — Gachibowli Feeder</td>
                  <td className="px-4 py-3.5 font-mono text-slate-800">TS09UA0002 (Bus)</td>
                  <td className="px-4 py-3.5">Srinivas Rao (+919877770002)</td>
                  <td className="px-4 py-3.5 flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Stop 2: Telecom Nagar</span>
                  </td>
                  <td className="px-4 py-3.5 font-medium">18 / 22</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                      IN_PROGRESS
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href="/routes" className="text-amber-600 font-bold hover:underline">
                      Track Live
                    </Link>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50/80 transition">
                  <td className="px-4 py-3.5 font-semibold text-slate-900">Route 103 — Kondapur Shuttle</td>
                  <td className="px-4 py-3.5 font-mono text-slate-800">TS09UA0003 (Van)</td>
                  <td className="px-4 py-3.5">Mohammed Ali (+919877770003)</td>
                  <td className="px-4 py-3.5 flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>School Campus Drop-off</span>
                  </td>
                  <td className="px-4 py-3.5 font-medium">15 / 15</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-800">
                      COMPLETED
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span className="text-slate-400 font-medium">Done</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
