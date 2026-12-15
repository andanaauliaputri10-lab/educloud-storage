import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isValidSupabaseUrl(value: string): boolean {
  if (!value || value.includes('YOUR_PROJECT_REF')) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidAnonKey(value: string): boolean {
  if (!value || value.includes('YOUR_SUPABASE_ANON')) return false;
  return value.length >= 20;
}

export const isSupabaseConfigured = isValidSupabaseUrl(rawUrl) && isValidAnonKey(rawAnonKey);

export const useEdgeFunctions =
  (import.meta.env.VITE_USE_EDGE_FUNCTIONS as string | undefined)?.trim().toLowerCase() === 'true';

export const supabaseConfigSummary = {
  hasUrl: isValidSupabaseUrl(rawUrl),
  hasAnonKey: isValidAnonKey(rawAnonKey),
  projectHost: isValidSupabaseUrl(rawUrl) ? new URL(rawUrl).host : null,
};

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Konfigurasi Supabase belum tersedia. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada file .env atau Environment Variables.',
    );
  }
  if (!cachedClient) {
    cachedClient = createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}
