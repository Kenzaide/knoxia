
import { createClient } from '@supabase/supabase-js';

const env = import.meta.env || {};

const supabaseUrl = env.VITE_SUPABASE_URL?.trim();
const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const LOCAL_DEMO_ENABLED =
  env.DEV &&
  env.VITE_ALLOW_DEMO_LOGIN === 'true';

const hasRealSupabaseConfig =
  !!supabaseUrl &&
  !!supabaseKey &&
  !supabaseUrl.includes('YOUR-PROJECT-REF') &&
  !supabaseKey.includes('your-publishable-key');

if (!hasRealSupabaseConfig && !LOCAL_DEMO_ENABLED) {
  console.warn('KNOXIA: Supabase is not configured.');
}

export const supabase = hasRealSupabaseConfig
  ? createClient(supabaseUrl, supabaseKey)
  : null;
