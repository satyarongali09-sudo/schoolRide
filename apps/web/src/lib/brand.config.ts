/**
 * Centralized Brand Configuration Engine — TRANSORA
 * Institutional Mobility Intelligence Platform
 */

export interface BrandConfig {
  name: string;
  shortName: string;
  tagline: string;
  headline: string;
  legalEntity: string;
  supportEmail: string;
  contactPhone: string;
  address: string;
  logoBadge: string;
  portalTitle: string;
  apkDownloadUrl: string;
  apkVersion: string;
  apkReleaseDate: string;
  subProducts: {
    command: string;
    fleet: string;
    guardian: string;
    driver: string;
    attendant: string;
    ops: string;
    intelligence: string;
  };
}

const envAppName = process.env.NEXT_PUBLIC_APP_NAME?.trim();

export const BRAND: BrandConfig = {
  name: envAppName || 'TRANSORA',
  shortName: envAppName ? envAppName.substring(0, 2).toUpperCase() : 'TR',
  tagline: 'Every Route. Every Fleet. Every Journey. Under Control.',
  headline: 'Institutional Mobility Intelligence Platform',
  legalEntity: 'Transora Mobility Technologies Pvt. Ltd.',
  supportEmail: 'onboarding@transora.in',
  contactPhone: '+91 (080) 4567-8900',
  address: 'Outer Ring Road, Bengaluru, Karnataka 560103, India',
  logoBadge: 'Mobility Platform',
  portalTitle: 'Transora Command & Operations Centre',
  apkDownloadUrl: '/downloads/transora-v1.0.apk',
  apkVersion: 'v1.0.4-rc2',
  apkReleaseDate: 'November 2026',
  subProducts: {
    command: 'Transora Command',
    fleet: 'Transora Fleet',
    guardian: 'Transora Guardian',
    driver: 'Transora Driver',
    attendant: 'Transora Attendant',
    ops: 'Transora Ops',
    intelligence: 'Transora Intelligence',
  },
};
