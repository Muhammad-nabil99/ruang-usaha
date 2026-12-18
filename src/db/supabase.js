// Re-exports the Vite-compatible Supabase client from src/lib/supabaseClient.js
// (Vite uses import.meta.env.VITE_SUPABASE_* instead of process.env.SUPABASE_KEY in browser code).
export { supabase } from '../lib/supabaseClient';
