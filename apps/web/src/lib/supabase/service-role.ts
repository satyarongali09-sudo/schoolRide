import { createClient as createSupabaseClient, SupabaseClient } from '@supabase/supabase-js';
import { getAppEnv } from '../env';

/**
 * Privileged Service-Role Supabase Client
 * 
 * SECURITY MANDATE:
 * The existing local development Supabase secret has been flagged as COMPROMISED.
 * Privileged operations (bypassing RLS, admin operations, destructive migrations)
 * are strictly blocked until a new REPLACEMENT_SUPABASE_SERVICE_ROLE_KEY is supplied.
 */

export function isPrivilegedKeyAvailable(): boolean {
  // Check for the clean replacement key first
  if (process.env.REPLACEMENT_SUPABASE_SERVICE_ROLE_KEY) {
    return true;
  }

  // If marked compromised or in default dev state, reject privileged access
  if (process.env.SUPABASE_SECRET_COMPROMISED === 'true') {
    return false;
  }

  const env = getAppEnv();
  return Boolean(
    env.supabaseServiceRoleKey && 
    !env.supabaseServiceRoleKey.includes('fake') &&
    !env.supabaseServiceRoleKey.includes('compromised')
  );
}

export function createServiceRoleClient(): SupabaseClient {
  const env = getAppEnv();

  // Prefer the clean replacement key once generated
  const activeServiceKey = 
    process.env.REPLACEMENT_SUPABASE_SERVICE_ROLE_KEY || 
    (process.env.SUPABASE_SECRET_COMPROMISED !== 'true' ? env.supabaseServiceRoleKey : null);

  if (!activeServiceKey) {
    console.warn(
      '[SECURITY AUDIT] Privileged operation guarded: SUPABASE_SERVICE_ROLE_KEY is marked COMPROMISED. ' +
      'Awaiting REPLACEMENT_SUPABASE_SERVICE_ROLE_KEY. Operating in read-only / client-scoped mode.'
    );
    // Return client configured with anon publishable key under Row Level Security
    return createSupabaseClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return createSupabaseClient(env.supabaseUrl, activeServiceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
