'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Header } from '@/components/layout/Header';
import { Save, Download, Upload, Trash2, Palette, RotateCcw, Check } from 'lucide-react';
import { OrganizationService } from '@/services';
import { ToastBanner, type ToastState } from '@/components/ui/ToastBanner';
import {
  SCHOOLRIDE_COLORS,
  SCHOOLRIDE_THEME_PRESETS,
  SCHOOLRIDE_TYPOGRAPHY,
  type SchoolRideThemeOverrides,
} from '@schoolride/types';
import {
  THEME_OVERRIDES_STORAGE_KEY,
  applyThemeOverridesToDocument,
} from '@/components/theme/SchoolRideThemeSync';

const FONT_OPTIONS = [
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta Sans (Default App Sync)',
    fontSans: SCHOOLRIDE_TYPOGRAPHY.fontFamily.webSans,
    fontDisplay: SCHOOLRIDE_TYPOGRAPHY.fontFamily.webDisplay,
  },
  {
    id: 'inter-clean',
    label: 'Inter + Outfit Geometric',
    fontSans: '"Inter", system-ui, -apple-system, sans-serif',
    fontDisplay: '"Outfit", "Inter", system-ui, sans-serif',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans Editorial',
    fontSans: '"DM Sans", system-ui, -apple-system, sans-serif',
    fontDisplay: '"Plus Jakarta Sans", "DM Sans", sans-serif',
  },
];

export default function SettingsPage() {
  const [orgName, setOrgName] = useState('Your Institution');
  const [orgType, setOrgType] = useState<'SCHOOL' | 'COLLEGE'>('SCHOOL');
  const [contactPhone, setContactPhone] = useState('');
  const [geofenceRadius, setGeofenceRadius] = useState(250);
  const [apkDownloadUrl, setApkDownloadUrl] = useState('');
  const [updatesUrl, setUpdatesUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Interconnected App <-> Web Design System state
  const [activePresetId, setActivePresetId] = useState<string>('pastel-sunflower');
  const [themePrimary, setThemePrimary] = useState<string>(SCHOOLRIDE_COLORS.primary);
  const [themeBackground, setThemeBackground] = useState<string>(SCHOOLRIDE_COLORS.background);
  const [themeSurface, setThemeSurface] = useState<string>(SCHOOLRIDE_COLORS.surface);
  const [selectedFontId, setSelectedFontId] = useState<string>('plus-jakarta');

  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    OrganizationService.getActiveOrganization().then((org) => {
      setOrgName(org.name);
      setOrgType(org.institutionType);
      setContactPhone(org.contactPhone);
      setGeofenceRadius(org.geofenceRadius);
      setApkDownloadUrl(org.apkDownloadUrl || '');
      setUpdatesUrl(org.updatesUrl || '');
    });

    try {
      const rawTheme = localStorage.getItem(THEME_OVERRIDES_STORAGE_KEY);
      if (rawTheme) {
        const parsed = JSON.parse(rawTheme) as SchoolRideThemeOverrides;
        if (parsed.primary) setThemePrimary(parsed.primary);
        if (parsed.background) setThemeBackground(parsed.background);
        if (parsed.surface) setThemeSurface(parsed.surface);
        if (parsed.fontSans) {
          const matchedFont = FONT_OPTIONS.find((f) => f.fontSans === parsed.fontSans);
          if (matchedFont) setSelectedFontId(matchedFont.id);
        }
        const matchedPreset = Object.values(SCHOOLRIDE_THEME_PRESETS).find(
          (p) => p.overrides.primary?.toUpperCase() === parsed.primary?.toUpperCase()
        );
        if (matchedPreset) setActivePresetId(matchedPreset.id);
      }
    } catch {
      // Ignore malformed stored theme
    }
  }, []);

  const persistAndApplyTheme = (overrides: SchoolRideThemeOverrides, label: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(THEME_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
      applyThemeOverridesToDocument(overrides);
      window.dispatchEvent(new Event('schoolride:theme-updated'));
    }
    setToast({
      type: 'success',
      message: `${label} applied across Web Control Centre (synced from @schoolride/types).`,
    });
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = SCHOOLRIDE_THEME_PRESETS[presetId];
    if (!preset) return;
    setActivePresetId(presetId);
    setThemePrimary(preset.overrides.primary || SCHOOLRIDE_COLORS.primary);
    setThemeBackground(preset.overrides.background || SCHOOLRIDE_COLORS.background);
    setThemeSurface(preset.overrides.surface || SCHOOLRIDE_COLORS.surface);
    persistAndApplyTheme(preset.overrides, `Theme preset "${preset.label}"`);
  };

  const handleApplyCustomTheme = () => {
    const fontChoice = FONT_OPTIONS.find((f) => f.id === selectedFontId) || FONT_OPTIONS[0];
    const customOverrides: SchoolRideThemeOverrides = {
      primary: themePrimary,
      background: themeBackground,
      surface: themeSurface,
      fontSans: fontChoice.fontSans,
      fontDisplay: fontChoice.fontDisplay,
    };
    setActivePresetId('custom');
    persistAndApplyTheme(customOverrides, 'Custom SCHOOLRIDE Design Tokens');
  };

  const handleResetThemeToMobileDefault = () => {
    const def = SCHOOLRIDE_THEME_PRESETS['pastel-sunflower'];
    setActivePresetId('pastel-sunflower');
    setThemePrimary(SCHOOLRIDE_COLORS.primary);
    setThemeBackground(SCHOOLRIDE_COLORS.background);
    setThemeSurface(SCHOOLRIDE_COLORS.surface);
    setSelectedFontId('plus-jakarta');
    if (typeof window !== 'undefined') {
      localStorage.removeItem(THEME_OVERRIDES_STORAGE_KEY);
      applyThemeOverridesToDocument(def.overrides);
      window.dispatchEvent(new Event('schoolride:theme-updated'));
    }
    setToast({
      type: 'info',
      message: 'Restored official SCHOOLRIDE Mobile App Warm Pastel defaults.',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await OrganizationService.updateSettings({
      name: orgName.trim() || 'Your Institution',
      institutionType: orgType,
      contactPhone: contactPhone.trim(),
      geofenceRadius,
      apkDownloadUrl: apkDownloadUrl.trim(),
      updatesUrl: updatesUrl.trim(),
    });
    setSaving(false);
    setToast({
      type: 'success',
      message: 'Campus configurations & release hyperlinks saved across dashboard.',
    });
  };

  const handleExportBackup = () => {
    if (typeof window === 'undefined') return;
    const keys = [
      'schoolride_saved_students',
      'schoolride_saved_fleet',
      'schoolride_saved_drivers',
      'schoolride_saved_attendants',
      'schoolride_saved_routes',
      'schoolride_saved_assignments',
      'schoolride_saved_custody',
      'schoolride_saved_trips',
      'schoolride_org_settings',
      'schoolride_org_name',
      'schoolride_org_type',
      'schoolride_theme_overrides',
    ];
    const snapshot: Record<string, unknown> = {
      exportedAt: new Date().toISOString(),
      platform: 'SCHOOLRIDE Control Centre',
      data: {},
    };
    const dataMap: Record<string, unknown> = {};
    keys.forEach((k) => {
      const raw = localStorage.getItem(k);
      if (raw !== null) {
        try {
          dataMap[k] = JSON.parse(raw);
        } catch {
          dataMap[k] = raw;
        }
      }
    });
    snapshot.data = dataMap;

    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `schoolride_campus_backup_${new Date().toISOString().slice(0, 10)}.json`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast({ type: 'success', message: 'Downloaded full campus workspace JSON backup.' });
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      const entries = Object.entries(parsed?.data || {});
      if (entries.length === 0) {
        throw new Error('Backup file contains no campus data.');
      }
      entries.forEach(([key, val]) => {
        if (key.startsWith('schoolride_')) {
          localStorage.setItem(key, typeof val === 'string' ? val : JSON.stringify(val));
        }
      });
      window.dispatchEvent(new Event('schoolride:org-updated'));
      setToast({
        type: 'success',
        message: `Restored ${entries.length} campus datasets from backup.`,
      });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Invalid backup JSON file.' });
    }
  };

  const handleResetWorkspace = () => {
    if (typeof window === 'undefined') return;
    [
      'schoolride_saved_students',
      'schoolride_saved_fleet',
      'schoolride_saved_drivers',
      'schoolride_saved_attendants',
      'schoolride_saved_routes',
      'schoolride_saved_assignments',
      'schoolride_saved_custody',
      'schoolride_saved_trips',
    ].forEach((k) => localStorage.removeItem(k));
    setToast({
      type: 'info',
      message: 'Cleared local campus tables. Upload fresh sheets in the Data Hub anytime.',
    });
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[var(--sr-bg)] font-sans">
      <Header
        title="Institution & Campus Settings"
        subtitle="Manage campus identity, geofencing, release hyperlinks, and workspace backups"
      />

      <div className="p-6 max-w-4xl mx-auto w-full space-y-6">
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 shadow-sm"
        >
          {/* Section 1 */}
          <div className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono pb-2 border-b border-slate-100 flex items-center justify-between">
              <span>1. Institutional Identity</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                {orgType}
              </span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Campus / Institution Name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Institution Category
                </label>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value as 'SCHOOL' | 'COLLEGE')}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-medium"
                >
                  <option value="SCHOOL">K-12 School</option>
                  <option value="COLLEGE">College / University</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Transport Control Phone Number
              </label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono"
              />
            </div>
          </div>

          {/* Section 2: Geofencing & Telemetry */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono pb-2 border-b border-slate-100">
              2. Campus Geofencing &amp; AIS-140 Parameters
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Arrival Geofence Radius (Meters)
                </label>
                <input
                  type="number"
                  min={50}
                  max={1000}
                  value={geofenceRadius}
                  onChange={(e) => setGeofenceRadius(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Recommended: 200m - 300m for urban campuses
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Speed Enforcement Threshold
                </label>
                <input
                  type="text"
                  disabled
                  value="110 km/h (Statutory Limit)"
                  className="w-full bg-slate-100 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-500 font-mono cursor-not-allowed"
                />
                <p className="text-[11px] text-slate-400 mt-1">Mandated by CMVR Rule 125H</p>
              </div>
            </div>
          </div>

          {/* Section 3: Installation & Updates Hyperlinks */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono pb-2 border-b border-slate-100">
              3. Release &amp; Installation Hyperlinks (Top Bar)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Direct Android APK URL (Optional)
                </label>
                <input
                  type="url"
                  value={apkDownloadUrl}
                  onChange={(e) => setApkDownloadUrl(e.target.value)}
                  placeholder="https://github.com/.../releases/latest/download/schoolride.apk"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Custom Updates / Changelog URL (Optional)
                </label>
                <input
                  type="text"
                  value={updatesUrl}
                  onChange={(e) => setUpdatesUrl(e.target.value)}
                  placeholder="/updates"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center space-x-2 transition shadow-sm"
            >
              <Save className="w-4 h-4 text-amber-400" />
              <span>{saving ? 'Saving...' : 'Save Configurations'}</span>
            </button>
          </div>
        </form>

        {/* Section 4: Interconnected App <-> Web Design System */}
        <div className="bg-[var(--sr-surface)] border border-[var(--sr-border)] rounded-xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-amber-600" />
                <span>4. Interconnected App &harr; Web Design System (@schoolride/types)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Powered by <code className="font-mono text-slate-700">packages/types/src/design-system.ts</code>. Colors, warm pastel canvases, and typography stay synchronized with the SCHOOLRIDE Android app.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetThemeToMobileDefault}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Mobile App Defaults</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.values(SCHOOLRIDE_THEME_PRESETS).map((preset) => {
              const selected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                    selected
                      ? 'border-amber-500 bg-[#FEF6DF]/60 ring-1 ring-amber-400'
                      : 'border-[var(--sr-border)] bg-[var(--sr-surface)] hover:border-amber-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{preset.label}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{preset.description}</p>
                  <div className="flex items-center gap-1.5 mt-2.5">
                    <span
                      className="w-4 h-4 rounded-full border border-slate-300"
                      style={{ backgroundColor: preset.overrides.primary || SCHOOLRIDE_COLORS.primary }}
                    />
                    <span
                      className="w-4 h-4 rounded-full border border-slate-300"
                      style={{ backgroundColor: preset.overrides.background || SCHOOLRIDE_COLORS.background }}
                    />
                    <span
                      className="w-4 h-4 rounded-full border border-slate-300"
                      style={{ backgroundColor: preset.overrides.surface || SCHOOLRIDE_COLORS.surface }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Primary Brand Accent
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themePrimary}
                  onChange={(e) => setThemePrimary(e.target.value)}
                  className="w-9 h-8 rounded border border-slate-300 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={themePrimary}
                  onChange={(e) => setThemePrimary(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Canvas Background
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themeBackground}
                  onChange={(e) => setThemeBackground(e.target.value)}
                  className="w-9 h-8 rounded border border-slate-300 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={themeBackground}
                  onChange={(e) => setThemeBackground(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Card Surface
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themeSurface}
                  onChange={(e) => setThemeSurface(e.target.value)}
                  className="w-9 h-8 rounded border border-slate-300 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={themeSurface}
                  onChange={(e) => setThemeSurface(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Typography Font Stack
              </label>
              <select
                value={selectedFontId}
                onChange={(e) => setSelectedFontId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="text-slate-500 font-medium mr-1">Shared Mobile Role Badges:</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FEF6DF] text-[#9A6E04] border border-[#F3CF7A]">
                Driver {SCHOOLRIDE_COLORS.roleDriver}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAF7F1] text-[#1D7A59] border border-[#B2E1CE]">
                Attendant {SCHOOLRIDE_COLORS.roleAttendant}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EDF4FC] text-[#2F6CB0] border border-[#BDDAF7]">
                Parent {SCHOOLRIDE_COLORS.roleParent}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F3EFFB] text-[#644AA8] border border-[#D4C8F2]">
                Admin {SCHOOLRIDE_COLORS.lavender}
              </span>
            </div>

            <button
              type="button"
              onClick={handleApplyCustomTheme}
              className="btn-amber-primary px-4 py-2 text-xs font-bold cursor-pointer"
            >
              Apply Design Tokens Live
            </button>
          </div>
        </div>

        {/* Section 5: Backup & Workspace Management */}
        <div className="bg-[var(--sr-surface)] border border-[var(--sr-border)] rounded-xl p-6 sm:p-8 space-y-4 shadow-sm">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
              5. Campus Data Backup &amp; Portability
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Export all students, fleet, crew, routes, and assignments as a single portable JSON snapshot or restore from a backup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportBackup}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Campus Backup (.json)</span>
            </button>

            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs inline-flex items-center gap-2 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Restore Backup (.json)</span>
            </button>

            <button
              type="button"
              onClick={handleResetWorkspace}
              className="px-4 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs inline-flex items-center gap-2 transition ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Local Tables</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
