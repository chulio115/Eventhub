import { useCallback, useEffect, useState } from 'react';

/**
 * Merkt sich pro Nutzer:in (im Browser), welchen Stand eines Events man zuletzt
 * gesehen hat. Ein Event gilt als „neu/aktualisiert“, wenn sein letzter
 * Änderungszeitpunkt (updated_at bzw. created_at) jünger ist als der gesehene Stand.
 *
 * Beim allerersten Laden wird ein Startzeitpunkt gesetzt, damit nicht alle
 * bestehenden Events auf einmal markiert werden.
 */

interface SeenState {
  baseline: number;
  seen: Record<string, number>;
}

interface ChangeInfo {
  id: string;
  updated_at?: string | null;
  created_at?: string | null;
}

function storageKey(userKey: string) {
  return `eventhub-seen:${userKey}`;
}

function readState(userKey: string): SeenState {
  try {
    const raw = localStorage.getItem(storageKey(userKey));
    if (raw) {
      const parsed = JSON.parse(raw) as SeenState;
      if (typeof parsed.baseline === 'number' && parsed.seen) return parsed;
    }
  } catch {
    // localStorage nicht verfügbar – dann eben ohne Gedächtnis
  }
  const fresh: SeenState = { baseline: Date.now(), seen: {} };
  writeState(userKey, fresh);
  return fresh;
}

function writeState(userKey: string, state: SeenState) {
  try {
    localStorage.setItem(storageKey(userKey), JSON.stringify(state));
  } catch {
    // ignorieren
  }
}

export function changedAt(event: ChangeInfo): number {
  const values = [event.updated_at, event.created_at]
    .map((v) => (v ? Date.parse(v) : NaN))
    .filter((v) => !Number.isNaN(v));
  return values.length ? Math.max(...values) : 0;
}

export function useSeenEvents(userKey: string | null | undefined) {
  const key = userKey || 'anon';
  const [state, setState] = useState<SeenState>(() => readState(key));

  useEffect(() => {
    setState(readState(key));
  }, [key]);

  const isUnseen = useCallback(
    (event: ChangeInfo) => {
      const ts = changedAt(event);
      if (!ts) return false;
      const seenTs = state.seen[event.id] ?? state.baseline;
      return ts > seenTs;
    },
    [state],
  );

  /** 'new' = seit dem letzten Besuch neu angelegt, 'updated' = bekanntes Event geändert, null = nichts Neues */
  const unseenKind = useCallback(
    (event: ChangeInfo): 'new' | 'updated' | null => {
      const ts = changedAt(event);
      if (!ts) return null;
      const seenTs = state.seen[event.id] ?? state.baseline;
      if (ts <= seenTs) return null;
      const created = event.created_at ? Date.parse(event.created_at) : NaN;
      if (!(event.id in state.seen) && !Number.isNaN(created) && created > state.baseline) return 'new';
      return 'updated';
    },
    [state],
  );

  const markSeen = useCallback(
    (event: ChangeInfo) => {
      const ts = changedAt(event);
      if (!ts) return;
      setState((prev) => {
        const current = prev.seen[event.id] ?? prev.baseline;
        if (current >= ts) return prev;
        const next = { ...prev, seen: { ...prev.seen, [event.id]: ts } };
        writeState(key, next);
        return next;
      });
    },
    [key],
  );

  return { isUnseen, unseenKind, markSeen };
}
