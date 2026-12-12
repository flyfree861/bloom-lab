import { state, isAdmin, go, sortByName } from './state.js';
import { fmtNum, num } from './calc.js';
import { esc, icon, field, options, readForm, toast, confirmDialog, download, $ } from './ui.js';
import { OWNER_EMAIL } from './config.js';
import { restoreDefaultMixes } from './v-mixes.js';
import * as store from './store.js';

/* ================= IMPOSTAZIONI ================= */
export const settingsView = {
  title: 'Impostazioni',
  form: true,
  render() {
    const s = state.settings, m = s.multipliers || {};
    const dis = isAdmin() ? '' : 'disabled';
    const n = (name, val, step = '0.01', min = '0') => `<input type="number" name="${name}" step="${step}" min="${min}" value="${esc(val ?? '')}" ${dis}>`;
    const mixes = [...state.mixes].sort(sortByName);
    return `
      <h1>Impostazioni</h1>
      ${!isAdmin() ? `<p class="callout">Puoi vedere le impostazioni, ma solo un amministratore può modificarle.</p>` : ''}
      <form id="setForm" class="grid-2" autocomplete="off">
        <div class="stack">
          <section class="card stack">
            <h3>Costi</h3>
            <div class="row gap">
              ${field('Tariffa oraria €', n('hourlyRate', s.hourlyRate, '0.5'), 'quanto vale un\'ora del tuo lavoro')}
              ${field('Scarto materiali %', n('wastePct', s.wastePct, '1'))}
            </div>
            <div class="row gap">
              ${field('Costi generali %', n('overheadPct', s.overheadPct, '1'), 'energia, attrezzi, affitto…')}
              ${field('Commissioni vendita %', n('feePct', s.feePct, '0.1'), 'es. Etsy, PayPal, SumUp')}
            </div>
          </section>
          <section class="card stack">
            <h3>Prezzi di vendita</h3>
            <p class="hint">Prezzo = costo netto × moltiplicatore. Con ×2,5 un oggetto che ti costa 10 € si vende a 25 €.</p>
            <div class="row gap">
              ${field('Lancio ×', n('m_lancio', m.lancio, '0.1', '1'))}
              ${field('Normale ×', n('m_normale', m.normale, '0.1', '1'))}
              ${field('Personalizzato ×', n('m_personalizzato', m.personalizzato, '0.1', '1'))}
            </div>
            <div class="row gap">
              ${field('Supplemento personalizzazione €', n('customSurcharge', s.customSurcharge, '0.5'))}
              ${field('Arrotonda i prezzi', `<select name="rounding" ${dis}>${options([
                { value: 'none', label: 'al centesimo' }, { value: '0.10', label: 'a 0,10 €' }, { value: '0.50', label: 'a 0,50 €' },
                { value: '1', label: 'all\'euro' }, { value: '.90', label: 'a ,90 (es. 12,90)' }], s.rounding)}</select>`)}
            </div>
          </section>
        </div>
        <div class="stack">
          <section class="card stack">
            <h3>Pianificazione e magazzino</h3>
            <div class="row gap">
              ${field('Ore di lavoro al giorno', n('hoursPerDay', s.hoursPerDay, '0.5', '0.5'))}
              ${field('Giorni di margine', n('bufferDays', s.bufferDays, '1'), 'prima della consegna')}
            </div>
            ${field('Margine extra nelle miscele %', n('defaultExtraPct', s.defaultExtraPct, '1'))}
            <label class="chk"><input type="checkbox" name="autoStock" ${s.autoStock !== false ? 'checked' : ''} ${dis}> Scala i materiali dal magazzino quando un ordine passa a "In lavorazione"</label>
          </section>
          ${isAdmin() ? `<button class="btn primary block">Salva impostazioni</button>` : ''}
        </div>
      </form>

      <div class="section-head"><h2>Miscele e proporzioni</h2>${isAdmin() ? `<a class="btn primary" href="#/impostazioni/miscela/nuova">${icon('plus')} Nuova</a>` : ''}</div>
      <div class="list">${mixes.map((mx) => `
        <a class="card mat" href="${isAdmin() ? '#/impostazioni/miscela/' + mx.id : '#/miscele/' + mx.id}">
          <div class="grow"><h3>${esc(mx.name)}</h3>
          <p class="muted small">${(mx.components || []).map((c) => esc(c.name) + ' ' + (c.kind === 'additivo' ? fmtNum(num(c.pct), 2) + '%' : fmtNum(num(c.parts), 2))).join(' · ')} — ${mx.ratioBy === 'volume' ? 'in volume' : 'in peso'}</p></div>
          ${icon('chevron')}</a>`).join('')}</div>
      ${isAdmin() ? `<p><button class="btn ghost" id="restoreMixes">${icon('sync')} Ripristina miscele predefinite mancanti</button></p>` : ''}

      <h2>Dati</h2>
      <section class="card stack">
        <p class="small muted">${store.isDemo ? 'Sei in <b>modalità demo</b>: i dati restano solo in questo browser.' : 'I dati sono salvati su Firebase e anche su questo dispositivo, così l\'app funziona senza internet e si sincronizza da sola quando torna la connessione.'}</p>
        <div class="row gap wrap">
          <button class="btn ghost" id="export">${icon('download')} Scarica un backup (JSON)</button>
          ${store.isDemo ? `<button class="btn ghost danger-text" id="resetDemo">${icon('sync')} Ricomincia la demo</button>` : ''}
        </div>
      </section>`;
  },
  mount(el) {
    const form = $('#setForm', el);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = readForm(form);
      const s = {
        ...state.settings,
        hourlyRate: num(d.hourlyRate), wastePct: num(d.wastePct), overheadPct: num(d.overheadPct), feePct: num(d.feePct),
        multipliers: { lancio: num(d.m_lancio, 1), normale: num(d.m_normale, 1), personalizzato: num(d.m_personalizzato, 1) },
        customSurcharge: num(d.customSurcharge), rounding: d.rounding,
        hoursPerDay: num(d.hoursPerDay, 4), bufferDays: num(d.bufferDays), defaultExtraPct: num(d.defaultExtraPct),
        autoStock: d.autoStock,
      };
      if (s.multipliers.lancio > s.multipliers.normale) toast('Attenzione: il moltiplicatore di lancio è più alto del normale', 'info');
      await store.saveSettings(s);
      toast('Impostazioni salvate');
    });
    $('#restoreMixes', el)?.addEventListener('click', restoreDefaultMixes);
    $('#export', el).addEventListener('click', () => download(`bloom-lab-backup-${new Date().toISOString().slice(0, 10)}.json`, store.exportAll(state)));
    $('#resetDemo', el)?.addEventListener('click', async () => { if (await confirmDialog('Cancellare i dati demo e ripartire con gli esempi?', 'Ricomincia')) store.resetDemo(); });
  },
};

/* ================= ACCOUNT ================= */
export const accountView = {
  title: 'Account',
  render() {
    const u = state.user || {};
    const owner = OWNER_EMAIL.trim().toLowerCase();
    const users = [...state.users].sort((a, b) => (b.email === owner) - (a.email === owner) || (a.email || a.id).localeCompare(b.email || b.id));
    return `
      <h1>Account</h1>
      <section class="card profile">
        ${u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<div class="avatar">${esc((u.displayName || u.email || '?')[0].toUpperCase())}</div>`}
        <div class="grow">
          <h3>${esc(u.displayName || '')}</h3>
          <p class="muted">${esc(u.email || '')}</p>
          <span class="pill ${state.role === 'admin' ? 'role-admin' : 'soft'}">${state.role === 'admin' ? 'Amministratore' : 'Collaboratore'}</span>
        </div>
      </section>
      <section class="card stack">
        <h3>Email e password</h3>
        <p class="small">Accedi con il tuo account Google, quindi email e password sono quelle di Google. Per cambiare la password o attivare la verifica in due passaggi vai sul tuo account Google.</p>
        <div class="row gap wrap">
          <a class="btn ghost" href="https://myaccount.google.com/security" target="_blank" rel="noopener">Sicurezza account Google ↗</a>
          ${store.isDemo ? '' : `<button class="btn ghost" id="logout">${icon('logout')} Esci</button>`}
        </div>
        <p class="small muted">Per usare un'altra email: esci, poi accedi con l'altro account Google. Prima un amministratore deve autorizzarla qui sotto.</p>
      </section>
      ${isAdmin() ? `
      <div class="section-head"><h2>Chi può entrare</h2></div>
      <section class="card stack">
        <form id="addUser" class="row gap wrap al-end" autocomplete="off">
          ${field('Email Google della persona', `<input type="email" name="email" required placeholder="nome@gmail.com">`, '', 'grow')}
          ${field('Ruolo', `<select name="role">${options([{ value: 'collaboratore', label: 'Collaboratore' }, { value: 'admin', label: 'Amministratore' }], 'collaboratore')}</select>`)}
          <button class="btn primary">${icon('plus')} Autorizza</button>
        </form>
        <p class="hint">La persona apre l'app e preme "Accedi con Google" con questa email. <b>Collaboratore</b>: gestisce ordini, prodotti e materiali. <b>Amministratore</b>: in più modifica impostazioni e miscele, elimina e gestisce gli accessi.</p>
        <div class="users">${users.map((x) => {
          const email = x.email || x.id;
          const isOwner = email === owner;
          const me = email === u.email;
          return `<div class="user-row">
            <div class="grow"><b>${esc(x.name || email)}</b>${x.name ? `<div class="muted small">${esc(email)}</div>` : ''}</div>
            ${isOwner ? '<span class="pill role-admin">Titolare</span>' : `<select data-role="${esc(email)}" ${me ? 'disabled' : ''}>${options([{ value: 'collaboratore', label: 'Collaboratore' }, { value: 'admin', label: 'Amministratore' }], x.role)}</select>
            <button class="icon-btn" data-remove="${esc(email)}" ${me ? 'disabled' : ''} title="Togli accesso">${icon('trash')}</button>`}
          </div>`;
        }).join('')}</div>
      </section>` : ''}`;
  },
  mount(el) {
    $('#logout', el)?.addEventListener('click', () => store.signOut());
    $('#addUser', el)?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = readForm(e.target);
      const email = d.email.toLowerCase();
      if (state.users.some((x) => (x.email || x.id) === email)) { toast('Questa email è già autorizzata', 'info'); return; }
      await store.save('users', { id: email, email, role: d.role, name: '', addedBy: state.user?.email, addedAt: new Date().toISOString() }, state.user?.email);
      toast(`${email} può ora accedere`);
      e.target.reset();
    });
    el.addEventListener('change', async (e) => {
      const email = e.target.dataset.role;
      if (!email) return;
      const x = state.users.find((y) => (y.email || y.id) === email);
      await store.save('users', { ...x, id: email, role: e.target.value }, state.user?.email);
      toast('Ruolo aggiornato');
    });
    el.addEventListener('click', async (e) => {
      const email = e.target.closest('[data-remove]')?.dataset.remove;
      if (!email) return;
      if (await confirmDialog(`Togliere l'accesso a ${email}?`, 'Togli accesso')) { await store.remove('users', email); toast('Accesso rimosso'); }
    });
  },
};
