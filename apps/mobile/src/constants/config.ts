/**
 * SchoolRide Mobile Client Configuration
 * Single source of truth for runtime environment variables and application constants.
 * Never store service-role or secret keys in this client file.
 */

/**
 * SchoolRide Mobile Client Configuration
 * Single source of truth for runtime environment variables and application constants.
 * Never store service-role or secret keys in this client file.
 */

// Explicit compile-time & runtime assertion against service role keys in mobile client
if (typeof process !== 'undefined' && process.env) {
  if (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    (process.env as Record<string, string | undefined>).EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY
  ) {
    throw new Error(
      '[FATAL SECURITY VIOLATION] SUPABASE_SERVICE_ROLE_KEY must NEVER be present in the mobile application bundle!'
    );
  }
}

function getValidatedSupabaseConfig(): { url: string; anonKey: string } {
  const url =
    process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://kgzmxozajbpqkjxpbmtt.supabase.co';
  const anonKey =
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtnem14b3phamJwcWtqeHBibXR0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2MjMyNzksImV4cCI6MjEwOTE5OTI3OX0.ObMgHp6SCh98XRtyEJzQUy9A_cMH3gp03lPr7b-kYhw';

  if (!url || !url.startsWith('http')) {
    throw new Error(
      '[SchoolRide Config Error] EXPO_PUBLIC_SUPABASE_URL is missing or invalid. Please check your environment configuration.'
    );
  }

  if (!anonKey || anonKey.length < 20) {
    throw new Error(
      '[SchoolRide Config Error] EXPO_PUBLIC_SUPABASE_ANON_KEY is missing or invalid. Please check your environment configuration.'
    );
  }

  return { url, anonKey };
}

const supabaseConfig = getValidatedSupabaseConfig();

export const APP_CONFIG = {
  APP_NAME: 'SchoolRide',
  APP_VERSION: '1.0.0',
  PLATFORM: 'android',

  // Supabase Public API Configuration
  SUPABASE_URL: supabaseConfig.url,
  SUPABASE_ANON_KEY: supabaseConfig.anonKey,

  // Backend API URL
  API_BASE_URL: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1',

  // Secure Storage Keys
  STORAGE_KEYS: {
    SUPABASE_AUTH_TOKEN: 'schoolride_supabase_auth_token_v1',
    ACTIVE_ROLE: 'schoolride_active_role_v1',
    SHIFT_PIN_PREF: 'schoolride_shift_pin_pref_v1',
    LAST_KNOWN_PHONE: 'schoolride_last_phone_v1',
  },

  // Auth & Session Timeouts
  AUTH: {
    OTP_LENGTH: 6,
    RESEND_OTP_COOLDOWN_SECONDS: 60,
    SHIFT_PIN_LENGTH: 4,
    MAX_SHIFT_PIN_ATTEMPTS: 5,
  },
} as const;
