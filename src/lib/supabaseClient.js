import { createClient } from '@supabase/supabase-js';

// ────────────────────────────────────────────────────────────────────
// Supabase connection
//
// These two values come from your Supabase project:
//   Project URL      → Settings → Data API → Project URL
//   Publishable key  → Settings → API Keys → Publishable key
//
// They are read from environment variables (see the .env file in the
// project root). The publishable/anon key is safe to expose in frontend
// code — row-level security in the database protects each user's data.
// ────────────────────────────────────────────────────────────────────

import { SUPABASE_CONFIG } from './supabaseConfig';

// Prefer env vars (for proper deployments); fall back to the simple
// config file that you can edit directly (easier for quick setups).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || SUPABASE_CONFIG.url;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY || SUPABASE_CONFIG.key;

if (!supabaseUrl || !supabaseKey) {
  // Helpful message during development if the .env file is missing
  console.error(
    'Missing Supabase config. Create a .env file in the project root with ' +
      'VITE_SUPABASE_URL and VITE_SUPABASE_KEY. See .env.example.'
  );
}

export const supabase = createClient(supabaseUrl ?? '', supabaseKey ?? '');

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
