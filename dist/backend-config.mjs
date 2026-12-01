// Accounts and admin panel configuration.
// mode: 'off'      — no accounts; the site works exactly as a static explorer.
//       'demo'     — accounts, lists and admin edits live only in this browser (for review).
//       'supabase' — real accounts. Fill url and anonKey from Supabase → Project Settings → API.
// The anon key is public by design; access is protected by the row-level security in supabase/schema.sql.
// Never put the service_role key here.
export const backendConfig = {
  mode: 'demo',
  url: '',
  anonKey: '',
  clientModule: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'
};
