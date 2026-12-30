/**
 * Centralized Brand Configuration Engine — SCHOOLRIDE
 * Derived from @schoolride/types so mobile & web share identical brand identity and credentials.
 */

import { SCHOOLRIDE_BRAND } from '@schoolride/types';

export interface ReleaseEntry {
  version: string;
  date: string;
  channel: 'STABLE' | 'RC' | 'PATCH';
  title: string;
  summary: string;
  highlights: {
    area: 'Dashboard' | 'Data Hub' | 'Android Apps' | 'Compliance & Security';
    text: string;
  }[];
}

export interface BrandConfig {
  name: string;
  displayName: string;
  shortName: string;
  tagline: string;
  headline: string;
  legalEntity: string;
  supportEmail: string;
  contactPhone: string;
  address: string;
  logoBadge: string;
  portalTitle: string;
  androidPackage: string;
  apkDownloadUrl: string;
  githubRepoUrl: string;
  updatesUrl: string;
  installUrl: string;
  apkVersion: string;
  apkReleaseDate: string;
  supportedLanguages: readonly { readonly code: string; readonly label: string }[];
  demoCredentials: typeof SCHOOLRIDE_BRAND.demoCredentials;
  subProducts: {
    command: string;
    fleet: string;
    guardian: string;
    driver: string;
    attendant: string;
    ops: string;
    intelligence: string;
  };
  releases: ReleaseEntry[];
}

const envAppName = process.env.NEXT_PUBLIC_APP_NAME?.trim();
const envApkUrl = process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL?.trim() || '';
const envGithubUrl = process.env.NEXT_PUBLIC_GITHUB_REPO_URL?.trim() || '';

export const BRAND: BrandConfig = {
  name: envAppName || SCHOOLRIDE_BRAND.name,
  displayName: SCHOOLRIDE_BRAND.displayName,
  shortName: envAppName ? envAppName.substring(0, 2).toUpperCase() : SCHOOLRIDE_BRAND.shortName,
  tagline: SCHOOLRIDE_BRAND.tagline,
  headline: SCHOOLRIDE_BRAND.headline,
  legalEntity: SCHOOLRIDE_BRAND.legalEntity,
  supportEmail: SCHOOLRIDE_BRAND.supportEmail,
  contactPhone: SCHOOLRIDE_BRAND.contactPhone,
  address: SCHOOLRIDE_BRAND.address,
  logoBadge: SCHOOLRIDE_BRAND.logoBadge,
  portalTitle: SCHOOLRIDE_BRAND.portalTitle,
  androidPackage: SCHOOLRIDE_BRAND.androidPackage,
  apkDownloadUrl: envApkUrl,
  githubRepoUrl: envGithubUrl,
  updatesUrl: '/updates',
  installUrl: '/download',
  apkVersion: 'v1.2.0',
  apkReleaseDate: 'December 2026',
  supportedLanguages: SCHOOLRIDE_BRAND.supportedLanguages,
  demoCredentials: SCHOOLRIDE_BRAND.demoCredentials,
  subProducts: {
    command: 'SchoolRide Command',
    fleet: 'SchoolRide Fleet',
    guardian: 'SchoolRide Parent Portal',
    driver: 'SchoolRide Driver Cabin',
    attendant: 'SchoolRide Attendant Terminal',
    ops: 'SchoolRide Ops',
    intelligence: 'SchoolRide Intelligence',
  },
  releases: [
    {
      version: 'v1.2.0',
      date: 'December 13, 2026',
      channel: 'STABLE',
      title: 'Interconnected App <-> Web Warm Pastel Design System & 6-Sheet Sync',
      summary:
        'Unified Mobile + Web design tokens via @schoolride/types, matching Warm Pastel School-Safety palette (#FAF7F2 Ivory & #F6BD41 Sunflower), Student Registration Tokens (SRT), and the 6th Custody & Handover PINs sheet.',
      highlights: [
        {
          area: 'Dashboard',
          text: 'Shared CSS variable theme engine synced directly with apps/mobile/src/theme — any color or font update applies across both app and website.',
        },
        {
          area: 'Data Hub',
          text: 'Added 6th Custody & Handover PINs sheet, Student Registration Token (SRT) auto-generation, and 1-click Load Mobile App Demo Pack.',
        },
        {
          area: 'Android Apps',
          text: 'Synchronized Driver Cabin, Attendant Terminal, and Parent Portal role badges, 3-language support (EN/HI/TE), and shared app icon.',
        },
        {
          area: 'Compliance & Security',
          text: 'Live AIS-140 grounding rules, DPDP Act 2023 custody verification, and portable JSON campus backups.',
        },
      ],
    },
    {
      version: 'v1.1.0',
      date: 'December 11, 2026',
      channel: 'STABLE',
      title: 'Interactive Spreadsheet Data Hub, Live Trip Dispatch & PWA Installation',
      summary:
        'Full inline cell editing, Excel (.xlsx/.csv) multi-sheet upload, clipboard paste, and Web Desktop/Tablet PWA installation.',
      highlights: [
        {
          area: 'Data Hub',
          text: 'Direct cell typing, Ctrl+V paste from Excel/Google Sheets, and real-time cell validation.',
        },
        {
          area: 'Dashboard',
          text: 'Interactive trip dispatch modal, boarding headcount controls, and child-safety trip reconciliation.',
        },
      ],
    },
    {
      version: 'v1.0.0',
      date: 'November 2, 2026',
      channel: 'STABLE',
      title: 'Initial SchoolRide Institutional Platform Release',
      summary:
        'Multi-tenant Supabase RLS schema, MapLibre GL route builder, and offline-first SQLite mobile client.',
      highlights: [
        {
          area: 'Compliance & Security',
          text: '3-attempt handover PIN lockout, multi-tenant campus isolation, and speed-gated driver HUD (>15 km/h).',
        },
      ],
    },
  ],
};
