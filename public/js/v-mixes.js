import { state, isAdmin, matById, go, sortByName } from './state.js';
import { mixCalc, fmtNum, fmtEur, num, lineCost } from './calc.js';
import { esc, icon, field, options, readForm, toast, confirmDialog, $, $$ } from './ui.js';
import { DEFAULT_MIXES } from './defaults.js';
import * as store from './store.js';

const ratioText = (mix) => {
  const b = (mix.components || []).filter((c) => (c.kind || 'base') === 'base');
  return b.map((c) => fmtNum(num(c.parts), 2)).join(' : ') + (mix.ratioBy === 'volume' ? ' in volume' : ' in peso');
};

/* ================= CALCOLATORE ================= */
const inputs = {}; // valori ricordati per miscela
export const mixesView = {
  title: 'Miscele',
  render({ id }) {
    const mixes = [...state.mixes].sort(sortByName);
    if (!mixes.length) return `<h1>Miscele</h1><div class="empty">${icon('beaker')}<p>Nessuna miscela. ${isAdmin() ? '<a href="#/impostazioni/miscela/nuova">Creane una</a>' : ''}</p></div>`;
    const cur = mixes.find((m) => m.id === id) || mixes[0];
    const inp = inputs[cur.id] ||= { mode: 'volume', value: '', pieces: 1, extraPct: state.settings.defaultExtraPct ?? 10 };
    return `
      <div class="section-head"><h1>Miscele</h1>${isAdmin() ? `<a class="btn ghost" href="#/impostazioni/miscela/${cur.id}">${icon('edit')}<span class="hide-sm"> Proporzioni</span></a>` : ''}</div>
      <div class="chips">${mixes.map((m) => `<a class="chip ${m.id === cur.id ? 'on' : ''}" href="#/miscele/${m.id}">${esc(m.name)}</a>`).join('')}</div>
      <div class="grid-2">
        <section class="card stack">
          <h3>${esc(cur.name)} <span class="muted small">${ratioText(cur)}</span></h3>
          <form id="mixForm" class="stack" autocomplete="off">
            <div class="seg" role="radiogroup">
              <label class="${inp.mode === 'volume' ? 'on' : ''}"><input type="radio" name="mode" value="volume" ${inp.mode === 'volume' ? 'checked' : ''} hidden>Volume stampo</label>
              <label class="${inp.mode === 'peso' ? 'on' : ''}"><input type="radio" name="mode" value="peso" ${inp.mode === 'peso' ? 'checked' : ''} hidden>Peso desiderato</label>
            </div>
            ${field(inp.mode === 'volume' ? 'Volume dello stampo (ml)' : 'Peso della miscela (g)', `<input class="xl" type="number" name="value" min="0" step="any" inputmode="decimal" value="${esc(inp.value)}" placeholder="0" autofocus>`,
              inp.mode === 'volume' ? 'Riempi lo stampo d\'acqua e pesala: 1 g d\'acqua = 1 ml.' : '')}
            <div class="row gap">
              ${field('Quanti pezzi', `<input type="number" name="pieces" min="1" step="1" value="${esc(inp.pieces)}">`)}
              ${field('Margine extra %', `<input type="number" name="extraPct" min="0" step="1" value="${esc(inp.extraPct)}">`, 'per ciò che resta nel bicchiere')}
            </div>
          </form>
          ${cur.notes ? `<details open><summary>Come si prepara</summary><p class="small">${esc(cur.notes)}</p></details>` : ''}
          <div class="row gap wrap small muted">
            ${num(cur.potLife) ? `<span>${icon('clock')} lavorabile ~${fmtNum(cur.potLife)} min</span>` : ''}
            ${cur.demoldTime ? `<span>sformatura ${esc(cur.demoldTime)}</span>` : ''}
            ${num(cur.curingDays) ? `<span>asciugatura completa ${fmtNum(cur.curingDays)} gg</span>` : ''}
          </div>
        </section>
        <section class="card stack result" id="mixOut"></section>
      </div>`;
  },
  mount(el, { id }, rerender) {
    const form = $('#mixForm', el);
    if (!form) return;
    const mixes = [...state.mixes].sort(sortByName);
    const cur = mixes.find((m) => m.id === id) || mixes[0];
    const out = $('#mixOut', el);
    const draw = () => {
      const v = readForm(form);
      Object.assign(inputs[cur.id], v);
      if (!num(v.value)) { out.innerHTML = `<div class="empty small">${icon('drop')}<p>Inserisci ${v.mode === 'volume' ? 'il volume dello stampo' : 'il peso'} per vedere le dosi.</p></div>`; return; }
      const r = mixCalc(cur, v);
      const mats = matById();
      let cost = 0, costKnown = true;
      const rowHtml = (c, add) => {
        const m = mats[c.materialId];
        if (m) cost += lineCost({ qty: c.g, unit: 'g' }, m).cost || 0; else costKnown = false;
        const main = add && c.display === 'gocce' ? `${fmtNum(c.drops, 0)} gocce` : c.display === 'ml' ? `${fmtNum(c.ml, 1)} ml` : `${fmtNum(c.g, 1)} g`;
        const sec = add && c.display === 'gocce' ? `≈ ${fmtNum(c.g, 2)} g` : c.display === 'ml' ? `${fmtNum(c.g, 1)} g` : (cur.ratioBy === 'volume' || c.name.toLowerCase().includes('acqua') ? `${fmtNum(c.ml, 1)} ml` : '');
        return `<div class="dose ${add ? 'add' : ''}"><span>${esc(c.name)}${add ? ` <small class="muted">${fmtNum(num(c.pct), 2)}%</small>` : ''}</span><b>${main}</b><small class="muted">${sec}</small></div>`;
      };
      out.innerHTML = `<h3>Dosi${r.pieces > 1 ? ` per ${r.pieces} pezzi` : ''}</h3>
        ${r.rows.map((c) => rowHtml(c, false)).join('')}
        ${r.addRows.map((c) => rowHtml(c, true)).join('')}
        <div class="dose total"><span>Totale miscela</span><b>${fmtNum(r.totalG, 0)} g</b><small class="muted">incluso +${fmtNum(num(v.extraPct))}%</small></div>
        ${costKnown && cost > 0 ? `<p class="muted small">Costo materiali di questa miscela: <b>${fmtEur(cost)}</b></p>` : ''}`;
    };
    form.addEventListener('input', draw);
    form.addEventListener('change', (e) => { if (e.target.name === 'mode') { inputs[cur.id].mode = e.target.value; inputs[cur.id].value = ''; rerender(); } });
    draw();
  },
};

/* ================= EDITOR MISCELA (Impostazioni) ================= */
let draft = null;
export const mixEditView = {
  title: 'Miscela',
  form: true,
  render({ id }) {
    if (!isAdmin()) return `<div class="empty"><p>Solo un amministratore può modificare le miscele.</p></div>`;
    const isNew = id === 'nuova';
    const src = isNew ? { name: '', ratioBy: 'peso', density: 1, components: [{ name: '', parts: 1, kind: 'base', density: 1 }] } : state.mixes.find((m) => m.id === id);
    if (!src) return `<div class="empty"><p>Miscela non trovata.</p></div>`;
    draft = JSON.parse(JSON.stringify(src));
    return `
      <div class="section-head"><a href="#/impostazioni" class="back">${icon('back')} Impostazioni</a></div>
      <h1>${isNew ? 'Nuova miscela' : esc(src.name)}</h1>
      <form id="mixEdit" class="stack" autocomplete="off">
        <section class="card stack">
          ${field('Nome', `<input name="name" required value="${esc(draft.name)}" placeholder="Es. Gesso alabastrino">`)}
          <div class="row gap wrap">
            ${field('Proporzioni espresse', `<select name="ratioBy">${options([{ value: 'peso', label: 'in peso (g)' }, { value: 'volume', label: 'in volume (ml)' }], draft.ratioBy)}</select>`)}
            ${field('Densità miscela g/ml', `<input type="number" name="density" min="0.1" step="0.01" value="${esc(draft.density ?? 1)}">`, 'quanti grammi pesa 1 ml di miscela')}
          </div>
          <div class="row gap wrap">
            ${field('Lavorabilità (min)', `<input type="number" name="potLife" min="0" step="1" value="${esc(draft.potLife ?? '')}">`)}
            ${field('Sformatura', `<input name="demoldTime" value="${esc(draft.demoldTime || '')}" placeholder="es. 45 min">`)}
            ${field('Asciugatura completa (giorni)', `<input type="number" name="curingDays" min="0" step="0.5" value="${esc(draft.curingDays ?? '')}">`)}
          </div>
        </section>
        <section class="card stack">
          <h3>Componenti</h3>
          <p class="hint">Le <b>componenti base</b> si dividono per parti (es. Gesso 100 : Acqua 70). Gli <b>additivi</b> (coloranti, pigmenti, profumi) sono una % del peso delle componenti base.</p>
          <div id="comps"></div>
          <div class="row gap"><button type="button" class="btn ghost" data-add="base">${icon('plus')} Componente</button><button type="button" class="btn ghost" data-add="additivo">${icon('plus')} Additivo / colore</button></div>
          <div id="preview" class="callout"></div>
        </section>
        <section class="card">${field('Istruzioni / note', `<textarea name="notes" rows="3">${esc(draft.notes || '')}</textarea>`)}</section>
        <div class="row gap end">
          ${!isNew ? `<button type="button" class="btn ghost danger-text" id="del">${icon('trash')} Elimina</button>` : ''}
          <button class="btn primary">Salva miscela</button>
        </div>
      </form>`;
  },
  mount(el, { id }) {
    const form = $('#mixEdit', el);
    if (!form) return;
    const isNew = id === 'nuova';
    const comps = $('#comps', el);
    const mats = [...state.materials].sort(sortByName);
    const compHtml = (c) => {
      const add = c.kind === 'additivo';
      return `<div class="comp ${add ? 'is-add' : ''}">
        <input data-k="name" value="${esc(c.name || '')}" placeholder="${add ? 'Es. Colorante' : 'Es. Gesso'}" required>
        <label class="mini">${add ? '%' : 'parti'}<input data-k="${add ? 'pct' : 'parts'}" type="number" min="0" step="any" value="${esc(add ? c.pct ?? '' : c.parts ?? '')}"></label>
        <label class="mini">g/ml<input data-k="density" type="number" min="0" step="0.01" value="${esc(c.density ?? '')}" placeholder="1"></label>
        ${add ? `<label class="mini">mostra<select data-k="display">${options([{ value: 'g', label: 'g' }, { value: 'ml', label: 'ml' }, { value: 'gocce', label: 'gocce' }], c.display || 'g')}</select></label>` : ''}
        <label class="mini grow">materiale (per il costo)<select data-k="materialId">${options(mats.map((m) => ({ value: m.id, label: m.name })), c.materialId, '— nessuno —')}</select></label>
        <button type="button" class="icon-btn" data-del>${icon('trash')}</button>
      </div>`;
    };
    const sync = () => {
      Object.assign(draft, readForm(form));
      draft.components = $$('.comp', comps).map((row, i) => {
        const c = { kind: draft.components[i].kind || 'base' };
        $$('[data-k]', row).forEach((inp) => { c[inp.dataset.k] = inp.type === 'number' ? (inp.value === '' ? '' : Number(inp.value)) : inp.value; });
        return c;
      });
    };
    const preview = () => {
      sync();
      const r = mixCalc(draft, { mode: 'volume', value: 100, pieces: 1, extraPct: 0 });
      $('#preview', el).innerHTML = `Esempio per <b>100 ml</b> di stampo: ` +
        [...r.rows, ...r.addRows].map((c) => `${esc(c.name || '?')} <b>${c.kind === 'additivo' && c.display === 'gocce' ? fmtNum(c.drops, 0) + ' gocce' : fmtNum(c.g, 1) + ' g'}</b>`).join(' · ');
    };
    const draw = () => { comps.innerHTML = draft.components.map(compHtml).join(''); preview(); };
    draw();
    form.addEventListener('input', preview);
    form.addEventListener('change', preview);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-add]');
      if (a) { sync(); draft.components.push(a.dataset.add === 'additivo' ? { name: '', kind: 'additivo', pct: 1, display: 'g', density: 1 } : { name: '', kind: 'base', parts: 1, density: 1 }); draw(); }
      if (e.target.closest('[data-del]')) { sync(); draft.components.splice($$('.comp', comps).indexOf(e.target.closest('.comp')), 1); draw(); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); sync();
      if (!draft.components.some((c) => c.kind !== 'additivo')) { toast('Serve almeno una componente base', 'err'); return; }
      const out = { ...draft };
      if (!isNew) out.id = id;
      await store.save('mixes', out, state.user?.email);
      toast('Miscela salvata'); go('#/impostazioni');
    });
    $('#del', el)?.addEventListener('click', async () => {
      if (await confirmDialog('Eliminare questa miscela?', 'Elimina')) { await store.remove('mixes', id); toast('Miscela eliminata'); go('#/impostazioni'); }
    });
  },
};

/** Ricrea le miscele predefinite che mancano. */
export async function restoreDefaultMixes() {
  let n = 0;
  for (const m of DEFAULT_MIXES) {
    if (state.mixes.some((x) => x.id === m.id)) continue;
    await store.save('mixes', { ...m, components: m.components.map(({ materialKey, ...c }) => c) }, state.user?.email);
    n++;
  }
  toast(n ? `Ripristinate ${n} miscele` : 'Le miscele predefinite ci sono già', 'info');
}
