'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Bus,
  TrendingUp,
  AlertTriangle,
  FileCheck2
} from 'lucide-react';

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState('CURRENT_WEEK');

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-50 font-sans">
      <Header
        title="Transport Operations Reports &amp; Compliance"
        subtitle="Route punctuality analytics, fleet telemetry logs, and statutory audit trails"
        actions={
          <button
            onClick={() => alert('Exporting Statutory Transport Compliance Report (CSV)...')}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center space-x-2 transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Export Statutory CSV</span>
          </button>
        }
      />

      <div className="p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Fleet Punctuality</span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono">98.4%</span>
              <span className="text-xs font-semibold text-emerald-600 flex items-center gap-0.5">
                <TrendingUp className="w-3.5 h-3.5" /> +1.2%
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Stops arrived within &plusmn;3 min window</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Speed Violations</span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span className="text-2xl font-black text-emerald-600 font-mono">0</span>
              <span className="text-xs font-semibold text-slate-400">Past 30 Days</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Capped at statutory 110 km/h limit</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Compliance Groundings</span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span className="text-2xl font-black text-amber-600 font-mono">1</span>
              <span className="text-xs font-semibold text-rose-500">TS09UA1004</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">FC document expiry triggered lock</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Student Handover Audits</span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono">100%</span>
              <span className="text-xs font-semibold text-emerald-600">Verified</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">All non-guardian handovers had 4-digit PIN</p>
          </div>
        </div>

        {/* Detailed Route Performance Report */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Route Reliability &amp; Efficiency Digest</h2>
              <p className="text-xs text-slate-500 mt-0.5">Morning &amp; Afternoon trip timings across assigned fleet</p>
            </div>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-700 font-medium"
            >
              <option value="TODAY">Today&apos;s Operations</option>
              <option value="CURRENT_WEEK">Current Week</option>
              <option value="CURRENT_MONTH">Current Month</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Route Name</th>
                  <th className="py-3 px-4">Vehicle</th>
                  <th className="py-3 px-4">Primary Driver</th>
                  <th className="py-3 px-4">Avg Duration</th>
                  <th className="py-3 px-4">On-Time Score</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr className="hover:bg-slate-50/50 transition">
                  <td className="py-3.5 px-4 font-semibold text-slate-900">Route 101 — Jubilee Hills Express</td>
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-600">TS09UA0001 (Bus)</td>
                  <td className="py-3.5 px-4">Ramesh Kumar</td>
                  <td className="py-3.5 px-4 font-mono">38 mins</td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center space-x-2">
                      <div className="w-20 bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-emerald-500 h-2 rounded-full w-[99%]" />
                      </div>
                      <span className="font-mono font-bold text-emerald-700">99.2%</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                      OPTIMAL
                    </span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50/50 transition">
                  <td className="py-3.5 px-4 font-semibold text-slate-900">Route 102 — Gachibowli Feeder</td>
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-600">TS09UA0002 (Bus)</td>
                  <td className="py-3.5 px-4">Srinivas Rao</td>
                  <td className="py-3.5 px-4 font-mono">46 mins</td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center space-x-2">
                      <div className="w-20 bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-amber-500 h-2 rounded-full w-[94%]" />
                      </div>
                      <span className="font-mono font-bold text-amber-700">94.5%</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[10px]">
                      MODERATE DELAY
                    </span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50/50 transition">
                  <td className="py-3.5 px-4 font-semibold text-slate-900">Route 103 — Kondapur Shuttle</td>
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-600">TS09UA0003 (Van)</td>
                  <td className="py-3.5 px-4">Mohammed Ali</td>
                  <td className="py-3.5 px-4 font-mono">31 mins</td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center space-x-2">
                      <div className="w-20 bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-emerald-500 h-2 rounded-full w-[98%]" />
                      </div>
                      <span className="font-mono font-bold text-emerald-700">98.1%</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                      OPTIMAL
                    </span>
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
