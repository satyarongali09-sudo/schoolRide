/**
 * Environment Configuration Validator & Resolver
 * Validates presence of Supabase, MapTiler, and API Gateway configurations at startup.
 */

export interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string | null;
  mapTilerKey: string | null;
  mapStyleUrl: string;
  mapWorkerUrl: string;
  apiBaseUrl: string;
  isConfigured: boolean;
  isMapTilerConfigured: boolean;
  isPrivilegedSecretAvailable: boolean;
}

export function getAppEnv(): AppEnv {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321').trim();
  
  // Accept either NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const supabaseAnonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    'fake_anon_key_for_dev'
  ).trim();

  // Read replacement key first, or flag as null if compromised
  const isCompromised = process.env.SUPABASE_SECRET_COMPROMISED === 'true';
  const supabaseServiceRoleKey = 
    process.env.REPLACEMENT_SUPABASE_SERVICE_ROLE_KEY ||
    (!isCompromised ? process.env.SUPABASE_SERVICE_ROLE_KEY || null : null);

  const mapTilerKey = process.env.NEXT_PUBLIC_MAPTILER_KEY || null;

  // Determine vector tile style URL: prioritize MapTiler if key provided, else custom style/tiles, else demo tiles
  let mapStyleUrl = 
    process.env.NEXT_PUBLIC_MAPLIBRE_STYLE_URL || 
    process.env.NEXT_PUBLIC_MAPLIBRE_TILES_URL || 
    'https://demotiles.maplibre.org/style.json';

  if (mapTilerKey) {
    mapStyleUrl = `https://api.maptiler.com/maps/streets-v2/style.json?key=${mapTilerKey}`;
  }

  const mapWorkerUrl = process.env.NEXT_PUBLIC_MAPLIBRE_WORKER_URL || '/maplibre-gl-worker.mjs';
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000/api/v1';

  const isConfigured = 
    !supabaseUrl.includes('127.0.0.1') && 
    !supabaseUrl.includes('your-project') &&
    !supabaseAnonKey.includes('fake');

  const isMapTilerConfigured = Boolean(mapTilerKey && !mapTilerKey.includes('placeholder'));
  const isPrivilegedSecretAvailable = Boolean(supabaseServiceRoleKey && !supabaseServiceRoleKey.includes('fake'));

  return {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    mapTilerKey,
    mapStyleUrl,
    mapWorkerUrl,
    apiBaseUrl,
    isConfigured,
    isMapTilerConfigured,
    isPrivilegedSecretAvailable,
  };
}
