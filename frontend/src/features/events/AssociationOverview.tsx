import { useMemo, useState } from 'react';
import type { EventCostRow } from './useEventCosts';
import { isVerband, parseOrganizers } from './associations';

type UiStatus = 'bewertung' | 'geplant' | 'gebucht' | 'abgesagt';

function uiStatus(row: EventCostRow): UiStatus {
  if (row.status === 'cancelled') return 'abgesagt';
  if (row.status === 'attended' || row.booked) return 'gebucht';
  if (row.status === 'consider') return 'bewertung';
  return 'geplant';
}

const STATUS_LABEL: Record<UiStatus, string> = {
  bewertung: 'Bewertung',
  geplant: 'Geplant',
  gebucht: 'Gebucht',
  abgesagt: 'Abgesagt',
};

const STATUS_CLASS: Record<UiStatus, string> = {
  bewertung: 'border-amber-200 bg-amber-50 text-amber-700',
  geplant: 'border-sky-200 bg-sky-50 text-sky-700',
  gebucht: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  abgesagt: 'border-rose-200 bg-rose-50 text-rose-600',
};

/** Wir sind dabei bzw. wollen hin */
const isActive = (r: EventCostRow) => {
  const s = uiStatus(r);
  return s === 'geplant' || s === 'gebucht';
};

function shortDate(row: EventCostRow): string {
  if (!row.start_date) return 'ohne Datum';
  const f = (v: string) => `${v.slice(8, 10)}.${v.slice(5, 7)}.`;
  const start = f(row.start_date);
  if (row.end_date && row.end_date !== row.start_date) return `${start}–${f(row.end_date)}${row.start_date.slice(0, 4)}`;
  return `${start}${row.start_date.slice(0, 4)}`;
}

const yearOf = (row: EventCostRow) => (row.start_date ? row.start_date.slice(0, 4) : 'ohne Datum');
const byDate = (a: EventCostRow, b: EventCostRow) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999');

interface Props {
  rows: EventCostRow[];
  onSelect: (row: EventCostRow) => void;
}

export function AssociationOverview({ rows, onSelect }: Props) {
  const [onlyUpcoming, setOnlyUpcoming] = useState(true);
  const [showCancelled, setShowCancelled] = useState(false);
  const [showOthers, setShowOthers] = useState(false);

  const today = new Date().toLocaleDateString('sv-SE');

  const visible = useMemo(
    () =>
      rows.filter((r) => {
        if (!showCancelled && uiStatus(r) === 'abgesagt') return false;
        if (onlyUpcoming) {
          const last = r.end_date ?? r.start_date;
          if (last && last.slice(0, 10) < today) return false;
        }
        return true;
      }),
    [rows, onlyUpcoming, showCancelled, today],
  );

  const { groups, others, pairs } = useMemo(() => {
    const groups = new Map<string, EventCostRow[]>();
    const others = new Map<string, EventCostRow[]>();
    const pairs = new Map<string, { a: string; b: string; joint: EventCostRow[] }>();
    const verbandsOf = new Map<string, string[]>();

    visible.forEach((r) => {
      const orgs = parseOrganizers(r.organizer);
      const verbands = orgs.filter(isVerband);
      verbandsOf.set(r.id, verbands);
      if (verbands.length === 0) {
        const key = orgs[0] ?? 'ohne Veranstalter';
        others.set(key, [...(others.get(key) ?? []), r]);
        return;
      }
      verbands.forEach((v) => groups.set(v, [...(groups.get(v) ?? []), r]));
      for (let i = 0; i < verbands.length; i++) {
        for (let j = i + 1; j < verbands.length; j++) {
          const [a, b] = [verbands[i], verbands[j]].sort((x, y) => x.localeCompare(y, 'de-DE'));
          const key = `${a}|${b}`;
          const p = pairs.get(key) ?? { a, b, joint: [] };
          p.joint.push(r);
          pairs.set(key, p);
        }
      }
    });

    // Pro Verbandspaar und Jahr: gemeinsame vs. eigene Veranstaltungen
    const pairList = [...pairs.values()].flatMap(({ a, b, joint }) => {
      const years = [...new Set(joint.map(yearOf))].sort();
      return years.map((year) => {
        const inYear = (r: EventCostRow) => yearOf(r) === year;
        const jointY = joint.filter(inYear).sort(byDate);
        const onlyA = (groups.get(a) ?? []).filter((r) => inYear(r) && !(verbandsOf.get(r.id) ?? []).includes(b)).sort(byDate);
        const onlyB = (groups.get(b) ?? []).filter((r) => inYear(r) && !(verbandsOf.get(r.id) ?? []).includes(a)).sort(byDate);
        const doubled = jointY.some(isActive) && [...onlyA, ...onlyB].some(isActive);
        return { a, b, year, joint: jointY, onlyA, onlyB, doubled };
      });
    });
    pairList.sort((x, y) => Number(y.doubled) - Number(x.doubled) || x.year.localeCompare(y.year) || x.a.localeCompare(y.a));

    return { groups, others, pairs: pairList, verbandsOf };
  }, [visible]);

  const groupList = [...groups.entries()].sort((x, y) => x[0].localeCompare(y[0], 'de-DE'));
  const otherList = [...others.entries()].sort((x, y) => x[0].localeCompare(y[0], 'de-DE'));

  function partnersOf(r: EventCostRow, self: string) {
    return parseOrganizers(r.organizer).filter((v) => isVerband(v) && v !== self);
  }

  function EventLine({ r, self }: { r: EventCostRow; self?: string }) {
    const s = uiStatus(r);
    const partners = self ? partnersOf(r, self) : [];
    return (
      <button
        type="button"
        onClick={() => onSelect(r)}
        className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-50 ${
          isActive(r) ? '' : 'opacity-60'
        }`}
      >
        <span className="w-24 shrink-0 text-[11px] text-slate-500">{shortDate(r)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-slate-900">{r.title}</span>
          <span className="block truncate text-[11px] text-slate-500">
            {[r.city, (r.colleagues ?? []).join(', ')].filter(Boolean).join(' · ') || '–'}
          </span>
          {partners.length > 0 && (
            <span className="mt-0.5 inline-flex rounded-full bg-violet-50 px-1.5 text-[10px] font-medium text-violet-700">
              gemeinsam mit {partners.join(', ')}
            </span>
          )}
        </span>
        <span className={`shrink-0 rounded-full border px-2 py-px text-[10px] font-semibold ${STATUS_CLASS[s]}`}>
          {STATUS_LABEL[s]}
        </span>
      </button>
    );
  }

  function Column({ title, items, self }: { title: string; items: EventCostRow[]; self?: string }) {
    return (
      <div className="min-w-0">
        <div className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {title} <span className="font-normal normal-case">({items.length})</span>
        </div>
        {items.length === 0 ? (
          <div className="px-2 py-1 text-xs text-slate-400">keine</div>
        ) : (
          items.map((r) => <EventLine key={r.id} r={r} self={self} />)
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nach Verband</span>
          <span className="ml-2 text-xs text-slate-400">
            Wer fährt wann wohin · gemeinsame Veranstaltungen erscheinen bei allen beteiligten Verbänden
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={onlyUpcoming} onChange={(e) => setOnlyUpcoming(e.target.checked)} />
            nur kommende
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
            Abgesagte zeigen
          </label>
        </div>
      </div>

      {/* Gemeinsame Veranstaltungen und mögliche Doppelungen */}
      <div className="space-y-3 p-4">
        <div className="text-sm font-semibold text-slate-800">Gemeinsame Veranstaltungen &amp; mögliche Doppelungen</div>
        {pairs.length === 0 && (
          <div className="text-xs text-slate-400">
            Keine gemeinsamen Veranstaltungen in der aktuellen Auswahl. Gemeinsame Veranstalter im Feld „Veranstalter“ mit „/“ trennen, z. B. „VdW Nds-HB / VNW“.
          </div>
        )}
        {pairs.map((p) => (
          <div
            key={`${p.a}|${p.b}|${p.year}`}
            className={`rounded-xl border p-3 ${p.doubled ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'}`}
          >
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {p.a} + {p.b}
              </span>
              <span className="text-xs text-slate-500">{p.year}</span>
              {p.doubled && (
                <span className="rounded-full bg-amber-500 px-2 py-px text-[10px] font-semibold uppercase tracking-wide text-white">
                  Doppelung möglich
                </span>
              )}
            </div>
            {p.doubled && (
              <p className="mb-2 px-2 text-xs text-amber-800">
                Wir sind bei einer gemeinsamen Veranstaltung und zusätzlich bei Einzelveranstaltungen eingeplant. Dort treffen
                wir weitgehend dieselben Mitgliedsunternehmen – prüfen, ob alle Termine nötig sind.
              </p>
            )}
            <div className="grid gap-3 md:grid-cols-3">
              <Column title="Gemeinsam" items={p.joint} />
              <Column title={`nur ${p.a}`} items={p.onlyA} />
              <Column title={`nur ${p.b}`} items={p.onlyB} />
            </div>
          </div>
        ))}
      </div>

      {/* Alle Verbände */}
      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 text-sm font-semibold text-slate-800">Alle Verbände</div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {groupList.map(([name, items]) => {
            const sorted = [...items].sort(byDate);
            const active = sorted.filter(isActive);
            const people = [...new Set(active.flatMap((r) => r.colleagues ?? []))];
            return (
              <div key={name} className="rounded-xl border border-slate-200 p-3">
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{name}</span>
                  <span className="text-[11px] text-slate-500">
                    {active.length} geplant/gebucht · {sorted.length - active.length} weitere
                  </span>
                </div>
                {people.length > 0 && (
                  <div className="mb-1 px-2 text-[11px] text-slate-500">Dabei: {people.join(', ')}</div>
                )}
                {sorted.map((r) => (
                  <EventLine key={r.id} r={r} self={name} />
                ))}
              </div>
            );
          })}
        </div>

        {otherList.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowOthers((v) => !v)}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              {showOthers ? '▾' : '▸'} Weitere Veranstalter (Messen, Kongresse, Firmen) · {otherList.length}
            </button>
            {showOthers && (
              <div className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {otherList.map(([name, items]) => (
                  <div key={name} className="rounded-xl border border-slate-200 p-3">
                    <div className="mb-1 text-sm font-semibold text-slate-900">{name}</div>
                    {[...items].sort(byDate).map((r) => (
                      <EventLine key={r.id} r={r} />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <p className="mt-3 text-[11px] text-slate-400">
          Blasse Einträge: Bewertung oder abgesagt. „Doppelung möglich“ erscheint, wenn im selben Jahr eine gemeinsame
          Veranstaltung und Einzelveranstaltungen der beteiligten Verbände geplant oder gebucht sind. Es gelten die Filter oben.
        </p>
      </div>
    </div>
  );
}
