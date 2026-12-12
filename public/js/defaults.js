// Valori di partenza. Sono stime indicative: vanno verificate sulla scheda
// tecnica del prodotto che usi e si cambiano da Impostazioni.

export const DEFAULT_SETTINGS = {
  hourlyRate: 12,          // €/ora del tuo lavoro
  wastePct: 5,             // % di scarto sui materiali
  overheadPct: 0,          // % costi generali (energia, attrezzi…)
  feePct: 0,               // % commissioni piattaforma di vendita
  multipliers: { lancio: 1.8, normale: 2.5, personalizzato: 3 },
  customSurcharge: 5,      // € fissi in più per la personalizzazione
  rounding: '0.50',        // arrotondamento prezzi
  hoursPerDay: 4,          // ore al giorno dedicate al laboratorio
  bufferDays: 1,           // giorni di margine prima della consegna
  defaultExtraPct: 10,     // % in più nelle miscele per sicurezza
};

export const MATERIAL_CATEGORIES = [
  'Polveri e gesso', 'Resine', 'Jesmonite', 'Cere', 'Coloranti e pigmenti',
  'Stampi', 'Stoppini e accessori', 'Imballaggi', 'Altro',
];

export const DEFAULT_MIXES = [
  {
    id: 'mix-gesso', name: 'Gesso ceramico', ratioBy: 'peso', density: 1.6,
    potLife: 10, demoldTime: '45–60 min', curingDays: 2,
    notes: 'Versa il gesso a pioggia nell\'acqua, lascialo assorbire 1–2 minuti, poi mescola piano 2–3 minuti evitando bolle. Il rapporto cambia molto tra un gesso e l\'altro: controlla la confezione.',
    components: [
      { name: 'Acqua', parts: 70, density: 1, kind: 'base', materialKey: 'acqua' },
      { name: 'Gesso in polvere', parts: 100, density: 2.3, kind: 'base', materialKey: 'gesso' },
      { name: 'Pigmento in polvere', kind: 'additivo', pct: 1.5, density: 1, display: 'g', materialKey: 'pigmento' },
    ],
  },
  {
    id: 'mix-resina', name: 'Resina epossidica bicomponente', ratioBy: 'volume', density: 1.1,
    potLife: 40, demoldTime: '24–48 ore', curingDays: 3,
    notes: 'Il rapporto A:B dipende dalla resina (1:1, 2:1 in volume, 100:50 in peso…): impostalo come da scheda tecnica. Mescola 3 minuti raschiando bordi e fondo. Colorante max 5–10% secondo il produttore.',
    components: [
      { name: 'Parte A (resina)', parts: 1, density: 1.15, kind: 'base', materialKey: 'resinaA' },
      { name: 'Parte B (indurente)', parts: 1, density: 1.0, kind: 'base', materialKey: 'resinaB' },
      { name: 'Colorante per resina', kind: 'additivo', pct: 1, density: 1, display: 'gocce', materialKey: 'colRes' },
    ],
  },
  {
    id: 'mix-jesmonite', name: 'Jesmonite AC100', ratioBy: 'peso', density: 1.9,
    potLife: 15, demoldTime: '1–2 ore', curingDays: 1,
    notes: 'Rapporto standard polvere:liquido 2,5:1 in peso. Versa la polvere nel liquido mescolando, poi mescola a fondo 1–2 minuti. Pigmenti specifici Jesmonite fino al 2%.',
    components: [
      { name: 'Liquido Jesmonite', parts: 1, density: 1.0, kind: 'base', materialKey: 'jesLiq' },
      { name: 'Polvere Jesmonite', parts: 2.5, density: 2.5, kind: 'base', materialKey: 'jesPolv' },
      { name: 'Pigmento Jesmonite', kind: 'additivo', pct: 1, density: 1.2, display: 'g', materialKey: 'pigmento' },
    ],
  },
  {
    id: 'mix-cera', name: 'Candela in cera di soia', ratioBy: 'peso', density: 0.86,
    potLife: 0, demoldTime: '24 ore', curingDays: 7,
    notes: 'Regola pratica: peso cera = volume del contenitore × 0,86. Misura il contenitore riempiendolo d\'acqua e pesandola. Il colorante liquido si dosa a gocce: parti basso e aumenta. Lascia maturare la candela prima della vendita.',
    components: [
      { name: 'Cera di soia', parts: 100, density: 0.9, kind: 'base', materialKey: 'cera' },
      { name: 'Colorante liquido', kind: 'additivo', pct: 0.3, density: 1, display: 'gocce', materialKey: 'colCera' },
    ],
  },
];

/* ------- Dati di esempio solo per la modalità demo ------- */
export function demoData() {
  const mats = [
    { key: 'gesso', name: 'Gesso ceramico', category: 'Polveri e gesso', purchaseQty: 5, purchaseUnit: 'kg', purchasePrice: 14.9, stock: 3.2, minStock: 1, density: 0 },
    { key: 'acqua', name: 'Acqua', category: 'Altro', purchaseQty: 1, purchaseUnit: 'l', purchasePrice: 0, stock: 0, minStock: 0, density: 1 },
    { key: 'pigmento', name: 'Pigmento in polvere rosa', category: 'Coloranti e pigmenti', purchaseQty: 50, purchaseUnit: 'g', purchasePrice: 6.5, stock: 35, minStock: 10, density: 0 },
    { key: 'resinaA', name: 'Resina epossidica – parte A', category: 'Resine', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: 22, stock: 0.6, minStock: 0.3, density: 1.15 },
    { key: 'resinaB', name: 'Resina epossidica – parte B', category: 'Resine', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: 18, stock: 0.6, minStock: 0.3, density: 1.0 },
    { key: 'colRes', name: 'Colorante per resina', category: 'Coloranti e pigmenti', purchaseQty: 15, purchaseUnit: 'ml', purchasePrice: 4.9, stock: 10, minStock: 5, density: 1 },
    { key: 'jesLiq', name: 'Jesmonite AC100 liquido', category: 'Jesmonite', purchaseQty: 2, purchaseUnit: 'kg', purchasePrice: 19, stock: 1.4, minStock: 0.5, density: 1 },
    { key: 'jesPolv', name: 'Jesmonite AC100 polvere', category: 'Jesmonite', purchaseQty: 5, purchaseUnit: 'kg', purchasePrice: 39, stock: 3.5, minStock: 1, density: 0 },
    { key: 'cera', name: 'Cera di soia container', category: 'Cere', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: 9.5, stock: 0.4, minStock: 0.5, density: 0.9 },
    { key: 'colCera', name: 'Colorante liquido per candele', category: 'Coloranti e pigmenti', purchaseQty: 10, purchaseUnit: 'ml', purchasePrice: 3.9, stock: 8, minStock: 2, density: 1 },
    { key: 'stoppino', name: 'Stoppino cotone con base', category: 'Stoppini e accessori', purchaseQty: 100, purchaseUnit: 'pz', purchasePrice: 8, stock: 64, minStock: 20, density: 0 },
    { key: 'vasetto', name: 'Vasetto vetro 180 ml', category: 'Imballaggi', purchaseQty: 12, purchaseUnit: 'pz', purchasePrice: 15.6, stock: 9, minStock: 6, density: 0 },
    { key: 'stampoFiore', name: 'Stampo silicone sottovaso fiore', category: 'Stampi', purchaseQty: 1, purchaseUnit: 'pz', purchasePrice: 12, lifeUses: 60, stock: 1, minStock: 0, density: 0 },
    { key: 'scatola', name: 'Scatolina kraft + carta velina', category: 'Imballaggi', purchaseQty: 25, purchaseUnit: 'pz', purchasePrice: 11, stock: 18, minStock: 5, density: 0 },
  ].map((m) => ({ ...m, id: 'mat-' + m.key }));
  const mid = (k) => 'mat-' + k;

  const products = [
    {
      id: 'prd-sottovaso', name: 'Sottovaso fiore in gesso', description: 'Rosa cipria, Ø 10 cm',
      items: [
        { materialId: mid('gesso'), qty: 120, unit: 'g' },
        { materialId: mid('acqua'), qty: 84, unit: 'ml' },
        { materialId: mid('pigmento'), qty: 2, unit: 'g' },
        { materialId: mid('stampoFiore'), qty: 1, unit: 'pz' },
        { materialId: mid('scatola'), qty: 1, unit: 'pz' },
      ],
      laborMinutes: 25, curingDays: 2, packagingCost: 0, extraCost: 0, manualPrice: 14,
    },
    {
      id: 'prd-candela', name: 'Candela soia in vasetto', description: 'Vasetto 180 ml, colore salvia',
      items: [
        { materialId: mid('cera'), qty: 155, unit: 'g' },
        { materialId: mid('colCera'), qty: 10, unit: 'goccia' },
        { materialId: mid('stoppino'), qty: 1, unit: 'pz' },
        { materialId: mid('vasetto'), qty: 1, unit: 'pz' },
      ],
      laborMinutes: 20, curingDays: 7, packagingCost: 0.4, extraCost: 0, manualPrice: 0,
    },
    {
      id: 'prd-vassoio', name: 'Vassoio in resina con fiori', description: 'Fiori secchi inclusi, 20×12 cm',
      items: [
        { materialId: mid('resinaA'), qty: 90, unit: 'ml' },
        { materialId: mid('resinaB'), qty: 90, unit: 'ml' },
        { materialId: mid('colRes'), qty: 1, unit: 'ml' },
        { materialId: mid('scatola'), qty: 1, unit: 'pz' },
      ],
      laborMinutes: 60, curingDays: 3, packagingCost: 0, extraCost: 2, manualPrice: 0, customSurcharge: 8,
    },
  ];

  const today = new Date();
  const plus = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const orders = [
    { id: 'ord-1', customer: 'Maria R.', productId: 'prd-candela', qty: 6, deliveryDate: plus(9), status: 'da_fare', priceType: 'normale', notes: 'Bomboniere battesimo' },
    { id: 'ord-2', customer: 'Bottega Fiorita', productId: 'prd-sottovaso', qty: 10, deliveryDate: plus(5), status: 'da_fare', priceType: 'lancio', notes: '' },
    { id: 'ord-3', customer: 'Giulia', productId: 'prd-vassoio', qty: 1, deliveryDate: plus(12), status: 'da_fare', priceType: 'personalizzato', notes: 'Iniziali "G&L" e fiori di lavanda' },
    { id: 'ord-4', customer: 'Luca P.', productId: 'prd-sottovaso', qty: 2, deliveryDate: plus(3), status: 'in_asciugatura', priceType: 'normale', notes: '' },
  ];

  const mixes = DEFAULT_MIXES.map((m) => ({
    ...m, components: m.components.map((c) => ({ ...c, materialId: mid(c.materialKey) })),
  }));

  return { materials: mats, products, orders, mixes };
}
