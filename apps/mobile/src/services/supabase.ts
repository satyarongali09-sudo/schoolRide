/**
 * SchoolRide Mobile Supabase Client Instance
 * Configured with Android KeyStore backed SecureStorageAdapter.
 * NEVER embed service_role keys or secrets in this client.
 */

import { createClient } from '@supabase/supabase-js';
import { APP_CONFIG } from '../constants/config';
import { SecureStorageAdapter } from '../utilities/storage';

export const supabase = createClient(
  APP_CONFIG.SUPABASE_URL,
  APP_CONFIG.SUPABASE_ANON_KEY,
  {
    auth: {
      storage: SecureStorageAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
