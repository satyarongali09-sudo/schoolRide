'use client';

import React, { useState } from 'react';
import Papa from 'papaparse';
import {
  FileSpreadsheet,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  ArrowRight,
  RefreshCw,
  Users,
  Bus,
  UserCheck,
  MapPin,
  FileCheck,
  ChevronRight,
  Database,
  Info
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { createClient } from '@/lib/supabase/client';
import { BRAND } from '@/lib/brand.config';

type SheetType = 'students' | 'fleet' | 'drivers' | 'routes';

interface ParsedDataSummary {
  total: number;
  valid: number;
  invalid: number;
  rows: any[];
  errors: { row: number; field: string; message: string }[];
}

// 1. Standard CSV Templates for all 4 entities
const TEMPLATES: Record<SheetType, { filename: string; header: string; sample: string }> = {
  students: {
    filename: 'students_roster_template.csv',
    header: 'admission_number,first_name,last_name,grade,section,guardian_name,guardian_phone',
    sample: `admission_number,first_name,last_name,grade,section,guardian_name,guardian_phone
SCH-2026-101,Aarav,Patel,4,A,Sunil Patel,+919876501111
SCH-2026-102,Diya,Sharma,3,B,Rekha Sharma,+919876502222
SCH-2026-103,Vivaan,Reddy,5,A,Anil Reddy,+919876503333
SCH-2026-104,Ananya,Iyer,2,C,Karthik Iyer,+919876504444`,
  },
  fleet: {
    filename: 'fleet_vehicles_template.csv',
    header: 'plate_number,vehicle_type,passenger_capacity,fc_expiry_date',
    sample: `plate_number,vehicle_type,passenger_capacity,fc_expiry_date
TS-09-UB-1201,BUS,42,2027-05-15
TS-09-UB-1202,BUS,42,2027-06-20
TS-09-UA-3401,MINIBUS,24,2027-04-10
TS-09-TC-8890,VAN,14,2026-12-30`,
  },
  drivers: {
    filename: 'drivers_and_crew_template.csv',
    header: 'full_name,phone_number,role,license_number,default_shift_pin',
    sample: `full_name,phone_number,role,license_number,default_shift_pin
Ramesh Kumar,+919876510001,DRIVER,TS-0920150041221,1234
Suresh Babu,+919876510002,DRIVER,TS-0920180098432,5678
Lakshmi Devi,+919876510003,ATTENDANT,,2468
Manjula Bai,+919876510004,ATTENDANT,,1357`,
  },
  routes: {
    filename: 'routes_and_stops_template.csv',
    header: 'route_code,route_name,stop_sequence,stop_name,scheduled_pickup_time',
    sample: `route_code,route_name,stop_sequence,stop_name,scheduled_pickup_time
RT-01,North Corridor Express,1,East Gate Main Road,06:45 AM
RT-01,North Corridor Express,2,Greenwood Heights Gate 2,07:00 AM
RT-01,North Corridor Express,3,Metro Pillar 140,07:15 AM
RT-01,North Corridor Express,4,Campus Main Terminal,07:40 AM`,
  },
};

export default function DataCenterPage() {
  const [selectedSheet, setSelectedSheet] = useState<SheetType>('students');
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [summary, setSummary] = useState<ParsedDataSummary | null>(null);
  const [committing, setCommitting] = useState(false);
  const [commitResult, setCommitResult] = useState<{ success: boolean; count: number; message: string } | null>(null);

  const supabase = createClient();

  const handleDownloadTemplate = (type: SheetType) => {
    const tmpl = TEMPLATES[type];
    const blob = new Blob([tmpl.sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', tmpl.filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploaded = e.target.files?.[0];
    if (!uploaded) return;

    setFile(uploaded);
    setCommitResult(null);
    setParsing(true);

    Papa.parse(uploaded, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        validateSheetData(selectedSheet, results.data as any[]);
        setParsing(false);
      },
      error: (err) => {
        alert(`Failed to parse CSV file: ${err.message}`);
        setParsing(false);
      },
    });
  };

  const validateSheetData = (type: SheetType, rawRows: Record<string, string>[]) => {
    const errors: { row: number; field: string; message: string }[] = [];
    const validRows: any[] = [];

    rawRows.forEach((row, idx) => {
      const rowNum = idx + 2;
      let isValid = true;

      if (type === 'students') {
        const admission = (row.admission_number || row.admission_no || row.AdmissionNo || '').trim();
        const firstName = (row.first_name || row.firstName || '').trim();
        const phone = (row.guardian_phone || row.phone || row.mobile || '').trim();

        if (!admission) {
          errors.push({ row: rowNum, field: 'admission_number', message: 'Admission number required' });
          isValid = false;
        }
        if (!firstName) {
          errors.push({ row: rowNum, field: 'first_name', message: 'First name required' });
          isValid = false;
        }
        if (phone && !phone.match(/^\+?91[6-9]\d{9}$/) && !phone.match(/^[6-9]\d{9}$/)) {
          errors.push({ row: rowNum, field: 'guardian_phone', message: 'Valid 10-digit Indian phone required' });
          isValid = false;
        }

        if (isValid) validRows.push(row);
      } else if (type === 'fleet') {
        const plate = (row.plate_number || row.plate || '').trim().toUpperCase();
        const capacity = parseInt(row.passenger_capacity || '0', 10);

        if (!plate) {
          errors.push({ row: rowNum, field: 'plate_number', message: 'Vehicle plate number required' });
          isValid = false;
        }
        if (isNaN(capacity) || capacity <= 0) {
          errors.push({ row: rowNum, field: 'passenger_capacity', message: 'Positive passenger capacity required' });
          isValid = false;
        }

        if (isValid) validRows.push(row);
      } else if (type === 'drivers') {
        const name = (row.full_name || row.name || '').trim();
        const phone = (row.phone_number || row.phone || '').trim();
        const role = (row.role || 'DRIVER').trim().toUpperCase();

        if (!name) {
          errors.push({ row: rowNum, field: 'full_name', message: 'Staff name required' });
          isValid = false;
        }
        if (!phone) {
          errors.push({ row: rowNum, field: 'phone_number', message: 'Staff phone number required' });
          isValid = false;
        }

        if (isValid) validRows.push(row);
      } else if (type === 'routes') {
        const code = (row.route_code || row.code || '').trim();
        const stopName = (row.stop_name || row.stop || '').trim();

        if (!code) {
          errors.push({ row: rowNum, field: 'route_code', message: 'Route code required' });
          isValid = false;
        }
        if (!stopName) {
          errors.push({ row: rowNum, field: 'stop_name', message: 'Stop name required' });
          isValid = false;
        }

        if (isValid) validRows.push(row);
      }
    });

    setSummary({
      total: rawRows.length,
      valid: validRows.length,
      invalid: errors.length > 0 ? new Set(errors.map((e) => e.row)).size : 0,
      rows: rawRows,
      errors,
    });
  };

  const handleCommitToDatabase = async () => {
    if (!summary || summary.valid === 0) return;
    setCommitting(true);
    setCommitResult(null);

    try {
      // Execute server-side atomic batch import
      const res = await fetch('/api/v1/institution/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sheetType: selectedSheet,
          rows: summary.rows,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Server-side batch import failed.');
      }

      setCommitResult({
        success: true,
        count: data.count || summary.valid,
        message: data.message || `Successfully synchronized ${summary.valid} ${selectedSheet} records into database.`,
      });
    } catch (err: any) {
      setCommitResult({
        success: false,
        count: 0,
        message: err.message || 'Database synchronization failed.',
      });
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Header title="Data Onboarding & Spreadsheet Center" />

      <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        {/* Top Info Banner */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Bulk Institutional Data Hub</span>
            </div>
            <h1 className="text-2xl font-black text-white">Import Campus Sheets</h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Upload spreadsheets for student rosters, vehicle fleet documents, driver staff PINs, and routes. Every record is verified for schema validity before syncing with Supabase.
            </p>
          </div>

          <button
            onClick={() => handleDownloadTemplate(selectedSheet)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold text-xs flex items-center gap-2 border border-slate-700 shadow-md transition shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Download {selectedSheet.toUpperCase()} CSV Template</span>
          </button>
        </div>

        {/* 4 Entity Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => { setSelectedSheet('students'); setSummary(null); setFile(null); }}
            className={`p-4 rounded-xl border text-left transition flex items-center gap-3 ${
              selectedSheet === 'students'
                ? 'bg-amber-500/10 border-amber-500/50 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-5 h-5 shrink-0" />
            <div>
              <span className="text-xs font-bold block text-white">1. Students</span>
              <span className="text-[10px] text-slate-400">Roster &amp; Guardians</span>
            </div>
          </button>

          <button
            onClick={() => { setSelectedSheet('fleet'); setSummary(null); setFile(null); }}
            className={`p-4 rounded-xl border text-left transition flex items-center gap-3 ${
              selectedSheet === 'fleet'
                ? 'bg-amber-500/10 border-amber-500/50 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Bus className="w-5 h-5 shrink-0" />
            <div>
              <span className="text-xs font-bold block text-white">2. Fleet &amp; Buses</span>
              <span className="text-[10px] text-slate-400">Plates &amp; Capacity</span>
            </div>
          </button>

          <button
            onClick={() => { setSelectedSheet('drivers'); setSummary(null); setFile(null); }}
            className={`p-4 rounded-xl border text-left transition flex items-center gap-3 ${
              selectedSheet === 'drivers'
                ? 'bg-amber-500/10 border-amber-500/50 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <UserCheck className="w-5 h-5 shrink-0" />
            <div>
              <span className="text-xs font-bold block text-white">3. Drivers &amp; Staff</span>
              <span className="text-[10px] text-slate-400">Licenses &amp; Shift PINs</span>
            </div>
          </button>

          <button
            onClick={() => { setSelectedSheet('routes'); setSummary(null); setFile(null); }}
            className={`p-4 rounded-xl border text-left transition flex items-center gap-3 ${
              selectedSheet === 'routes'
                ? 'bg-amber-500/10 border-amber-500/50 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <MapPin className="w-5 h-5 shrink-0" />
            <div>
              <span className="text-xs font-bold block text-white">4. Routes &amp; Stops</span>
              <span className="text-[10px] text-slate-400">Waypoints &amp; Times</span>
            </div>
          </button>
        </div>

        {/* Drag & Drop Upload Zone */}
        <div className="p-8 rounded-2xl bg-slate-900/80 border-2 border-dashed border-slate-800 hover:border-amber-500/50 transition-all text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto">
            <UploadCloud className="w-7 h-7" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">
              Upload your {selectedSheet.toUpperCase()} Spreadsheet
            </h3>
            <p className="text-xs text-slate-400">
              Drag and drop your <span className="font-mono text-amber-400">.csv</span> or <span className="font-mono text-amber-400">.xlsx</span> file here, or click to browse.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shadow-md transition">
            <UploadCloud className="w-4 h-4" />
            <span>Select File from Computer</span>
            <input
              type="file"
              accept=".csv, text/csv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {file && (
            <p className="text-xs font-mono text-emerald-400 pt-2">
              Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
            </p>
          )}
        </div>

        {/* Real-Time Parsing & Validation Report */}
        {summary && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="flex items-center space-x-4">
                <div className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 uppercase font-mono">Total Rows</span>
                  <p className="text-lg font-black text-white font-mono">{summary.total}</p>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-center">
                  <span className="text-[10px] text-emerald-400 uppercase font-mono">Valid</span>
                  <p className="text-lg font-black text-emerald-400 font-mono">{summary.valid}</p>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-red-950/30 border border-red-800/40 text-center">
                  <span className="text-[10px] text-red-400 uppercase font-mono">Errors</span>
                  <p className="text-lg font-black text-red-400 font-mono">{summary.invalid}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleCommitToDatabase}
                  disabled={committing || summary.valid === 0}
                  className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition disabled:opacity-50"
                >
                  {committing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Syncing with Database...</span>
                    </>
                  ) : (
                    <>
                      <Database className="w-4 h-4" />
                      <span>Sync {summary.valid} Valid Rows to Database</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Commit Result Toast */}
            {commitResult && (
              <div
                className={`p-4 rounded-xl text-xs flex items-center gap-2 border ${
                  commitResult.success
                    ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                    : 'bg-red-950/40 border-red-800 text-red-200'
                }`}
              >
                {commitResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                )}
                <span>{commitResult.message}</span>
              </div>
            )}

            {/* Error Highlights Table */}
            {summary.errors.length > 0 && (
              <div className="p-5 rounded-2xl bg-red-950/15 border border-red-900/40 space-y-3">
                <div className="flex items-center gap-2 text-red-400 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Validation Issues Detected in Spreadsheet ({summary.errors.length})</span>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1 text-xs">
                  {summary.errors.map((err, i) => (
                    <div key={i} className="flex items-center gap-3 text-slate-300 font-mono text-[11px]">
                      <span className="text-red-400">Row {err.row}:</span>
                      <span className="text-slate-400">[{err.field}]</span>
                      <span>{err.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Preview Grid */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
              <div className="p-3 bg-slate-950 border-b border-slate-800 text-xs font-semibold text-slate-400">
                Data Preview (First 5 Rows)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      {summary.rows[0] &&
                        Object.keys(summary.rows[0]).map((k) => (
                          <th key={k} className="p-3 font-semibold">
                            {k}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {summary.rows.slice(0, 5).map((r, i) => (
                      <tr key={i} className="hover:bg-slate-850/50">
                        {Object.values(r).map((val: any, j) => (
                          <td key={j} className="p-3 text-slate-300 font-mono text-[11px]">
                            {String(val || '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
