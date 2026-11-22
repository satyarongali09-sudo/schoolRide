import { createBrowserClient } from '@supabase/ssr';
import { getAppEnv } from '../env';

export function createClient() {
  const env = getAppEnv();
  return createBrowserClient(env.supabaseUrl, env.supabaseAnonKey);
}
