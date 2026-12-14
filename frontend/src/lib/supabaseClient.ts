import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.warn('Supabase-Umgebungsvariablen fehlen. Bitte .env-Datei im Ordner frontend konfigurieren.');
}

// Login im localStorage speichern, damit er in allen Tabs und nach einem Neustart
// des Browsers gilt (vorher: sessionStorage = nur im einen Tab). Abmelden über „Logout“.
function pickAuthStorage(): Storage | undefined {
  try {
    const probe = '__eventhub_storage_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    // Bestehende Sitzung aus dem alten sessionStorage übernehmen, damit niemand
    // nach dem Update neu einloggen muss.
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token') && !localStorage.getItem(key)) {
        const value = sessionStorage.getItem(key);
        if (value) localStorage.setItem(key, value);
      }
    }
    return localStorage;
  } catch {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : undefined;
  }
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '', {
  auth: {
    storage: pickAuthStorage(),
    persistSession: true,
    autoRefreshToken: true,
  },
});
