import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabaseClient';
import { isMissingColumnError } from '../../lib/eventTime';

export type EventStatus = 'planned' | 'consider' | 'attended' | 'cancelled';
export type CostType = 'participant' | 'booth' | 'sponsoring';

export interface EventRow {
  id: string;
  title: string;
  organizer: string | null;
  start_date: string | null;
  end_date: string | null;
  city: string | null;
  location: string | null;
  status: EventStatus;
  booked: boolean;
  cost_type: CostType;
  cost_value: number;
  colleagues: string[];
  tags: string[];
  event_url: string | null;
  notes: string | null;
  visitor_notes: string | null;
  attachments: string[];
  linkedin_plan: boolean;
  linkedin_note: string | null;
  publication_status: boolean;
  rating_sales: number | null;
  rating_kam: number | null;
  rating_marketing: number | null;
  rating_clevel: number | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  /** Nur vorhanden, wenn die Spalten start_time/end_time in der Datenbank angelegt sind. */
  start_time?: string | null;
  end_time?: string | null;
  /** Änderungszeitpunkte (für die Markierung „neu/aktualisiert“ in der Liste). */
  created_at?: string | null;
  updated_at?: string | null;
  /** Kolleg:innen, die im Vorjahr dabei waren (nur Anzeige, grau). Nur vorhanden, wenn die Spalte existiert. */
  prev_colleagues?: string[] | null;
}

export function useEvents() {
  return useQuery<EventRow[], Error>({
    queryKey: ['events'],
    queryFn: async (): Promise<EventRow[]> => {
      const baseColumns = [
        'id',
        'title',
        'organizer',
        'start_date',
        'end_date',
        'city',
        'location',
        'status',
        'booked',
        'colleagues',
        'tags',
        'cost_type',
        'cost_value',
        'event_url',
        'notes',
        'visitor_notes',
        'attachments',
        'linkedin_plan',
        'linkedin_note',
        'publication_status',
        'rating_sales',
        'rating_kam',
        'rating_marketing',
        'rating_clevel',
        'contact_name',
        'contact_email',
        'contact_phone',
      ];

      const load = (columns: string[]) =>
        supabase.from('events').select(columns.join(', ')).order('start_date', { ascending: true });

      // Uhrzeiten und Änderungszeitpunkte mitladen; falls Spalten fehlen, schrittweise ohne sie
      let { data, error } = await load([
        ...baseColumns,
        'start_time',
        'end_time',
        'created_at',
        'updated_at',
      ]);
      if (isMissingColumnError(error)) {
        ({ data, error } = await load([...baseColumns, 'start_time', 'end_time']));
      }
      if (isMissingColumnError(error)) {
        ({ data, error } = await load(baseColumns));
      }

      if (error) {
        throw error as Error;
      }

      const rows = (data ?? []) as unknown as EventRow[];

      // Vorjahres-Kolleg:innen separat laden; fehlt die Spalte, einfach ohne weitermachen
      const prev = await supabase.from('events').select('id, prev_colleagues');
      if (!prev.error && prev.data) {
        const byId = new Map(
          (prev.data as unknown as { id: string; prev_colleagues: string[] | null }[]).map((r) => [
            r.id,
            r.prev_colleagues ?? [],
          ]),
        );
        rows.forEach((r) => {
          r.prev_colleagues = byId.get(r.id) ?? [];
        });
      }

      return rows;
    },
  });
}
