import { createClient } from '@supabase/supabase-js'
import { PROJECT } from './project'

/** Die Tests setzen eine eigene Adresse, damit sie nie echte Daten berühren. */
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL ?? PROJECT.url, PROJECT.key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'kleiderschrank.anmeldung' },
})

export const BUCKET = 'bilder'
