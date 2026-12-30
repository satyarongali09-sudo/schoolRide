/**
 * Hands-Free Vernacular Spoken Audio Cues for Drivers (DRV-04)
 * Uses expo-speech in en-IN / hi-IN / te-IN so drivers never need to look at the screen.
 */

import * as Speech from 'expo-speech';
import { translate, type AppLanguage } from '../i18n/translations';
import { usePreferencesStore } from '../stores/usePreferencesStore';

const LOCALE_MAP: Record<AppLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
};

class SpeechService {
  private lastSpokenAt = 0;

  private speakInternal(text: string, lang?: AppLanguage): void {
    const prefs = usePreferencesStore.getState();
    if (!prefs.spokenAudioCues) return;

    const now = Date.now();
    if (now - this.lastSpokenAt < 2500) return;
    this.lastSpokenAt = now;

    const effectiveLang = lang || prefs.language;
    try {
      Speech.stop();
      Speech.speak(text, {
        language: LOCALE_MAP[effectiveLang],
        rate: 0.95,
        pitch: 1.0,
      });
    } catch {
      // Safe no-op in headless/test environments
    }
  }

  public announceStopApproaching(stopName: string, lang?: AppLanguage): void {
    const effective = lang || usePreferencesStore.getState().language;
    const prefix = translate(effective, 'approachingSpoken');
    this.speakInternal(`${prefix}: ${stopName}`, effective);
  }

  public announceStopArrived(stopName: string, lang?: AppLanguage): void {
    const effective = lang || usePreferencesStore.getState().language;
    const prefix = translate(effective, 'arrivedSpoken');
    this.speakInternal(`${prefix}: ${stopName}`, effective);
  }

  public announceGpsLost(lang?: AppLanguage): void {
    const effective = lang || usePreferencesStore.getState().language;
    this.speakInternal(translate(effective, 'gpsLostSpoken'), effective);
  }

  public announceThermalWarning(lang?: AppLanguage): void {
    const effective = lang || usePreferencesStore.getState().language;
    this.speakInternal(translate(effective, 'thermalSpoken'), effective);
  }

  public stop(): void {
    try {
      Speech.stop();
    } catch {
      // Ignore
    }
  }
}

export const speechService = new SpeechService();
