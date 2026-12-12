import { state, isAdmin, matById, priced, go, sortByName } from './state.js';
import { fmtEur, fmtNum, fmtPct, num, isReusable, mixCalc, PRICE_TYPES } from './calc.js';
import { compatibleUnits, unitLabel, familyOf, UNITS } from './units.js';
import { esc, icon, field, options, readForm, toast, confirmDialog, unitSelect, resizeImage, modal, $, $$ } from './ui.js';
import * as store from './store.js';

const thumb = (p, cls = '') => p.photo
  ? `<img class="thumb ${cls}" src="${p.photo}" alt="">`
  : `<div class="thumb ph ${cls}">${icon('flower')}</div>`;

/* ================= LISTA ================= */
let search = '';
export const productsView = {
  title: 'Prodotti',
  render() {
    const list = state.products.filter((p) => (p.name + ' ' + (p.description || '')).toLowerCase().includes(search.toLowerCase())).sort(sortByName);
    return `
      <div class="section-head"><h1>Prodotti</h1>
        <div class="row gap"><a class="btn ghost" href="#/listino">${icon('print')}<span class="hide-sm"> Listino</span></a>
        <a class="btn primary" href="#/prodotti/nuovo/modifica">${icon('plus')} Nuovo</a></div></div>
      <label class="searchbox">${icon('search')}<input id="q" type="search" placeholder="Cerca prodotto" value="${esc(search)}"></label>
      ${list.length ? `<div class="cards">${list.map((p) => {
        const { cost, prices } = priced(p);
        const normal = prices.find((x) => x.key === 'normale');
        const err = cost.lines.some((l) => l.error);
        return `<a class="card product" href="#/prodotti/${p.id}">
          ${thumb(p)}
          <div class="pbody">
            <h3>${esc(p.name)}</h3>
            <p class="muted small clamp">${esc(p.description || '')}</p>
            <div class="row between small"><span class="muted">costo ${fmtEur(cost.total)}</span><b>${fmtEur(normal.price)}</b></div>
            ${err ? `<span class="pill warn-pill">${icon('alert')} controlla materiali</span>` : ''}
          </div></a>`;
      }).join('')}</div>`
        : `<div class="empty">${icon('box')}<p>${state.products.length ? 'Nessun risultato.' : 'Nessun prodotto ancora.<br>Crea il primo: inserisci i materiali e l\'app calcola costo e prezzi.'}</p></div>`}`;
  },
  mount(el, _p, rerender) {
    const q = $('#q', el);
    q?.addEventListener('input', () => { search = q.value; const pos = q.selectionStart; rerender(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); });
  },
};

/* ================= DETTAGLIO ================= */
export function costTable(cost) {
  const row = (l, v, cls = '') => `<tr class="${cls}"><td>${l}</td><td class="num">${fmtEur(v)}</td></tr>`;
  return `<table class="tbl">
    <tbody>
      ${cost.lines.map((l) => `<tr><td>${esc(l.mat?.name || '⚠ materiale mancante')}
        <span class="muted small">${fmtNum(l.qty)} ${unitLabel(l.unit)}${l.mat && isReusable(l.mat) ? ' (uso)' : ''}</span>
        ${l.error ? `<div class="err small">${esc(l.error)}</div>` : ''}</td><td class="num">${fmtEur(l.cost)}</td></tr>`).join('')}
      ${row('<b>Materiali</b>', cost.materials, 'sub')}
      ${cost.waste ? row(`Scarto ${fmtNum(cost.wastePct)}%`, cost.waste) : ''}
      ${row('Manodopera', cost.labor)}
      ${cost.packaging ? row('Imballaggio', cost.packaging) : ''}
      ${cost.extra ? row('Altri costi', cost.extra) : ''}
      ${cost.overhead ? row('Costi generali', cost.overhead) : ''}
      ${row('<b>Costo netto</b>', cost.total, 'total')}
    </tbody></table>`;
}

export function priceCards(prices, cost) {
  return `<div class="prices">${prices.map((p) => `
    <div class="price-card pc-${p.key} ${p.set ? '' : 'unset'}">
      <span class="lbl">${p.label}</span>
      <b>${p.set ? fmtEur(p.price) : '—'}</b>
      <small>${p.set ? `guadagno ${fmtEur(p.profit)} · ${fmtPct(p.margin)}` : p.hint}</small>
      ${p.set && p.price < cost.total ? `<small class="err">sotto il costo!</small>` : ''}
    </div>`).join('')}</div>`;
}

export const productDetailView = {
  title: 'Prodotto',
  render({ id }) {
    const p = state.products.find((x) => x.id === id);
    if (!p) return `<div class="empty"><p>Prodotto non trovato.</p><a href="#/prodotti" class="btn">Torna ai prodotti</a></div>`;
    const { cost, prices } = priced(p);
    const orders = state.orders.filter((o) => o.productId === id && o.status !== 'consegnato').length;
    return `
      <div class="section-head"><a href="#/prodotti" class="back">${icon('back')} Prodotti</a>
        <div class="row gap">
          <button class="btn ghost" id="dup" title="Duplica">${icon('copy')}</button>
          <a class="btn" href="#/prodotti/${id}/modifica">${icon('edit')} Modifica</a></div></div>
      <div class="detail-head">${thumb(p, 'lg')}<div>
        <h1>${esc(p.name)}</h1><p class="muted">${esc(p.description || '')}</p>
        <p class="small">${icon('clock')} ${fmtNum(num(p.laborMinutes))} min di lavoro · ${fmtNum(num(p.curingDays))} giorni di asciugatura${orders ? ` · <a href="#/ordini">${orders} ordini aperti</a>` : ''}</p>
        <a class="btn primary" href="#/ordini/nuovo?prodotto=${id}">${icon('plus')} Nuovo ordine</a>
      </div></div>
      <h2>Prezzi di vendita</h2>
      ${priceCards(prices, cost)}
      <h2>Come si arriva al costo</h2>
      <section class="card">${costTable(cost)}</section>
      ${isAdmin() ? `<p><button class="btn ghost danger-text" id="del">${icon('trash')} Elimina prodotto</button></p>` : ''}`;
  },
  mount(el, { id }) {
    const p = state.products.find((x) => x.id === id);
    $('#dup', el)?.addEventListener('click', async () => {
      const copy = { ...p, id: undefined, name: p.name + ' (copia)' };
      const nid = await store.save('products', copy, state.user?.email);
      toast('Prodotto duplicato'); go(`#/prodotti/${nid}/modifica`);
    });
    $('#del', el)?.addEventListener('click', async () => {
      const used = state.orders.filter((o) => o.productId === id && o.status !== 'consegnato').length;
      if (await confirmDialog(`Eliminare "${p.name}"?${used ? ` È usato in ${used} ordini aperti.` : ''}`, 'Elimina')) {
        await store.remove('products', id); toast('Prodotto eliminato'); go('#/prodotti');
      }
    });
  },
};

/* ================= EDITOR ================= */
let draft = null;
export const productEditView = {
  title: 'Modifica prodotto',
  form: true,
  render({ id }) {
    const isNew = id === 'nuovo';
    const src = isNew ? { name: '', items: [], laborMinutes: 30, curingDays: 0 } : state.products.find((x) => x.id === id);
    if (!src) return `<div class="empty"><p>Prodotto non trovato.</p></div>`;
    draft = JSON.parse(JSON.stringify(src));
    draft.items ||= [];
    const s = state.settings;
    return `
      <div class="section-head"><a href="${isNew ? '#/prodotti' : '#/prodotti/' + id}" class="back">${icon('back')} ${isNew ? 'Prodotti' : 'Annulla'}</a></div>
      <h1>${isNew ? 'Nuovo prodotto' : 'Modifica ' + esc(src.name)}</h1>
      <form id="prodForm" class="grid-2" autocomplete="off">
        <div class="stack">
          <section class="card stack">
            <div class="row gap top">
              <label class="photo-pick" title="Foto">
                <span id="photoBox">${thumb(draft)}</span>
                <input type="file" accept="image/*" id="photo" hidden>
                <span class="small muted">${icon('camera')} foto</span>
              </label>
              <div class="stack grow">
                ${field('Nome', `<input name="name" required value="${esc(draft.name)}" placeholder="Es. Sottovaso fiore in gesso">`)}
                ${field('Descrizione', `<input name="description" value="${esc(draft.description || '')}" placeholder="Misure, colore…">`)}
              </div>
            </div>
          </section>
          <section class="card stack">
            <div class="row between"><h3>Materiali usati per 1 pezzo</h3></div>
            <div id="lines"></div>
            <div class="row gap wrap">
              <button type="button" class="btn ghost" id="addLine">${icon('plus')} Materiale</button>
              <button type="button" class="btn ghost" id="fromMix">${icon('beaker')} Da una miscela</button>
            </div>
            ${!state.materials.length ? `<p class="muted small">Non hai ancora materiali: <a href="#/materiali/nuovo">aggiungili in Materiali</a> con il prezzo di acquisto.</p>` : ''}
          </section>
          <section class="card stack">
            <h3>Tempo e altri costi</h3>
            <div class="row gap">
              ${field('Minuti di lavoro', `<input type="number" name="laborMinutes" min="0" step="1" value="${esc(draft.laborMinutes ?? '')}">`, `a ${fmtEur(s.hourlyRate)}/ora`)}
              ${field('Giorni di asciugatura', `<input type="number" name="curingDays" min="0" step="0.5" value="${esc(draft.curingDays ?? '')}">`, 'per la priorità')}
            </div>
            <div class="row gap">
              ${field('Imballaggio €', `<input type="number" name="packagingCost" min="0" step="0.01" value="${esc(draft.packagingCost ?? '')}">`, 'se non è già tra i materiali')}
              ${field('Altri costi €', `<input type="number" name="extraCost" min="0" step="0.01" value="${esc(draft.extraCost ?? '')}">`, 'es. spedizione inclusa')}
            </div>
            ${field('Scarto % (solo per questo prodotto)', `<input type="number" name="wastePct" min="0" step="1" value="${esc(draft.wastePct ?? '')}" placeholder="predefinito ${fmtNum(s.wastePct)}%">`)}
          </section>
        </div>
        <div class="stack sticky">
          <section class="card stack">
            <h3>Prezzi</h3>
            ${field('Il tuo prezzo (scritto a mano)', `<input type="number" name="manualPrice" min="0" step="0.01" value="${esc(draft.manualPrice || '')}" placeholder="facoltativo">`)}
            ${field('Supplemento personalizzazione €', `<input type="number" name="customSurcharge" min="0" step="0.5" value="${esc(draft.customSurcharge ?? '')}" placeholder="predefinito ${fmtEur(s.customSurcharge)}">`)}
            <div id="livePrices"></div>
            <details><summary>Dettaglio costo</summary><div id="liveCost"></div></details>
          </section>
          <button class="btn primary block" type="submit">Salva prodotto</button>
        </div>
      </form>`;
  },
  mount(el, { id }) {
    const form = $('#prodForm', el);
    if (!form) return;
    const isNew = id === 'nuovo';
    const mats = [...state.materials].sort(sortByName);
    const linesBox = $('#lines', el);

    const syncDraft = () => {
      const d = readForm(form);
      for (const k of ['name', 'description', 'laborMinutes', 'curingDays', 'packagingCost', 'extraCost', 'wastePct', 'manualPrice', 'customSurcharge']) draft[k] = d[k];
      $$('.line', linesBox).forEach((row, i) => {
        draft.items[i] = {
          materialId: $('[data-k=materialId]', row).value,
          qty: num($('[data-k=qty]', row).value),
          unit: $('[data-k=unit]', row).value,
        };
      });
    };
    const live = () => {
      syncDraft();
      const { cost, prices } = priced(draft);
      $('#livePrices', el).innerHTML = `<div class="kv"><span>Costo netto</span><b class="big">${fmtEur(cost.total)}</b></div>` +
        prices.map((p) => `<div class="kv"><span>${p.label}</span><span>${p.set ? `<b>${fmtEur(p.price)}</b> <small class="muted">${fmtPct(p.margin)}</small>` : '—'}</span></div>`).join('');
      $('#liveCost', el).innerHTML = costTable(cost);
      $$('.line', linesBox).forEach((row, i) => {
        const l = cost.lines[i];
        $('.lc', row).innerHTML = l?.error ? `<span class="err" title="${esc(l.error)}">${icon('alert')}</span>` : fmtEur(l?.cost || 0);
      });
    };
    const lineHtml = (it) => {
      const m = state.materials.find((x) => x.id === it.materialId);
      const allowed = m ? (isReusable(m) ? ['pz'] : compatibleUnits(m.purchaseUnit, num(m.density))) : Object.keys(UNITS);
      const unit = allowed.includes(it.unit) ? it.unit : (m ? (isReusable(m) ? 'pz' : defaultUseUnit(m.purchaseUnit)) : 'g');
      return `<div class="line">
        <select data-k="materialId">${options(mats.map((x) => ({ value: x.id, label: x.name + (isReusable(x) ? ' ♻' : '') })), it.materialId, 'Materiale…')}</select>
        <input data-k="qty" type="number" min="0" step="any" value="${esc(it.qty ?? '')}" placeholder="q.tà">
        ${unitSelect('', unit, allowed, 'data-k="unit"')}
        <span class="lc num"></span>
        <button type="button" class="icon-btn" data-del title="Rimuovi">${icon('trash')}</button>
      </div>`;
    };
    const drawLines = () => {
      linesBox.innerHTML = draft.items.length ? draft.items.map(lineHtml).join('') : '<p class="muted small">Nessun materiale. Aggiungine uno: gesso, cera, stoppino, stampo…</p>';
      live();
    };
    drawLines();

    linesBox.addEventListener('change', (e) => {
      if (e.target.dataset.k === 'materialId') { syncDraft(); drawLines(); }
      else live();
    });
    linesBox.addEventListener('input', live);
    linesBox.addEventListener('click', (e) => {
      if (e.target.closest('[data-del]')) {
        syncDraft();
        const i = $$('.line', linesBox).indexOf(e.target.closest('.line'));
        draft.items.splice(i, 1); drawLines();
      }
    });
    form.addEventListener('input', (e) => { if (!linesBox.contains(e.target)) live(); });
    $('#addLine', el).addEventListener('click', () => { syncDraft(); draft.items.push({ materialId: '', qty: '', unit: 'g' }); drawLines(); $$('.line select', linesBox).at(-1)?.focus(); });
    $('#fromMix', el).addEventListener('click', async () => {
      syncDraft();
      const res = await mixPicker();
      if (res?.lines.length) {
        draft.items.push(...res.lines);
        if (!num(draft.curingDays) && num(res.curingDays)) { draft.curingDays = res.curingDays; form.elements.curingDays.value = res.curingDays; }
        drawLines(); toast(`Aggiunti ${res.lines.length} materiali dalla miscela`);
      }
    });
    $('#photo', el).addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { draft.photo = await resizeImage(f); $('#photoBox', el).innerHTML = thumb(draft); } catch { toast('Impossibile leggere la foto', 'err'); }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncDraft();
      const out = { ...draft, items: draft.items.filter((i) => i.materialId) };
      if (!isNew) out.id = id;
      const nid = await store.save('products', out, state.user?.email);
      toast('Prodotto salvato'); go('#/prodotti/' + nid);
    });
  },
};

function defaultUseUnit(purchaseUnit) {
  const fam = familyOf(purchaseUnit);
  return { massa: 'g', volume: 'ml', lunghezza: 'cm', area: 'cm2', pezzi: 'pz' }[fam] || purchaseUnit;
}

/** Finestra: scegli una miscela + volume dello stampo → righe materiale. */
function mixPicker() {
  const mixes = [...state.mixes].sort(sortByName);
  if (!mixes.length) { toast('Non ci sono miscele: creale in Impostazioni', 'err'); return Promise.resolve(null); }
  return modal(`
    <h3>${icon('beaker')} Aggiungi da una miscela</h3>
    <form id="mp" class="stack">
      ${field('Miscela', `<select name="mix">${options(mixes.map((m) => ({ value: m.id, label: m.name })), mixes[0].id)}</select>`)}
      <div class="row gap">
        ${field('Misura', `<select name="mode"><option value="volume">Volume stampo (ml)</option><option value="peso">Peso miscela (g)</option></select>`)}
        ${field('Valore', `<input type="number" name="value" min="0" step="any" required placeholder="es. 120">`)}
      </div>
      <p class="hint">Trucco: riempi lo stampo d'acqua e pesala. 1 g d'acqua = 1 ml.</p>
      <div id="mpOut" class="small"></div>
      <div class="row end gap"><button type="button" class="btn ghost" data-close>Annulla</button><button class="btn primary">Aggiungi</button></div>
    </form>`, (d, close) => {
    const f = $('#mp', d);
    const calc = () => {
      const v = readForm(f);
      const mix = state.mixes.find((m) => m.id === v.mix);
      const r = mixCalc(mix, { mode: v.mode, value: v.value, pieces: 1, extraPct: 0 });
      const all = [...r.rows, ...r.addRows];
      $('#mpOut', d).innerHTML = num(v.value) ? all.map((c) => `<div class="kv"><span>${esc(c.name)}${c.materialId ? '' : ' <span class="err">(non collegato a un materiale)</span>'}</span><b>${fmtNum(c.g, 1)} g</b></div>`).join('') : '';
      return { r: all, mix };
    };
    f.addEventListener('input', calc);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const { r, mix } = calc();
      const lines = r.filter((c) => c.materialId && state.materials.some((m) => m.id === c.materialId)).map((c) => {
        const m = state.materials.find((x) => x.id === c.materialId);
        const toMl = familyOf(m.purchaseUnit) === 'volume' && !(num(m.density) > 0);
        return { materialId: c.materialId, qty: Math.round((toMl ? c.ml : c.g) * 10) / 10, unit: toMl ? 'ml' : 'g' };
      });
      if (lines.length < r.length) toast('Alcuni componenti non sono collegati a un materiale: collegali in Impostazioni → Miscele', 'info');
      close({ lines, curingDays: mix.curingDays });
    });
  });
}

/* ================= LISTINO (stampa) ================= */
let listinoCols = { manuale: false, lancio: true, normale: true, personalizzato: true };
export const listinoView = {
  title: 'Listino',
  render() {
    const list = [...state.products].sort(sortByName);
    return `
      <div class="section-head no-print"><a href="#/prodotti" class="back">${icon('back')} Prodotti</a>
        <button class="btn primary" id="print">${icon('print')} Stampa / PDF</button></div>
      <div class="row gap wrap no-print small">${PRICE_TYPES.map((t) => `<label class="chk"><input type="checkbox" data-col="${t.key}" ${listinoCols[t.key] ? 'checked' : ''}> ${t.label}</label>`).join('')}</div>
      <div class="listino">
        <h1 class="brand-title">Bloom Lab <small>listino prezzi</small></h1>
        <table class="tbl">
          <thead><tr><th></th><th>Prodotto</th>${PRICE_TYPES.filter((t) => listinoCols[t.key]).map((t) => `<th class="num">${t.label}</th>`).join('')}</tr></thead>
          <tbody>${list.map((p) => {
            const { prices } = priced(p);
            return `<tr><td class="tcell">${thumb(p, 'sm')}</td><td><b>${esc(p.name)}</b><div class="muted small">${esc(p.description || '')}</div></td>
              ${prices.filter((x) => listinoCols[x.key]).map((x) => `<td class="num">${x.set ? fmtEur(x.price) : '—'}</td>`).join('')}</tr>`;
          }).join('')}</tbody>
        </table>
        <p class="muted small">Aggiornato al ${new Date().toLocaleDateString('it-IT')}</p>
      </div>`;
  },
  mount(el, _p, rerender) {
    $('#print', el)?.addEventListener('click', () => window.print());
    el.addEventListener('change', (e) => { const c = e.target.dataset.col; if (c) { listinoCols[c] = e.target.checked; rerender(); } });
  },
};
