'use client';

import { useEffect } from 'react';
import {
  buildSchoolRideCssVariables,
  type SchoolRideThemeOverrides,
} from '@schoolride/types';

export const THEME_OVERRIDES_STORAGE_KEY = 'schoolride_theme_overrides';

export function applyThemeOverridesToDocument(overrides: SchoolRideThemeOverrides) {
  if (typeof document === 'undefined') return;
  const vars = buildSchoolRideCssVariables(overrides);
  const root = document.documentElement;
  Object.entries(vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
}

export function SchoolRideThemeSync() {
  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const raw = localStorage.getItem(THEME_OVERRIDES_STORAGE_KEY);
        if (!raw) {
          applyThemeOverridesToDocument({});
          return;
        }
        const parsed = JSON.parse(raw) as SchoolRideThemeOverrides;
        applyThemeOverridesToDocument(parsed);
      } catch {
        applyThemeOverridesToDocument({});
      }
    };

    try {
      const legacyOrg = localStorage.getItem('schoolride_org_name');
      if (legacyOrg && /transora/i.test(legacyOrg)) {
        localStorage.setItem('schoolride_org_name', legacyOrg.replace(/transora/gi, 'SchoolRide'));
        window.dispatchEvent(new Event('schoolride:org-updated'));
      }
      const rawSettings = localStorage.getItem('schoolride_org_settings');
      if (rawSettings && /transora/i.test(rawSettings)) {
        localStorage.setItem(
          'schoolride_org_settings',
          rawSettings.replace(/transora/gi, 'SchoolRide')
        );
      }
    } catch {
      // Ignore storage access errors
    }

    syncFromStorage();
    window.addEventListener('schoolride:theme-updated', syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener('schoolride:theme-updated', syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  return null;
}
