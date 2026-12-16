import { createClient } from '@supabase/supabase-js';
import { dexieAuthStorage } from './authStorage';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: dexieAuthStorage,
    persistSession: true,
    autoRefreshToken: true,
  },
});
