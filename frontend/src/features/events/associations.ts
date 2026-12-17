/**
 * Verbände aus dem freien Feld „Veranstalter“ ableiten.
 * Gemeinsame Veranstaltungen stehen dort mit „/“ getrennt, z. B. „VdW Niedersachsen Bremen / VNW“.
 * Akademien und Dienstleister (AWI, EBZ, Hellmund Kongress …) werden ihrem Verband zugeordnet bzw. ignoriert.
 */

export const VERBAND = {
  GDW: 'GdW',
  BAYERN: 'VdW Bayern',
  VNW: 'VNW',
  NDS: 'vdw Niedersachsen Bremen',
  VBW: 'vbw Baden-Württemberg',
  RW: 'VdW Rheinland Westfalen',
  SUEDWEST: 'VdW südwest',
  VSWG: 'VSWG (Sachsen)',
  VDW_SACHSEN: 'vdw Sachsen',
  LSA_VDW: 'VdW Sachsen-Anhalt',
  LSA_VDWG: 'VdWg Sachsen-Anhalt',
  VTW: 'vtw Thüringen',
  BBU: 'BBU',
  VDIV: 'VDIV',
} as const;

const VERBAND_NAMES: string[] = Object.values(VERBAND);

export function isVerband(name: string): boolean {
  return VERBAND_NAMES.includes(name);
}

function mapToken(token: string, whole: string): string | null {
  const t = token.trim();
  if (!t) return null;
  const lower = t.toLowerCase();
  if (/\bgdw\b/.test(lower)) return VERBAND.GDW;
  if (/bayern/.test(lower)) return VERBAND.BAYERN;
  if (/^vnw$/.test(lower)) return VERBAND.VNW;
  if (/nds|niedersachsen/.test(lower)) return VERBAND.NDS;
  if (/\bvbw\b|^awi\b/.test(lower)) return VERBAND.VBW;
  if (/vdw rw|rheinland/.test(lower)) return VERBAND.RW;
  if (/s(ü|ue)dwest/.test(lower)) return VERBAND.SUEDWEST;
  if (/vswg/.test(lower)) return VERBAND.VSWG;
  if (/^vdwg\b/.test(lower)) return VERBAND.LSA_VDWG;
  if (/sachsen-anhalt/.test(lower)) return VERBAND.LSA_VDW;
  if (/^vdw sachsen$/.test(lower)) return VERBAND.VDW_SACHSEN;
  if (/vtw|thüring/.test(lower)) return VERBAND.VTW;
  if (/^bbu\b/.test(lower)) return VERBAND.BBU;
  if (/^vdiv\b/.test(lower)) return VERBAND.VDIV;
  // „VdW“/„VDW“ ohne Zusatz: Bedeutung hängt vom Partner ab
  if (/^vdw$/.test(lower)) {
    if (/vnw/i.test(whole)) return VERBAND.NDS;
    if (/vdwg/i.test(whole)) return VERBAND.LSA_VDW;
    return null;
  }
  // Partner, die kein Verband sind (Akademien, Agenturen) – nur zählen, wenn sie allein stehen
  if (/^ebz\b|hellmund|kongress$/.test(lower)) return null;
  return t;
}

/** Alle Veranstalter eines Events, Verbände normalisiert, ohne Doppelte. */
export function parseOrganizers(organizer: string | null | undefined): string[] {
  if (!organizer) return [];
  const tokens = organizer.split(/\s*[/&]\s*|\s+und\s+/);
  const out: string[] = [];
  tokens.forEach((tok) => {
    const m = mapToken(tok, organizer);
    if (m && !out.includes(m)) out.push(m);
  });
  if (out.length === 0) out.push(organizer.trim());
  return out;
}
