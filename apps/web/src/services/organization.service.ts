import { createClient } from '@/lib/supabase/client';
import { withTimeout } from '@/lib/storage-sanitizer';

export interface OrganizationProfile {
  id: string;
  name: string;
  slug: string;
  institutionType: 'SCHOOL' | 'COLLEGE';
  contactPhone: string;
  geofenceRadius: number;
  apkDownloadUrl?: string;
  updatesUrl?: string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED';
  campusCount: number;
}

export interface OnboardingReadiness {
  percentage: number;
  steps: {
    key: string;
    label: string;
    completed: boolean;
    href: string;
  }[];
  isFullyOperational: boolean;
}

const SETTINGS_KEY = 'schoolride_org_settings';

export class OrganizationService {
  /**
   * Retrieves active organization profile with caching and fallback
   */
  static async getActiveOrganization(): Promise<OrganizationProfile> {
    let savedSettings: Partial<OrganizationProfile> = {};
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) savedSettings = JSON.parse(raw);
      } catch {
        // Fallback
      }
    }

    try {
      const supabase = createClient();
      const { data, error } = await withTimeout(
        supabase
          .from('organizations')
          .select(`
            id,
            name,
            slug,
            status,
            org_type,
            schools (
              id,
              name,
              code,
              contact_phone,
              geofence_radius_meters
            )
          `)
          .limit(1)
          .maybeSingle(),
        1500
      );

      if (data && !error) {
        const school = (data as any).schools?.[0];
        return {
          id: data.id,
          name: savedSettings.name || data.name || 'Your Institution',
          slug: data.slug || 'campus',
          institutionType:
            savedSettings.institutionType ||
            ((data as any).org_type === 'COLLEGE' ? 'COLLEGE' : 'SCHOOL'),
          contactPhone: savedSettings.contactPhone || school?.contact_phone || '',
          geofenceRadius:
            savedSettings.geofenceRadius || Number(school?.geofence_radius_meters || 250),
          apkDownloadUrl: savedSettings.apkDownloadUrl || '',
          updatesUrl: savedSettings.updatesUrl || '',
          status: (data as any).status || 'ACTIVE',
          campusCount: (data as any).schools?.length || 1,
        };
      }
    } catch (err) {
      console.warn('[OrganizationService] Database resolution notice:', err);
    }

    const rawSavedName =
      typeof window !== 'undefined' ? localStorage.getItem('schoolride_org_name') : null;
    const savedName = rawSavedName
      ? rawSavedName.replace(/Transora/gi, 'SchoolRide')
      : null;
    if (typeof window !== 'undefined' && rawSavedName && savedName && savedName !== rawSavedName) {
      localStorage.setItem('schoolride_org_name', savedName);
    }
    const cleanSettingsName = savedSettings.name
      ? savedSettings.name.replace(/Transora/gi, 'SchoolRide')
      : undefined;
    const savedType =
      typeof window !== 'undefined'
        ? (localStorage.getItem('schoolride_org_type') as 'SCHOOL' | 'COLLEGE' | null)
        : null;

    return {
      id: 'org-local-default',
      name: cleanSettingsName || savedName || 'Your Institution',
      slug: 'campus',
      institutionType: savedSettings.institutionType || savedType || 'SCHOOL',
      contactPhone: savedSettings.contactPhone || '',
      geofenceRadius: savedSettings.geofenceRadius || 250,
      apkDownloadUrl: savedSettings.apkDownloadUrl || '',
      updatesUrl: savedSettings.updatesUrl || '',
      status: 'ACTIVE',
      campusCount: 1,
    };
  }

  /**
   * Updates organization settings and notifies UI listeners immediately
   */
  static async updateSettings(updates: {
    name: string;
    institutionType: 'SCHOOL' | 'COLLEGE';
    contactPhone?: string;
    geofenceRadius?: number;
    apkDownloadUrl?: string;
    updatesUrl?: string;
  }): Promise<boolean> {
    if (typeof window !== 'undefined') {
      localStorage.setItem('schoolride_org_name', updates.name);
      localStorage.setItem('schoolride_org_type', updates.institutionType);
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(updates));
      window.dispatchEvent(new Event('schoolride:org-updated'));
    }

    try {
      const supabase = createClient();
      await withTimeout(
        supabase.from('organizations').update({ name: updates.name }).limit(1),
        1500
      );
      if (updates.contactPhone || updates.geofenceRadius) {
        await withTimeout(
          supabase
            .from('schools')
            .update({
              ...(updates.contactPhone ? { contact_phone: updates.contactPhone } : {}),
              ...(updates.geofenceRadius ? { geofence_radius_meters: updates.geofenceRadius } : {}),
            })
            .limit(1),
          1500
        );
      }
      return true;
    } catch {
      return true;
    }
  }

  /**
   * Calculates real onboarding completion percentage
   */
  static async computeReadiness(stats: {
    studentCount: number;
    fleetCount: number;
    driverCount: number;
    routeCount: number;
    assignedCount: number;
  }): Promise<OnboardingReadiness> {
    const steps = [
      {
        key: 'profile',
        label: 'Institutional Profile',
        completed: true,
        href: '/institution/settings',
      },
      {
        key: 'fleet',
        label: 'Fleet & Buses Registered',
        completed: stats.fleetCount > 0,
        href: '/institution/fleet',
      },
      {
        key: 'crew',
        label: 'Drivers & Escorts Approved',
        completed: stats.driverCount > 0,
        href: '/institution/drivers',
      },
      {
        key: 'routes',
        label: 'GIS Route Corridors Mapped',
        completed: stats.routeCount > 0,
        href: '/institution/routes',
      },
      {
        key: 'students',
        label: 'Student Roster Ingested',
        completed: stats.studentCount > 0,
        href: '/institution/data-center',
      },
      {
        key: 'assignments',
        label: 'Student Stop Mappings Configured',
        completed: stats.assignedCount > 0,
        href: '/institution/routes/assign',
      },
    ];

    const completedCount = steps.filter((s) => s.completed).length;
    const percentage = Math.round((completedCount / steps.length) * 100);

    return {
      percentage,
      steps,
      isFullyOperational: percentage === 100,
    };
  }
}
