// Unità di misura: ogni unità appartiene a una famiglia e ha un fattore
// rispetto all'unità base della famiglia (g, ml, mm, cm², pz).

export const FAMILIES = {
  massa: { label: 'Peso', base: 'g' },
  volume: { label: 'Volume', base: 'ml' },
  lunghezza: { label: 'Lunghezza', base: 'mm' },
  area: { label: 'Superficie', base: 'cm2' },
  pezzi: { label: 'Pezzi', base: 'pz' },
};

export const UNITS = {
  mg: { fam: 'massa', f: 0.001, label: 'mg' },
  g: { fam: 'massa', f: 1, label: 'g' },
  hg: { fam: 'massa', f: 100, label: 'hg' },
  kg: { fam: 'massa', f: 1000, label: 'kg' },
  goccia: { fam: 'volume', f: 0.05, label: 'gocce' },
  ml: { fam: 'volume', f: 1, label: 'ml' },
  cl: { fam: 'volume', f: 10, label: 'cl' },
  dl: { fam: 'volume', f: 100, label: 'dl' },
  l: { fam: 'volume', f: 1000, label: 'l' },
  mm: { fam: 'lunghezza', f: 1, label: 'mm' },
  cm: { fam: 'lunghezza', f: 10, label: 'cm' },
  m: { fam: 'lunghezza', f: 1000, label: 'm' },
  cm2: { fam: 'area', f: 1, label: 'cm²' },
  m2: { fam: 'area', f: 10000, label: 'm²' },
  pz: { fam: 'pezzi', f: 1, label: 'pz' },
  coppia: { fam: 'pezzi', f: 2, label: 'coppie' },
  dozzina: { fam: 'pezzi', f: 12, label: 'dozzine' },
};

export const unitLabel = (u) => UNITS[u]?.label ?? u;
export const familyOf = (u) => UNITS[u]?.fam;

/** Unità compatibili con quella data (stessa famiglia; peso<->volume se c'è la densità). */
export function compatibleUnits(unit, density) {
  const fam = familyOf(unit);
  return Object.keys(UNITS).filter((u) => {
    const f = UNITS[u].fam;
    if (f === fam) return true;
    if (density > 0 && ((fam === 'massa' && f === 'volume') || (fam === 'volume' && f === 'massa'))) return true;
    return false;
  });
}

/**
 * Converte qty da un'unità all'altra. density in g/ml serve solo tra peso e volume.
 * Restituisce null se la conversione non è possibile.
 */
export function convert(qty, from, to, density) {
  const a = UNITS[from], b = UNITS[to];
  if (!a || !b || !isFinite(qty)) return null;
  let base = qty * a.f;
  if (a.fam === b.fam) return base / b.f;
  if (density > 0 && a.fam === 'massa' && b.fam === 'volume') return (base / density) / b.f;
  if (density > 0 && a.fam === 'volume' && b.fam === 'massa') return (base * density) / b.f;
  return null;
}

/** Raggruppa le unità per famiglia, per i menu a tendina. */
export function unitOptionsGrouped(allowed) {
  const groups = {};
  for (const [k, u] of Object.entries(UNITS)) {
    if (allowed && !allowed.includes(k)) continue;
    (groups[u.fam] ||= []).push(k);
  }
  return groups;
}
