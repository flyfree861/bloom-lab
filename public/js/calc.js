import { convert, familyOf, FAMILIES } from './units.js';

const num = (v, d = 0) => {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
  return isFinite(n) ? n : d;
};
export { num };

/* ---------------- Materiali ---------------- */

/** Costo per 1 unità base della famiglia di acquisto (es. €/g, €/ml, €/pz). */
export function materialUnitCost(mat) {
  const price = num(mat.purchasePrice);
  const qtyBase = convert(num(mat.purchaseQty), mat.purchaseUnit, FAMILIES[familyOf(mat.purchaseUnit)]?.base);
  if (!qtyBase || qtyBase <= 0) return 0;
  return price / qtyBase;
}

/** Costo per singolo utilizzo di un oggetto riutilizzabile (es. stampo in silicone). */
export function materialCostPerUse(mat) {
  const uses = num(mat.lifeUses);
  const qty = num(mat.purchaseQty, 1) || 1;
  if (uses <= 0) return 0;
  return num(mat.purchasePrice) / (qty * uses);
}

export const isReusable = (mat) => num(mat?.lifeUses) > 0;

/** Costo di una riga materiale di un prodotto. */
export function lineCost(line, mat) {
  if (!mat) return { cost: 0, error: 'Materiale non trovato' };
  const qty = num(line.qty);
  if (isReusable(mat)) return { cost: qty * materialCostPerUse(mat) };
  const base = FAMILIES[familyOf(mat.purchaseUnit)]?.base;
  const q = convert(qty, line.unit, base, num(mat.density));
  if (q === null) return { cost: 0, error: 'Unità non compatibile (serve la densità del materiale)' };
  return { cost: q * materialUnitCost(mat) };
}

/* ---------------- Prodotti: costo e prezzi ---------------- */

export function productCost(prod, materialsById, s) {
  const lines = (prod.items || []).map((line) => {
    const mat = materialsById[line.materialId];
    return { ...line, mat, ...lineCost(line, mat) };
  });
  const materials = lines.reduce((a, l) => a + l.cost, 0);
  const wastePct = prod.wastePct !== undefined && prod.wastePct !== '' ? num(prod.wastePct) : num(s.wastePct);
  const waste = materials * wastePct / 100;
  const labor = num(prod.laborMinutes) / 60 * num(s.hourlyRate);
  const packaging = num(prod.packagingCost);
  const extra = num(prod.extraCost);
  const overhead = (materials + waste + labor) * num(s.overheadPct) / 100;
  const total = materials + waste + labor + packaging + extra + overhead;
  return { lines, materials, waste, wastePct, labor, packaging, extra, overhead, total };
}

export function roundPrice(v, mode) {
  if (!isFinite(v) || v <= 0) return 0;
  switch (mode) {
    case '0.10': return Math.ceil(v * 10 - 1e-9) / 10;
    case '0.50': return Math.ceil(v * 2 - 1e-9) / 2;
    case '1': return Math.ceil(v - 1e-9);
    case '.90': return Math.ceil(v - 0.9 - 1e-9) + 0.9;
    default: return Math.round(v * 100) / 100;
  }
}

export const PRICE_TYPES = [
  { key: 'manuale', label: 'Prezzo mio', hint: 'scritto a mano da te' },
  { key: 'lancio', label: 'Lancio', hint: 'per farti conoscere' },
  { key: 'normale', label: 'Normale', hint: 'prezzo di vendita' },
  { key: 'personalizzato', label: 'Con personalizzazione', hint: 'pezzo su richiesta' },
];

/** I 4 prezzi di vendita con guadagno e margine. */
export function productPrices(prod, cost, s) {
  const m = s.multipliers || {};
  const fee = num(s.feePct) / 100;
  const surcharge = prod.customSurcharge !== undefined && prod.customSurcharge !== ''
    ? num(prod.customSurcharge) : num(s.customSurcharge);
  const raw = {
    manuale: num(prod.manualPrice) || 0,
    lancio: roundPrice(cost.total * num(m.lancio, 1.8), s.rounding),
    normale: roundPrice(cost.total * num(m.normale, 2.5), s.rounding),
    personalizzato: roundPrice(cost.total * num(m.personalizzato, 3) + surcharge, s.rounding),
  };
  return PRICE_TYPES.map((t) => {
    const price = raw[t.key];
    const fees = price * fee;
    const profit = price - fees - cost.total;
    return { ...t, price, fees, profit, margin: price > 0 ? profit / price : 0, set: price > 0 };
  });
}

/* ---------------- Ordini: priorità ---------------- */

export const STATUSES = [
  { key: 'da_fare', label: 'Da fare' },
  { key: 'in_lavorazione', label: 'In lavorazione' },
  { key: 'in_asciugatura', label: 'In asciugatura' },
  { key: 'pronto', label: 'Pronto' },
  { key: 'consegnato', label: 'Consegnato' },
];

export const LEVELS = {
  ritardo: { label: 'In ritardo', rank: 0 },
  urgente: { label: 'Urgente', rank: 1 },
  alta: { label: 'Alta', rank: 2 },
  media: { label: 'Media', rank: 3 },
  bassa: { label: 'Bassa', rank: 4 },
  pronto: { label: 'Pronto', rank: 5 },
  consegnato: { label: 'Consegnato', rank: 6 },
  senza_data: { label: 'Senza data', rank: 4.5 },
};

const DAY = 86400000;
export function parseDate(str) {
  if (!str) return null;
  const [y, mo, d] = str.split('-').map(Number);
  return new Date(y, mo - 1, d);
}
export function toISO(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayDiff = (a, b) => Math.round((startOfDay(a) - startOfDay(b)) / DAY);

/**
 * Calcola entro quando iniziare un ordine: consegna − (giorni di lavoro + asciugatura + margine).
 * Il livello di priorità dipende da quanti giorni mancano a quella data.
 */
export function orderSchedule(order, product, s, today = new Date()) {
  const qty = Math.max(1, num(order.qty, 1));
  const minutes = num(product?.laborMinutes) * qty;
  const hoursPerDay = Math.max(0.5, num(s.hoursPerDay, 4));
  const workDays = minutes > 0 ? Math.ceil(minutes / (hoursPerDay * 60)) : 0;
  const curingDays = num(product?.curingDays);
  const bufferDays = num(s.bufferDays);
  const delivery = parseDate(order.deliveryDate);
  const status = order.status || 'da_fare';

  // giorni ancora necessari in base allo stato
  let remainingLead = workDays + curingDays + bufferDays;
  if (status === 'in_asciugatura') remainingLead = curingDays + bufferDays;

  const out = { workDays, curingDays, bufferDays, lead: remainingLead, delivery };
  if (status === 'consegnato') return { ...out, level: 'consegnato' };
  if (!delivery) return { ...out, level: status === 'pronto' ? 'pronto' : 'senza_data' };

  const startBy = new Date(delivery.getTime() - remainingLead * DAY);
  const daysToDelivery = dayDiff(delivery, today);
  const daysToStart = dayDiff(startBy, today);
  let level;
  if (status === 'pronto') level = daysToDelivery < 0 ? 'ritardo' : 'pronto';
  else if (daysToDelivery < 0) level = 'ritardo';
  else if (daysToStart <= 0) level = 'urgente';
  else if (daysToStart <= 3) level = 'alta';
  else if (daysToStart <= 7) level = 'media';
  else level = 'bassa';
  return { ...out, startBy, daysToDelivery, daysToStart, level };
}

export function sortByPriority(rows) {
  return rows.sort((a, b) => {
    const r = LEVELS[a.sched.level].rank - LEVELS[b.sched.level].rank;
    if (r) return r;
    const sa = a.sched.startBy?.getTime() ?? Infinity, sb = b.sched.startBy?.getTime() ?? Infinity;
    return sa - sb;
  });
}

/** Prezzo unitario di un ordine in base al tipo di prezzo scelto. */
export function orderUnitPrice(order, prices) {
  if (num(order.customPrice) > 0) return num(order.customPrice);
  return prices.find((p) => p.key === (order.priceType || 'normale'))?.price || 0;
}

/* ---------------- Miscele ---------------- */

/**
 * mix: { ratioBy: 'peso'|'volume', density, components:[{name, parts, density, kind:'base'|'additivo', pct, display}] }
 * input: { mode: 'volume'|'peso', value, pieces, extraPct }
 * - in modalità 'peso' le parti sono in peso; in 'volume' sono in volume (es. resina 1:1).
 * - gli additivi (coloranti, pigmenti) sono una % del peso totale delle componenti base.
 */
export function mixCalc(mix, input) {
  const pieces = Math.max(1, num(input.pieces, 1));
  const extra = 1 + num(input.extraPct) / 100;
  const mixDensity = num(mix.density, 1) || 1;
  const value = num(input.value);
  // quantità totale della miscela base
  let totalG, totalMl;
  if (input.mode === 'peso') { totalG = value; totalMl = value / mixDensity; }
  else { totalMl = value; totalG = value * mixDensity; }
  totalG *= pieces * extra; totalMl *= pieces * extra;

  const bases = (mix.components || []).filter((c) => (c.kind || 'base') === 'base');
  const adds = (mix.components || []).filter((c) => c.kind === 'additivo');
  const parts = bases.reduce((a, c) => a + num(c.parts), 0) || 1;

  const rows = bases.map((c) => {
    const share = num(c.parts) / parts;
    const d = num(c.density) || mixDensity;
    let g, ml;
    if (mix.ratioBy === 'volume') { ml = totalMl * share; g = ml * d; }
    else { g = totalG * share; ml = g / d; }
    return { ...c, g, ml };
  });
  const baseG = rows.reduce((a, r) => a + r.g, 0);
  const addRows = adds.map((c) => {
    const g = baseG * num(c.pct) / 100;
    const d = num(c.density) || 1;
    return { ...c, g, ml: g / d, drops: (g / d) / 0.05 };
  });
  return { rows, addRows, totalG: baseG + addRows.reduce((a, r) => a + r.g, 0), totalMl, baseG, pieces };
}

/* ---------------- Formattazione ---------------- */

const eur = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
export const fmtEur = (v) => eur.format(isFinite(v) ? v : 0);
export function fmtNum(v, max = 2) {
  return new Intl.NumberFormat('it-IT', { maximumFractionDigits: max }).format(isFinite(v) ? v : 0);
}
export const fmtPct = (v) => `${fmtNum(v * 100, 0)}%`;
export function fmtDate(d) {
  if (!d) return '—';
  if (typeof d === 'string') d = parseDate(d);
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}
export function relDays(n) {
  if (n === 0) return 'oggi';
  if (n === 1) return 'domani';
  if (n === -1) return 'ieri';
  return n > 0 ? `tra ${n} giorni` : `${-n} giorni fa`;
}
