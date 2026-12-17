-- Kolleg:innen, die im Vorjahr bei der Veranstaltung waren (Anzeige grau in Liste und Detail)
alter table public.events
  add column if not exists prev_colleagues text[] default '{}'::text[];
