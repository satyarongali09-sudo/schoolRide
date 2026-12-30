/**
 * SchoolRide User Preferences Store (Zustand + SecureStorage)
 * Manages vernacular language (en/hi/te), hands-free driver spoken cues,
 * and Tier 2 optional notifications (Tier 1 mandatory custody & emergency alerts stay locked ON).
 */

import { create } from 'zustand';
import { SecureStorageAdapter } from '../utilities/storage';
import { translate, type AppLanguage, type TranslationKey } from '../i18n/translations';

const PREFS_STORAGE_KEY = 'schoolride_user_prefs_v1';

export interface PreferencesState {
  language: AppLanguage;
  spokenAudioCues: boolean;
  notifyApproaching: boolean;
  notifyAnnouncements: boolean;
  // Tier 1 mandatory alerts cannot be disabled per SR-AND-NOTIF-010
  readonly notifyCustody: true;
  readonly notifyEmergency: true;
  hydrated: boolean;

  hydratePreferences: () => Promise<void>;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  setSpokenAudioCues: (enabled: boolean) => Promise<void>;
  setNotifyApproaching: (enabled: boolean) => Promise<void>;
  setNotifyAnnouncements: (enabled: boolean) => Promise<void>;
}

async function persistPrefs(snapshot: {
  language: AppLanguage;
  spokenAudioCues: boolean;
  notifyApproaching: boolean;
  notifyAnnouncements: boolean;
}): Promise<void> {
  try {
    await SecureStorageAdapter.setItem(PREFS_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Safe no-op in non-native environments
  }
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  language: 'en',
  spokenAudioCues: true,
  notifyApproaching: true,
  notifyAnnouncements: true,
  notifyCustody: true,
  notifyEmergency: true,
  hydrated: false,

  hydratePreferences: async () => {
    try {
      const raw = await SecureStorageAdapter.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        set({
          language: parsed.language === 'hi' || parsed.language === 'te' ? parsed.language : 'en',
          spokenAudioCues: parsed.spokenAudioCues !== false,
          notifyApproaching: parsed.notifyApproaching !== false,
          notifyAnnouncements: parsed.notifyAnnouncements !== false,
          hydrated: true,
        });
        return;
      }
    } catch {
      // Fallback to defaults
    }
    set({ hydrated: true });
  },

  setLanguage: async (language) => {
    set({ language });
    const s = get();
    await persistPrefs({
      language,
      spokenAudioCues: s.spokenAudioCues,
      notifyApproaching: s.notifyApproaching,
      notifyAnnouncements: s.notifyAnnouncements,
    });
  },

  setSpokenAudioCues: async (spokenAudioCues) => {
    set({ spokenAudioCues });
    const s = get();
    await persistPrefs({
      language: s.language,
      spokenAudioCues,
      notifyApproaching: s.notifyApproaching,
      notifyAnnouncements: s.notifyAnnouncements,
    });
  },

  setNotifyApproaching: async (notifyApproaching) => {
    set({ notifyApproaching });
    const s = get();
    await persistPrefs({
      language: s.language,
      spokenAudioCues: s.spokenAudioCues,
      notifyApproaching,
      notifyAnnouncements: s.notifyAnnouncements,
    });
  },

  setNotifyAnnouncements: async (notifyAnnouncements) => {
    set({ notifyAnnouncements });
    const s = get();
    await persistPrefs({
      language: s.language,
      spokenAudioCues: s.spokenAudioCues,
      notifyApproaching: s.notifyApproaching,
      notifyAnnouncements,
    });
  },
}));

export const useTranslation = () => {
  const language = usePreferencesStore((s) => s.language);
  return {
    language,
    t: (key: TranslationKey) => translate(language, key),
  };
};
