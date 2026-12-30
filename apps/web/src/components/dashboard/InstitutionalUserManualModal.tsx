'use client';

import React, { useState } from 'react';
import { 
  BookOpen, 
  X, 
  CheckCircle2, 
  Bus, 
  MapPin, 
  Users, 
  ShieldCheck, 
  AlertTriangle, 
  FileSpreadsheet, 
  Smartphone, 
  Lock,
  ArrowRight,
  ExternalLink,
  HelpCircle
} from 'lucide-react';

interface ManualChapter {
  id: string;
  number: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  steps: {
    title: string;
    description: string;
    rule?: string;
  }[];
  faq: {
    q: string;
    a: string;
  }[];
}

interface UserManualProps {
  isOpen: boolean;
  onClose: () => void;
}

export function InstitutionalUserManualModal({ isOpen, onClose }: UserManualProps) {
  const [activeChapterId, setActiveChapterId] = useState<string>('fleet');
  const [checklist, setChecklist] = useState<{ [key: string]: boolean }>({
    'check-1': true,
    'check-2': false,
    'check-3': false,
    'check-4': false,
    'check-5': false,
  });

  const toggleCheck = (id: string) => {
    setChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const chapters: ManualChapter[] = [
    {
      id: 'fleet',
      number: '01',
      title: 'Fleet & AIS-140 Compliance',
      icon: Bus,
      summary: 'How to register vehicles, pair GPS telematics, and prevent statutory grounding.',
      steps: [
        {
          title: '1. Register Fleet Inventory',
          description: 'Navigate to "Fleet" in the sidebar. Click "Add Vehicle" and enter registration plate (e.g. KA 01 MJ 4920), total seating capacity, and fuel type.',
        },
        {
          title: '2. Input Statutory Certificate Expiry Dates',
          description: 'Enter expiry dates for Fitness Certificate, Comprehensive Insurance, and Pollution Under Control (PUC).',
          rule: 'Automated Grounding Guard: When any certificate expires, the database trigger automatically switches the vehicle to GROUNDED status and blocks dispatch.',
        },
        {
          title: '3. Pair AIS-140 GPS Hardware',
          description: 'Link the vehicle’s hardware IMEI to the SchoolRide telemetry stream. Test packets stream coordinates at 5-second intervals during transit.',
        },
      ],
      faq: [
        {
          q: 'What happens if a vehicle’s fitness certificate expires today?',
          a: 'The system locks dispatch authorization immediately. The driver will see a Grounded notification and cannot initiate a shift until documents are renewed.',
        },
      ],
    },
    {
      id: 'routes',
      number: '02',
      title: 'GIS Route Builder & Geofences',
      icon: MapPin,
      summary: 'Design bidirectional routes, calibrate stops, and manage morning vs afternoon directions.',
      steps: [
        {
          title: '1. Open the Interactive Route Canvas',
          description: 'Click "GIS Route Builder" or select "Routes" from the navigation. SchoolRide uses high-precision vector maps to plot stops.',
        },
        {
          title: '2. Sequence Neighborhood Stops',
          description: 'Click the canvas to add stops. Drag waypoints to arrange stops in ascending order from first residential pickup to campus gates.',
        },
        {
          title: '3. Bidirectional Reversal for Afternoon Shifts',
          description: 'SchoolRide supports independent morning and afternoon routes. You can toggle auto-reversal or define separate afternoon drop-off sequences.',
          rule: '1,000m Geofence Ring: Parents receive automatic proximity notifications whenever the bus breaches the 1km radius around their assigned stop.',
        },
      ],
      faq: [
        {
          q: 'Can a route cross across two different campuses?',
          a: 'No. Multi-tenant RLS guarantees route isolation. Each route is strictly scoped to one school/college campus.',
        },
      ],
    },
    {
      id: 'drivers',
      number: '03',
      title: 'Driver Shift PIN & Speed Lockout',
      icon: Smartphone,
      summary: 'Crew onboarding, daily 4-digit shift PIN generation, and zero-touch cockpit rules.',
      steps: [
        {
          title: '1. Provision Driver Profile',
          description: 'Add driver name, mobile number (+91), and Commercial Driving License details under "Drivers".',
        },
        {
          title: '2. Set Daily Shift PIN',
          description: 'Assign a daily 4-digit shift PIN. This allows drivers to start their morning run without requiring SMS OTP.',
        },
        {
          title: '3. Complete 4-Point Pre-Trip Audit',
          description: 'Before unlocking navigation, driver must tap "PASS" on all 4 mechanical checks: Brakes, First Aid, Speed Governor, and Door Seals.',
          rule: 'Speed Lockout Shield: At speeds above 15 km/h, the mobile driver app automatically locks touch interactions, showing navigation alerts only.',
        },
      ],
      faq: [
        {
          q: 'Can a driver interact with the roster while driving?',
          a: 'Never. The screen locks into hands-free HUD mode above 15 km/h. Only the attendant can record student taps while in motion.',
        },
      ],
    },
    {
      id: 'custody',
      number: '04',
      title: 'Student Custody & Handover PIN',
      icon: Users,
      summary: 'Roster import, RFID tapping, absence reporting, and DPDP Act custody protocols.',
      steps: [
        {
          title: '1. Bulk Import Students via CSV',
          description: 'Go to "Students" → "Import Roster". Upload your CSV containing Student Name, Admission ID, Grade, Parent Phone (+91), and Stop Assignment.',
        },
        {
          title: '2. One-Tap Attendant Verification',
          description: 'Attendants tap "Boarded" or "Dropped" as students embark. Works 100% offline via local SQLite if mobile network is unavailable.',
        },
        {
          title: '3. Authorized Handover PIN Verification',
          description: 'If a parent sends an authorized guardian (grandparent, neighbor) to collect a child, the parent app generates a dynamic 4-digit PIN for the attendant to verify.',
          rule: '3-Attempt Lockout Defense: 3 incorrect PIN entries reject handover and dispatch an immediate emergency alert to the primary parent.',
        },
      ],
      faq: [
        {
          q: 'What if a parent marks a student absent before the bus arrives?',
          a: 'The attendant app roster immediately marks the student "ABSENT", skips the home stop, and optimizes route travel time.',
        },
      ],
    },
    {
      id: 'emergency',
      number: '05',
      title: 'Emergency SOS & Control Centre',
      icon: ShieldCheck,
      summary: 'Handling route diversions, breakdown alerts, and parent communication.',
      steps: [
        {
          title: '1. Trigger Emergency Broadcast',
          description: 'From the TOCC Dashboard, select any active trip experiencing traffic, breakdown, or medical emergency.',
        },
        {
          title: '2. Multi-Channel Notification',
          description: 'Dispatches high-priority push notifications and SMS alerts to all parents along the affected route with updated ETAs.',
        },
        {
          title: '3. Incident Audit Trail',
          description: 'Every event, timestamp, and geofence breach is stored in immutable PostgreSQL audit tables for statutory compliance inspection.',
        },
      ],
      faq: [
        {
          q: 'Where are compliance reports exported?',
          a: 'Visit "Reports" in the sidebar to download PDF and CSV audit logs of speed violations, punctuality, and custody handovers.',
        },
      ],
    },
  ];

  if (!isOpen) return null;

  const currentChapter = chapters.find((c) => c.id === activeChapterId) || chapters[0];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-sm flex justify-end transition-opacity">
      <div className="w-full max-w-3xl bg-white h-full shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-300">
        {/* Header Bar */}
        <div className="p-6 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Institutional Transport Operations Manual
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Standard Operating Procedures (SOP) • AIS-140 &amp; DPDP Act Guidelines
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chapter Navigation Tabs */}
        <div className="flex border-b border-slate-200 overflow-x-auto bg-white px-6">
          {chapters.map((ch) => {
            const Icon = ch.icon;
            const isActive = ch.id === activeChapterId;
            return (
              <button
                key={ch.id}
                onClick={() => setActiveChapterId(ch.id)}
                className={`flex items-center gap-2 py-3 px-3.5 border-b-2 font-bold text-xs whitespace-nowrap transition-all ${
                  isActive
                    ? 'border-amber-500 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-amber-500' : 'text-slate-400'}`} />
                <span>{ch.title}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
          {/* Chapter Summary Box */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
              <span>Chapter {currentChapter.number}</span>
              <span>•</span>
              <span>Standard Operating Procedure</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              {currentChapter.summary}
            </p>
          </div>

          {/* Operational Steps */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Execution Walkthrough
            </h3>
            {currentChapter.steps.map((st, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2"
              >
                <div className="font-bold text-sm text-slate-900">
                  {st.title}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {st.description}
                </p>
                {st.rule && (
                  <div className="mt-2 p-2.5 rounded-xl bg-amber-100/70 border border-amber-200 text-amber-900 text-xs font-medium flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Invariant:</strong> {st.rule}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Frequently Asked Questions */}
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Transport Desk Q&amp;A
            </h3>
            {currentChapter.faq.map((item, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-white border border-slate-200">
                <div className="font-bold text-xs text-slate-900 flex items-start gap-2">
                  <HelpCircle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>{item.q}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 pl-5.5">
                  {item.a}
                </p>
              </div>
            ))}
          </div>

          {/* Setup Readiness Checklist */}
          <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Campus Launch Checklist
              </span>
              <span className="text-xs text-slate-400">
                {Object.values(checklist).filter(Boolean).length} of 5 completed
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {[
                { id: 'check-1', label: '1. Register primary campus & admin credentials' },
                { id: 'check-2', label: '2. Add initial vehicle fleet & document expiries' },
                { id: 'check-3', label: '3. Create morning pickup & afternoon drop-off routes' },
                { id: 'check-4', label: '4. Bulk upload student manifest via CSV' },
                { id: 'check-5', label: '5. Dispatch first test shift with driver PIN' },
              ].map((item) => (
                <label
                  key={item.id}
                  onClick={() => toggleCheck(item.id)}
                  className="flex items-center gap-2.5 cursor-pointer p-1.5 rounded-lg hover:bg-slate-800 transition"
                >
                  <input
                    type="checkbox"
                    checked={checklist[item.id] || false}
                    onChange={() => {}}
                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400 cursor-pointer"
                  />
                  <span className={checklist[item.id] ? 'line-through text-slate-400' : 'text-slate-200 font-medium'}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Bar */}
        <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-500 font-medium">
            Need operator training? Email <strong className="text-slate-700">support@schoolride.in</strong>
          </span>
          <button
            onClick={onClose}
            className="btn-navy-secondary px-5 py-2 text-xs font-bold"
          >
            Close Manual
          </button>
        </div>
      </div>
    </div>
  );
}
