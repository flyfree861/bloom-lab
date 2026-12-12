import { state, isAdmin, go, sortByName } from './state.js';
import { fmtEur, fmtNum, num, materialUnitCost, materialCostPerUse, isReusable } from './calc.js';
import { familyOf, unitLabel, UNITS } from './units.js';
import { esc, icon, field, options, readForm, toast, confirmDialog, unitSelect, $ } from './ui.js';
import { MATERIAL_CATEGORIES } from './defaults.js';
import * as store from './store.js';

/** Costo leggibile: €/kg + €/g, €/l + €/ml, ecc. */
export function unitCostText(m) {
  if (isReusable(m)) return `${fmtEur(materialCostPerUse(m))} a utilizzo`;
  const c = materialUnitCost(m);
  const fam = familyOf(m.purchaseUnit);
  const big = { massa: ['kg', 1000], volume: ['l', 1000], lunghezza: ['m', 1000], area: ['m²', 10000], pezzi: ['pz', 1] }[fam];
  const small = { massa: 'g', volume: 'ml', lunghezza: 'mm', area: 'cm²' }[fam];
  if (!big) return '';
  if (fam === 'pezzi') return `${fmtEur(c)}/pz`;
  return `${fmtEur(c * big[1])}/${big[0]} · ${fmtNum(c, 4)} €/${small}`;
}

let search = '';
export const materialsView = {
  title: 'Materiali',
  render() {
    const list = state.materials.filter((m) => (m.name + ' ' + (m.category || '') + ' ' + (m.supplier || '')).toLowerCase().includes(search.toLowerCase())).sort(sortByName);
    const groups = {};
    list.forEach((m) => (groups[m.category || 'Altro'] ||= []).push(m));
    const cats = Object.keys(groups).sort((a, b) => {
      const ia = MATERIAL_CATEGORIES.indexOf(a), ib = MATERIAL_CATEGORIES.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    });
    return `
      <div class="section-head"><h1>Materiali</h1><a class="btn primary" href="#/materiali/nuovo">${icon('plus')} Nuovo</a></div>
      <label class="searchbox">${icon('search')}<input id="q" type="search" placeholder="Cerca materiale" value="${esc(search)}"></label>
      ${cats.length ? cats.map((c) => `<h2 class="cat">${esc(c)}</h2><div class="list">${groups[c].map((m) => {
        const reusable = isReusable(m);
        const low = !reusable && num(m.minStock) > 0 && num(m.stock) <= num(m.minStock);
        const pct = num(m.minStock) > 0 ? Math.min(100, num(m.stock) / (num(m.minStock) * 3) * 100) : null;
        return `<a class="card mat ${low ? 'low' : ''}" href="#/materiali/${m.id}">
          <div class="grow">
            <h3>${esc(m.name)} ${reusable ? '<span class="pill soft">riutilizzabile</span>' : ''}</h3>
            <p class="muted small">${fmtEur(num(m.purchasePrice))} per ${fmtNum(num(m.purchaseQty))} ${unitLabel(m.purchaseUnit)} · ${unitCostText(m)}</p>
          </div>
          <div class="stock">
            <span class="${low ? 'err' : ''}">${fmtNum(num(m.stock))} ${unitLabel(m.purchaseUnit)}</span>
            ${pct !== null ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}
          </div></a>`;
      }).join('')}</div>`).join('')
        : `<div class="empty">${icon('layers')}<p>${state.materials.length ? 'Nessun risultato.' : 'Nessun materiale ancora.<br>Inserisci cosa compri e quanto lo paghi: l\'app calcola il costo al grammo, al ml, al pezzo…'}</p></div>`}`;
  },
  mount(el, _p, rerender) {
    const q = $('#q', el);
    q?.addEventListener('input', () => { search = q.value; const pos = q.selectionStart; rerender(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); });
  },
};

export const materialEditView = {
  title: 'Materiale',
  form: true,
  render({ id }) {
    const isNew = id === 'nuovo';
    const m = isNew ? { purchaseUnit: 'kg', purchaseQty: 1, category: MATERIAL_CATEGORIES[0] } : state.materials.find((x) => x.id === id);
    if (!m) return `<div class="empty"><p>Materiale non trovato.</p></div>`;
    const usedIn = isNew ? [] : state.products.filter((p) => (p.items || []).some((i) => i.materialId === id));
    const cats = [...new Set([...MATERIAL_CATEGORIES, ...state.materials.map((x) => x.category).filter(Boolean)])];
    return `
      <div class="section-head"><a href="#/materiali" class="back">${icon('back')} Materiali</a></div>
      <h1>${isNew ? 'Nuovo materiale' : esc(m.name)}</h1>
      <form id="matForm" class="grid-2" autocomplete="off">
        <div class="stack">
          <section class="card stack">
            ${field('Nome', `<input name="name" required value="${esc(m.name || '')}" placeholder="Es. Gesso ceramico">`)}
            <div class="row gap">
              ${field('Categoria', `<input name="category" list="cats" value="${esc(m.category || '')}"><datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`)}
              ${field('Fornitore', `<input name="supplier" value="${esc(m.supplier || '')}" placeholder="facoltativo">`)}
            </div>
          </section>
          <section class="card stack">
            <h3>Acquisto</h3>
            <div class="row gap">
              ${field('Quantità della confezione', `<input type="number" name="purchaseQty" min="0" step="any" required value="${esc(m.purchaseQty ?? '')}">`)}
              ${field('Unità', unitSelect('purchaseUnit', m.purchaseUnit || 'kg'))}
              ${field('Prezzo pagato €', `<input type="number" name="purchasePrice" min="0" step="0.01" required value="${esc(m.purchasePrice ?? '')}">`)}
            </div>
            <div id="unitCost" class="callout"></div>
            ${field('Densità g/ml (facoltativa)', `<input type="number" name="density" min="0" step="0.01" value="${esc(m.density || '')}" placeholder="es. 1,15 per la resina">`, 'Serve solo se compri a peso e usi a volume (o viceversa). Acqua = 1.')}
            <label class="chk"><input type="checkbox" name="reusable" ${isReusable(m) ? 'checked' : ''}> È un oggetto riutilizzabile (es. stampo in silicone)</label>
            <div id="usesBox">${field('Quanti utilizzi dura?', `<input type="number" name="lifeUses" min="1" step="1" value="${esc(m.lifeUses || '')}" placeholder="es. 50">`, 'Il costo viene diviso per il numero di utilizzi.')}</div>
          </section>
        </div>
        <div class="stack">
          <section class="card stack">
            <h3>Magazzino</h3>
            <div class="row gap">
              ${field('Scorta attuale', `<input type="number" name="stock" step="any" value="${esc(m.stock ?? '')}">`, `in <span class="pu">${unitLabel(m.purchaseUnit || 'kg')}</span>`)}
              ${field('Avvisami sotto', `<input type="number" name="minStock" min="0" step="any" value="${esc(m.minStock ?? '')}">`, `in <span class="pu">${unitLabel(m.purchaseUnit || 'kg')}</span>`)}
            </div>
            <button type="button" class="btn ghost" id="restock">${icon('plus')} Ho comprato una confezione</button>
            ${field('Note', `<textarea name="notes" rows="2">${esc(m.notes || '')}</textarea>`)}
          </section>
          ${usedIn.length ? `<section class="card"><h3>Usato in</h3><ul class="plain">${usedIn.map((p) => `<li><a href="#/prodotti/${p.id}">${esc(p.name)}</a></li>`).join('')}</ul><p class="muted small">Se cambi il prezzo, i costi di questi prodotti si aggiornano da soli.</p></section>` : ''}
          <div class="row gap end">
            ${!isNew && isAdmin() ? `<button type="button" class="btn ghost danger-text" id="del">${icon('trash')} Elimina</button>` : ''}
            <button class="btn primary" type="submit">Salva</button>
          </div>
        </div>
      </form>`;
  },
  mount(el, { id }) {
    const form = $('#matForm', el);
    if (!form) return;
    const isNew = id === 'nuovo';
    const upd = () => {
      const d = readForm(form);
      $('#usesBox', el).hidden = !d.reusable;
      const m = { ...d, lifeUses: d.reusable ? d.lifeUses : 0 };
      $('#unitCost', el).innerHTML = num(d.purchaseQty) > 0 ? `Costo: <b>${unitCostText(m)}</b>` : '';
      el.querySelectorAll('.pu').forEach((s) => { s.textContent = unitLabel(d.purchaseUnit); });
    };
    form.addEventListener('input', upd); form.addEventListener('change', upd); upd();
    $('#restock', el).addEventListener('click', () => {
      const s = form.elements.stock, q = num(form.elements.purchaseQty.value);
      s.value = Math.round((num(s.value) + q) * 1000) / 1000;
      toast(`Scorta +${fmtNum(q)} ${unitLabel(form.elements.purchaseUnit.value)} (ricorda di salvare)`, 'info');
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = readForm(form);
      const m = { ...(isNew ? {} : state.materials.find((x) => x.id === id)), ...d, lifeUses: d.reusable ? num(d.lifeUses) : 0 };
      delete m.reusable;
      if (!isNew) m.id = id;
      await store.save('materials', m, state.user?.email);
      toast('Materiale salvato'); go('#/materiali');
    });
    $('#del', el)?.addEventListener('click', async () => {
      const used = state.products.filter((p) => (p.items || []).some((i) => i.materialId === id));
      if (await confirmDialog(used.length ? `Questo materiale è usato in ${used.length} prodotti: il loro costo non sarà più corretto. Eliminare comunque?` : 'Eliminare questo materiale?', 'Elimina')) {
        await store.remove('materials', id); toast('Materiale eliminato'); go('#/materiali');
      }
    });
  },
};
