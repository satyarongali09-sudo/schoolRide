'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import {
  FileSpreadsheet,
  Download,
  Clock,
  TrendingUp,
  RefreshCw,
  MapPin,
  Printer,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import {
  AnalyticsService,
  FleetService,
  type ComplianceKPIs,
  type RoutePerformanceItem,
  type DateRangeFilter,
  type VehicleItem,
} from '@/services';
import { triggerCsvDownload } from '@/lib/sheet-engine';

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState<DateRangeFilter>('CURRENT_WEEK');
  const [routeReports, setRouteReports] = useState<RoutePerformanceItem[]>([]);
  const [fleet, setFleet] = useState<VehicleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [kpis, setKpis] = useState<ComplianceKPIs>({
    totalFleet: 0,
    groundedVehicles: 0,
    groundedPlates: [],
    totalStudents: 0,
    assignedStudentsCount: 0,
    totalDrivers: 0,
    totalRoutes: 0,
    activeTripsCount: 0,
    completedTripsCount: 0,
    averagePunctuality: null,
    speedViolationsCount: 0,
    handoverVerificationRate: null,
  });

  const loadReportsData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [fetchedKpis, reports, loadedFleet] = await Promise.all([
        AnalyticsService.getComplianceKPIs(),
        AnalyticsService.getRoutePunctualityDigest(dateRange),
        FleetService.getFleet(),
      ]);
      setKpis(fetchedKpis);
      setRouteReports(reports);
      setFleet(loadedFleet);
    } catch (err) {
      console.warn('[ReportsPage] Error loading data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    loadReportsData();
  }, [loadReportsData]);

  const handleExportCSV = () => {
    const csv = AnalyticsService.generateComplianceCSV(kpis, routeReports);
    triggerCsvDownload(
      `schoolride_compliance_report_${new Date().toISOString().slice(0, 10)}.csv`,
      csv
    );
  };

  const groundedCount = kpis.groundedVehicles;
  const assignmentCoverage =
    kpis.totalStudents > 0
      ? Math.round((kpis.assignedStudentsCount / kpis.totalStudents) * 100)
      : 0;

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[var(--sr-bg)] font-sans">
      <Header
        title="Transport Operations Reports & Compliance"
        subtitle="Route punctuality analytics, fleet statutory document audit matrix, and compliance exports"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center space-x-2 transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Export Statutory CSV</span>
            </button>
          </div>
        }
      />

      <div className="p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Fleet Punctuality
            </span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                {kpis.averagePunctuality !== null ? `${kpis.averagePunctuality}%` : '--%'}
              </span>
              {kpis.averagePunctuality !== null && (
                <span className="text-xs font-semibold text-emerald-600 flex items-center gap-0.5">
                  <TrendingUp className="w-3.5 h-3.5" /> On-Time
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {routeReports.length > 0
                ? 'Stops arrived within ±3 min window'
                : 'No completed trip logs recorded yet'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Student Route Coverage
            </span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                {assignmentCoverage}%
              </span>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {kpis.assignedStudentsCount} / {kpis.totalStudents}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Enrolled students mapped to bus stops
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Compliance Groundings
            </span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span
                className={`text-2xl font-black font-mono tabular-nums ${
                  groundedCount > 0 ? 'text-rose-600' : 'text-emerald-600'
                }`}
              >
                {groundedCount}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                {groundedCount > 0 ? 'Action Required' : 'All Clear'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {groundedCount > 0
                ? `${groundedCount} vehicle(s) flagged for expired documents`
                : 'No compliance locks currently triggered'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Student Handover Audits
            </span>
            <div className="flex items-baseline space-x-2 mt-2">
              <span className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                {kpis.handoverVerificationRate !== null
                  ? `${kpis.handoverVerificationRate}%`
                  : '--%'}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                {kpis.handoverVerificationRate !== null ? 'Verified' : 'Pending Trips'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Speed Violations: {kpis.speedViolationsCount} (Limit 110 km/h)
            </p>
          </div>
        </div>

        {/* Fleet Statutory Document Compliance Matrix */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Fleet Statutory Document Audit Matrix
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live verification of Fitness Certificates, Commercial Insurance, and Dispatch Eligibility
              </p>
            </div>
            <Link
              href="/institution/fleet"
              className="text-xs font-bold text-amber-700 hover:underline"
            >
              Manage Fleet Docs &rarr;
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Plate Number</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">FC Expiry</th>
                  <th className="py-3 px-4">Insurance Expiry</th>
                  <th className="py-3 px-4">Dispatch Authority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {fleet.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                      No vehicles registered yet. Upload a fleet sheet in the Data Hub.
                    </td>
                  </tr>
                ) : (
                  fleet.map((v) => {
                    const fc = v.documents.find((d) => d.documentType === 'FITNESS_CERTIFICATE');
                    const ins = v.documents.find((d) => d.documentType === 'INSURANCE');
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {v.plateNumber}
                        </td>
                        <td className="py-3 px-4">{v.vehicleType}</td>
                        <td className="py-3 px-4 font-mono tabular-nums">{v.capacity}</td>
                        <td
                          className={`py-3 px-4 font-mono ${
                            fc?.isExpired ? 'text-rose-700 font-bold' : 'text-slate-700'
                          }`}
                        >
                          {fc?.expiryDate || 'Missing'}
                        </td>
                        <td
                          className={`py-3 px-4 font-mono ${
                            ins?.isExpired ? 'text-rose-700 font-bold' : 'text-slate-700'
                          }`}
                        >
                          {ins?.expiryDate || 'Missing'}
                        </td>
                        <td className="py-3 px-4">
                          {v.isGrounded ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                              <ShieldAlert className="w-3 h-3" />
                              <span>GROUNDED</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              <ShieldCheck className="w-3 h-3" />
                              <span>AUTHORIZED</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Route Performance Report */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Route Reliability &amp; Efficiency Digest
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Morning &amp; Afternoon completed trip timings across assigned fleet
              </p>
            </div>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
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
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2 text-amber-500" />
                      Loading operations report...
                    </td>
                  </tr>
                ) : routeReports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 px-4 text-center">
                      <div className="max-w-md mx-auto space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto border border-slate-200">
                          <Clock className="w-6 h-6" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          No Completed Trip Logs Recorded Yet
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Dispatch and reconcile a trip on the TOCC Dashboard (or via the Driver app) to generate verified route punctuality logs.
                        </p>
                        <div className="flex items-center justify-center gap-3 pt-2">
                          <Link
                            href="/institution/dashboard"
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Open Control Centre</span>
                          </Link>
                          <Link
                            href="/institution/data-center"
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 text-slate-950 text-xs font-bold rounded-lg hover:bg-amber-400 transition"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Import Fleet &amp; Staff</span>
                          </Link>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  routeReports.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 transition">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{row.routeName}</td>
                      <td className="py-3.5 px-4 font-mono font-medium text-slate-600">
                        {row.vehiclePlate}
                      </td>
                      <td className="py-3.5 px-4">{row.driverName}</td>
                      <td className="py-3.5 px-4 font-mono">{row.avgDuration}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2">
                          <div className="w-20 bg-slate-200 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-emerald-500 h-2 rounded-full"
                              style={{ width: `${row.onTimeScore}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-emerald-700 tabular-nums">
                            {row.onTimeScore}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
