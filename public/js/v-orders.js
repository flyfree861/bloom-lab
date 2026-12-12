import { state, isAdmin, prodById, matById, priced, scheduleFor, go, sortByName } from './state.js';
import { STATUSES, LEVELS, sortByPriority, orderUnitPrice, fmtEur, fmtDate, relDays, fmtNum, num, PRICE_TYPES, isReusable } from './calc.js';
import { convert } from './units.js';
import { esc, icon, field, options, readForm, toast, confirmDialog, $, $$ } from './ui.js';
import * as store from './store.js';

const statusLabel = (k) => STATUSES.find((s) => s.key === k)?.label || k;
const nextStatus = (k) => { const i = STATUSES.findIndex((s) => s.key === k); return STATUSES[i + 1]?.key; };

function orderRows(filter) {
  const prods = prodById();
  return sortByPriority(state.orders
    .filter(filter)
    .map((o) => ({ o, p: prods[o.productId], sched: scheduleFor(o) })));
}

function orderCard({ o, p, sched }) {
  const lvl = LEVELS[sched.level];
  const startTxt = sched.startBy && !['pronto', 'consegnato'].includes(sched.level)
    ? `<span class="muted">${icon('clock')} inizia ${sched.daysToStart <= 0 ? (sched.daysToStart === 0 ? 'oggi' : 'subito') : relDays(sched.daysToStart)}</span>` : '';
  const nxt = nextStatus(o.status || 'da_fare');
  return `<article class="card order lvl-${sched.level}" data-open="#/ordini/${o.id}">
    <div class="order-main">
      <div class="row between">
        <span class="pill lvl">${lvl.label}</span>
        <span class="pill soft">${statusLabel(o.status || 'da_fare')}</span>
      </div>
      <h3>${esc(p?.name || 'Prodotto eliminato')} <span class="qty">× ${fmtNum(o.qty)}</span></h3>
      <p class="muted">${esc(o.customer || 'Senza cliente')}${o.customizationNotes ? ' · ✎ personalizzato' : ''}</p>
      <div class="row gap wrap small">
        <span>${icon('flag')} consegna <b>${fmtDate(o.deliveryDate)}</b>${sched.daysToDelivery !== undefined ? ` (${relDays(sched.daysToDelivery)})` : ''}</span>
        ${startTxt}
      </div>
    </div>
    ${nxt ? `<button class="btn tiny ghost advance" data-advance="${o.id}" title="Passa a: ${statusLabel(nxt)}">${statusLabel(nxt)} ${icon('arrowRight')}</button>` : ''}
  </article>`;
}

function bindCards(el) {
  el.addEventListener('click', async (e) => {
    const adv = e.target.closest('[data-advance]');
    if (adv) {
      e.stopPropagation();
      const o = state.orders.find((x) => x.id === adv.dataset.advance);
      if (o) await saveOrder({ ...o, status: nextStatus(o.status || 'da_fare') }, o);
      return;
    }
    const card = e.target.closest('[data-open]');
    if (card) go(card.dataset.open);
  });
}

/* ================= PRIORITÀ (home) ================= */
export const priorityView = {
  title: 'Priorità',
  render() {
    const rows = orderRows((o) => o.status !== 'consegnato');
    const count = (l) => rows.filter((r) => r.sched.level === l).length;
    const low = state.materials.filter((m) => !isReusable(m) && num(m.minStock) > 0 && num(m.stock) <= num(m.minStock)).sort(sortByName);
    const first = (state.user?.displayName || '').split(' ')[0];
    const today = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    return `
      <header class="hero">
        <p class="eyebrow">${esc(today)}</p>
        <h1>Ciao${first ? ' ' + esc(first) : ''} ${icon('flower', 'accent')}</h1>
        <div class="stats">
          <div class="stat s-ritardo"><b>${count('ritardo')}</b><span>in ritardo</span></div>
          <div class="stat s-urgente"><b>${count('urgente')}</b><span>da iniziare ora</span></div>
          <div class="stat s-alta"><b>${count('alta')}</b><span>entro 3 giorni</span></div>
          <div class="stat"><b>${rows.length}</b><span>ordini aperti</span></div>
        </div>
      </header>
      ${low.length ? `<section class="card warn">
        <h3>${icon('alert')} Materiali in esaurimento</h3>
        <ul class="plain">${low.map((m) => `<li><a href="#/materiali/${m.id}">${esc(m.name)}</a> <span class="muted">— restano ${fmtNum(m.stock)} ${esc(m.purchaseUnit)}</span></li>`).join('')}</ul>
      </section>` : ''}
      <div class="section-head"><h2>Cosa fare prima</h2><a class="btn primary" href="#/ordini/nuovo">${icon('plus')} Ordine</a></div>
      ${rows.length ? `<div class="list">${rows.map(orderCard).join('')}</div>`
        : `<div class="empty">${icon('flower')}<p>Nessun ordine aperto.<br>Quando aggiungi un ordine con la data di consegna, qui vedrai cosa iniziare per primo.</p></div>`}
      <p class="legend muted small">La priorità considera data di consegna, minuti di lavoro × quantità (${fmtNum(state.settings.hoursPerDay)} h al giorno), giorni di asciugatura del prodotto e ${fmtNum(state.settings.bufferDays)} giorno/i di margine.</p>`;
  },
  mount: bindCards,
};

/* ================= LISTA ORDINI ================= */
let ordersFilter = 'attivi';
export const ordersView = {
  title: 'Ordini',
  render() {
    const f = { attivi: (o) => o.status !== 'consegnato', consegnati: (o) => o.status === 'consegnato', tutti: () => true }[ordersFilter];
    const rows = orderRows(f);
    if (ordersFilter === 'consegnati') rows.sort((a, b) => (b.o.deliveryDate || '').localeCompare(a.o.deliveryDate || ''));
    const total = rows.reduce((a, r) => a + (r.p ? orderUnitPrice(r.o, priced(r.p).prices) * num(r.o.qty, 1) : 0), 0);
    return `
      <div class="section-head"><h1>Ordini</h1><a class="btn primary" href="#/ordini/nuovo">${icon('plus')} Nuovo</a></div>
      <div class="seg">${['attivi', 'consegnati', 'tutti'].map((k) => `<button data-filter="${k}" class="${k === ordersFilter ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
      <p class="muted small">${rows.length} ordini · valore ${fmtEur(total)}</p>
      ${rows.length ? `<div class="list">${rows.map(orderCard).join('')}</div>` : `<div class="empty">${icon('orders')}<p>Nessun ordine qui.</p></div>`}`;
  },
  mount(el, _p, rerender) {
    bindCards(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter]');
      if (b) { ordersFilter = b.dataset.filter; rerender(); }
    });
  },
};

/* ================= FORM ORDINE ================= */
export const orderFormView = {
  title: 'Ordine',
  form: true,
  render({ id }) {
    const isNew = id === 'nuovo';
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    const o = isNew ? { qty: 1, status: 'da_fare', priceType: 'normale', productId: q.get('prodotto') || '' } : state.orders.find((x) => x.id === id);
    if (!o) return `<div class="empty"><p>Ordine non trovato.</p><a href="#/ordini" class="btn">Torna agli ordini</a></div>`;
    const prods = [...state.products].sort(sortByName);
    if (!prods.length) return `<div class="empty">${icon('box')}<p>Prima di creare un ordine aggiungi almeno un prodotto.</p><a href="#/prodotti/nuovo/modifica" class="btn primary">${icon('plus')} Nuovo prodotto</a></div>`;
    return `
      <div class="section-head"><a href="#/ordini" class="back">${icon('back')} Ordini</a></div>
      <h1>${isNew ? 'Nuovo ordine' : 'Ordine di ' + esc(o.customer || '')}</h1>
      <form id="orderForm" class="grid-2" autocomplete="off">
        <div class="stack">
          <section class="card stack">
            ${field('Prodotto', `<select name="productId" required>${options(prods.map((p) => ({ value: p.id, label: p.name })), o.productId, 'Scegli…')}</select>`)}
            <div class="row gap">
              ${field('Quantità', `<input type="number" name="qty" min="1" step="1" value="${esc(o.qty ?? 1)}" required>`)}
              ${field('Data di consegna', `<input type="date" name="deliveryDate" value="${esc(o.deliveryDate || '')}">`)}
            </div>
            ${field('Stato', `<select name="status">${options(STATUSES.map((s) => ({ value: s.key, label: s.label })), o.status || 'da_fare')}</select>`)}
          </section>
          <section class="card stack">
            <div class="row gap">
              ${field('Cliente', `<input name="customer" value="${esc(o.customer || '')}" placeholder="Nome e cognome">`)}
              ${field('Contatto', `<input name="contact" value="${esc(o.contact || '')}" placeholder="Telefono, email, Instagram…">`)}
            </div>
            ${field('Dettagli della personalizzazione', `<textarea name="customizationNotes" rows="2" placeholder="Es. iniziali, colori, frase…">${esc(o.customizationNotes || '')}</textarea>`)}
            ${field('Note', `<textarea name="notes" rows="2">${esc(o.notes || '')}</textarea>`)}
          </section>
        </div>
        <div class="stack">
          <section class="card stack">
            <h3>Prezzo</h3>
            <div id="priceChoice"></div>
            ${field('Prezzo concordato (facoltativo)', `<input type="number" name="customPrice" min="0" step="0.01" value="${esc(o.customPrice ?? '')}" placeholder="Usa il prezzo scelto sopra">`, 'Se lo scrivi, sostituisce il prezzo unitario scelto.')}
            <div id="orderSummary" class="summary"></div>
          </section>
          <div class="row gap end">
            ${!isNew && isAdmin() ? `<button type="button" class="btn ghost danger-text" id="delOrder">${icon('trash')} Elimina</button>` : ''}
            <button class="btn primary" type="submit">Salva ordine</button>
          </div>
        </div>
      </form>`;
  },
  mount(el, { id }) {
    const form = $('#orderForm', el);
    if (!form) return;
    const isNew = id === 'nuovo';
    const original = isNew ? null : state.orders.find((x) => x.id === id);
    let priceType = original?.priceType || 'normale';

    const refresh = () => {
      const d = readForm(form);
      const p = prodById()[d.productId];
      const box = $('#priceChoice', el), sum = $('#orderSummary', el);
      if (!p) { box.innerHTML = '<p class="muted">Scegli un prodotto per vedere i prezzi.</p>'; sum.innerHTML = ''; return; }
      const { cost, prices } = priced(p);
      box.innerHTML = `<div class="price-pick">${prices.map((pr) => `
        <label class="pp ${pr.key === priceType ? 'on' : ''} ${pr.set ? '' : 'disabled'}">
          <input type="radio" name="priceType" value="${pr.key}" ${pr.key === priceType ? 'checked' : ''} ${pr.set ? '' : 'disabled'}>
          <span>${pr.label}</span><b>${pr.set ? fmtEur(pr.price) : '—'}</b>
        </label>`).join('')}</div>`;
      const unit = orderUnitPrice({ ...d, priceType }, prices);
      const qty = num(d.qty, 1);
      const sched = scheduleFor({ ...d, priceType });
      sum.innerHTML = `
        <div class="kv"><span>Prezzo unitario</span><b>${fmtEur(unit)}</b></div>
        <div class="kv"><span>Totale (${fmtNum(qty)} pz)</span><b class="big">${fmtEur(unit * qty)}</b></div>
        <div class="kv muted"><span>Costo totale</span><span>${fmtEur(cost.total * qty)}</span></div>
        <div class="kv muted"><span>Guadagno stimato</span><span>${fmtEur((unit * (1 - num(state.settings.feePct) / 100) - cost.total) * qty)}</span></div>
        <hr>
        <div class="kv"><span>Lavoro</span><span>${fmtNum(num(p.laborMinutes) * qty / 60, 1)} h → ${sched.workDays} giorno/i</span></div>
        <div class="kv"><span>Asciugatura</span><span>${fmtNum(sched.curingDays)} giorni</span></div>
        ${sched.startBy ? `<div class="kv"><span>Inizia entro</span><b class="lvl-text-${sched.level}">${fmtDate(sched.startBy)} · ${LEVELS[sched.level].label}</b></div>` : '<p class="muted small">Inserisci la data di consegna per calcolare la priorità.</p>'}`;
    };
    form.addEventListener('input', (e) => { if (e.target.name === 'priceType') priceType = e.target.value; refresh(); });
    form.addEventListener('change', (e) => { if (e.target.name === 'priceType') { priceType = e.target.value; refresh(); } });
    refresh();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = readForm(form);
      const o = { ...(original || {}), ...d, priceType, qty: Math.max(1, num(d.qty, 1)) };
      if (original) o.id = original.id;
      const newId = await saveOrder(o, original);
      toast('Ordine salvato');
      go(isNew ? '#/priorita' : '#/ordini');
      return newId;
    });
    $('#delOrder', el)?.addEventListener('click', async () => {
      if (await confirmDialog('Eliminare questo ordine?', 'Elimina')) {
        await store.remove('orders', original.id); toast('Ordine eliminato'); go('#/ordini');
      }
    });
  },
};

/** Salva l'ordine e, quando inizia la lavorazione, scala i materiali dal magazzino (una volta sola). */
export async function saveOrder(o, before) {
  const started = o.status && o.status !== 'da_fare';
  if (state.settings.autoStock !== false && started && !o.stockDeducted) {
    const p = prodById()[o.productId];
    if (p) {
      const mats = matById();
      let changed = 0;
      for (const it of p.items || []) {
        const m = mats[it.materialId];
        if (!m || isReusable(m) || m.stock === '' || m.stock == null) continue; // scorta non gestita
        const q = convert(num(it.qty) * num(o.qty, 1), it.unit, m.purchaseUnit, num(m.density));
        if (q === null || !q) continue;
        const stock = Math.max(0, Math.round((num(m.stock) - q) * 1000) / 1000);
        mats[it.materialId] = { ...m, stock };
        store.save('materials', mats[it.materialId], state.user?.email);
        changed++;
      }
      o.stockDeducted = true;
      if (changed) toast(`Magazzino aggiornato (${changed} materiali scalati)`, 'info');
    }
  }
  if (!o.createdAt) o.createdAt = new Date().toISOString();
  return store.save('orders', o, state.user?.email);
}
