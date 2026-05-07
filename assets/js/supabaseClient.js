import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

// Preencha com as chaves públicas do seu projeto Supabase.
// No painel novo do Supabase, a chave pública pode aparecer como "publishable key".
// Ela substitui a antiga "anon public key" para uso no front-end.
// Nunca coloque SERVICE_ROLE_KEY ou SECRET KEY no front-end.
export const SUPABASE_URL = window.CONCRETO_SUPABASE_URL || 'https://ktzrrdcyruqgbqrtbhyj.supabase.co';
export const SUPABASE_ANON_KEY = window.CONCRETO_SUPABASE_ANON_KEY || 'sb_publishable_pEf0MPfjFCPR_4iqef0-Nw_TCK7OJN7';

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('SEU-PROJETO') &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_ANON_KEY.includes('SUA_ANON_KEY') &&
  !SUPABASE_ANON_KEY.includes('COLE_A_PUBLISHABLE_KEY');

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

export function requireSupabaseConfig() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase não configurado. Edite assets/js/supabaseClient.js com SUPABASE_URL e SUPABASE_ANON_KEY.');
  }
}
