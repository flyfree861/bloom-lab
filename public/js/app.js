import * as store from './store.js';
import { state, isAdmin } from './state.js';
import { esc, icon, googleLogo, toast, $ } from './ui.js';
import { priorityView, ordersView, orderFormView } from './v-orders.js';
import { productsView, productDetailView, productEditView, listinoView } from './v-products.js';
import { materialsView, materialEditView } from './v-materials.js';
import { mixesView, mixEditView } from './v-mixes.js';
import { settingsView, accountView } from './v-settings.js';

const ROUTES = [
  [/^#\/priorita$/, priorityView, 'priorita'],
  [/^#\/ordini$/, ordersView, 'ordini'],
  [/^#\/ordini\/([^/?]+)/, orderFormView, 'ordini', ['id']],
  [/^#\/prodotti$/, productsView, 'prodotti'],
  [/^#\/prodotti\/([^/]+)\/modifica$/, productEditView, 'prodotti', ['id']],
  [/^#\/prodotti\/([^/]+)$/, productDetailView, 'prodotti', ['id']],
  [/^#\/listino$/, listinoView, 'prodotti'],
  [/^#\/materiali$/, materialsView, 'materiali'],
  [/^#\/materiali\/([^/]+)$/, materialEditView, 'materiali', ['id']],
  [/^#\/miscele(?:\/([^/]+))?$/, mixesView, 'miscele', ['id']],
  [/^#\/impostazioni$/, settingsView, 'impostazioni'],
  [/^#\/impostazioni\/miscela\/([^/]+)$/, mixEditView, 'impostazioni', ['id']],
  [/^#\/account$/, accountView, 'account'],
];

const NAV = [
  ['priorita', 'Priorità', 'flag'],
  ['ordini', 'Ordini', 'orders'],
  ['prodotti', 'Prodotti', 'box'],
  ['materiali', 'Materiali', 'layers'],
  ['miscele', 'Miscele', 'beaker'],
  ['impostazioni', 'Impostazioni', 'gear', 'side'],
  ['account', 'Account', 'user', 'side'],
];

const app = document.getElementById('app');
let current = null;

function match() {
  const h = location.hash || '#/priorita';
  for (const [re, view, section, keys = []] of ROUTES) {
    const m = h.match(re);
    if (m) return { view, section, params: Object.fromEntries(keys.map((k, i) => [k, m[i + 1] && decodeURIComponent(m[i + 1])])), hash: h };
  }
  return null;
}

/* ---------------- shell ---------------- */
function shell() {
  app.innerHTML = `
    ${store.isDemo ? `<div class="demo-bar">Modalità demo: i dati restano in questo browser. Per usare l'app con il tuo account configura Firebase (vedi la guida).</div>` : ''}
    <div class="layout">
      <aside class="side">
        <a class="brand" href="#/priorita"><img class="brand-mark" src="icons/logo-mark.webp" alt="" width="34" height="34"><span>Bloom Lab</span></a>
        <nav>${NAV.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}">${icon(i)}<span>${l}</span></a>`).join('')}</nav>
        <div id="syncSide" class="sync"></div>
      </aside>
      <div class="main-wrap">
        <header class="topbar">
          <a class="brand" href="#/priorita"><img class="brand-mark" src="icons/logo-mark.webp" alt="" width="34" height="34"><span>Bloom Lab</span></a>
          <div id="syncTop" class="sync"></div>
          <a class="icon-btn" href="#/impostazioni" data-nav="impostazioni" aria-label="Impostazioni">${icon('gear')}</a>
          <a class="icon-btn" href="#/account" data-nav="account" aria-label="Account">${icon('user')}</a>
        </header>
        <main id="main" tabindex="-1"></main>
      </div>
      <nav class="bottom">${NAV.filter((n) => !n[3]).map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}">${icon(i)}<span>${l}</span></a>`).join('')}</nav>
    </div>`;
  store.onSync(drawSync);
}

function drawSync(s) {
  let cls, txt, ic;
  if (store.isDemo) { cls = 'demo'; txt = 'Demo locale'; ic = 'cloudOff'; }
  else if (!s.online) { cls = 'off'; txt = s.pending ? 'Offline · modifiche in coda' : 'Offline · dati sul dispositivo'; ic = 'cloudOff'; }
  else if (s.pending) { cls = 'pending'; txt = 'Sincronizzo…'; ic = 'sync'; }
  else if (s.error) { cls = 'off'; txt = 'Problema di sincronizzazione'; ic = 'alert'; }
  else { cls = 'ok'; txt = 'Sincronizzato'; ic = 'cloud'; }
  for (const id of ['syncTop', 'syncSide']) {
    const el = document.getElementById(id);
    if (el) { el.className = `sync ${cls}`; el.innerHTML = `${icon(ic)}<span>${txt}</span>`; el.title = txt; }
  }
}

function render(force = true) {
  const r = match();
  if (!r) { location.hash = '#/priorita'; return; }
  const main = $('#main');
  if (!main) return;
  const sameRoute = current && current.hash === r.hash;
  // durante la compilazione di un modulo non ridisegniamo per gli aggiornamenti dal database
  if (!force && sameRoute && r.view.form) return;
  const scroll = sameRoute ? window.scrollY : 0;
  current = r;
  const box = document.createElement('div');
  box.className = 'view';
  box.innerHTML = r.view.render(r.params);
  main.replaceChildren(box);
  r.view.mount?.(box, r.params, () => render(true));
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === r.section));
  document.title = `${r.view.title} · Bloom Lab`;
  if (!sameRoute) { window.scrollTo(0, 0); } else window.scrollTo(0, scroll);
}

/* ---------------- schermate di accesso ---------------- */
function screen(html) {
  app.innerHTML = `<div class="login"><div class="login-card">
    <img class="logo-full" src="icons/logo.webp" alt="Bloom Lab — Creative Studio" width="240" height="298">${html}</div></div>`;
}
const loading = (msg = 'Caricamento…') => screen(`<p class="muted">${msg}</p><div class="spinner"></div>`);

function loginScreen(err) {
  screen(`<p class="muted">Costi, prezzi, ordini e miscele del tuo laboratorio.</p>
    <button class="btn google" id="login">${googleLogo}<span>Accedi con Google</span></button>
    ${err ? `<p class="err small">${esc(err)}</p>` : ''}
    ${!navigator.onLine ? '<p class="small muted">Sei offline: per il primo accesso serve internet.</p>' : ''}`);
  $('#login').addEventListener('click', async () => {
    try { await store.signIn(); } catch (e) { loginScreen(msgFor(e)); }
  });
}

function deniedScreen(email) {
  screen(`<p>L'account <b>${esc(email)}</b> non è ancora autorizzato.</p>
    <p class="small muted">Chiedi all'amministratrice di aggiungere la tua email in Account → Chi può entrare.</p>
    <button class="btn ghost" id="out">${icon('logout')} Usa un altro account</button>`);
  $('#out').addEventListener('click', () => store.signOut());
}

function msgFor(e) {
  const m = {
    'auth/unauthorized-domain': 'Questo indirizzo non è autorizzato in Firebase (Authentication → Impostazioni → Domini autorizzati).',
    'auth/network-request-failed': 'Nessuna connessione. Riprova quando sei online.',
    'auth/operation-not-allowed': 'L\'accesso con Google non è attivo nel progetto Firebase.',
  };
  return m[e.code] || 'Accesso non riuscito: ' + (e.message || e.code);
}

/* ---------------- avvio ---------------- */
let unsubData = null;
let lastJson = {};

function startData() {
  unsubData?.();
  state.loaded = new Set();
  lastJson = {};
  const need = ['materials', 'products', 'orders', 'mixes', 'settings'];
  unsubData = store.subscribeAll((name, data) => {
    const j = JSON.stringify(data);
    if (lastJson[name] === j && state.loaded.has(name)) return; // nessun cambiamento reale
    lastJson[name] = j;
    state[name] = data;
    const first = !need.every((n) => state.loaded.has(n));
    state.loaded.add(name);
    if (first) {
      if (need.every((n) => state.loaded.has(n))) { shell(); render(true); }
    } else render(false);
  });
}

async function boot() {
  loading();
  store.onError((msg) => toast(msg, 'err'));
  try { await store.init(); } catch (e) {
    console.error(e);
    screen(`<p class="err">Impossibile avviare l'app.</p><p class="small muted">${navigator.onLine ? 'Controlla la configurazione Firebase in js/config.js.' : 'Sei offline e l\'app non è ancora stata salvata su questo dispositivo: aprila una volta con internet.'}</p>`);
    return;
  }
  store.onUser(async (user) => {
    unsubData?.(); unsubData = null;
    state.user = user;
    if (!user) { state.role = null; loginScreen(); return; }
    loading('Controllo l\'accesso…');
    let role;
    try { role = await store.checkAccess(user); } catch (e) { screen(`<p class="err">${esc(msgFor(e))}</p>`); return; }
    if (!role) { deniedScreen(user.email); return; }
    state.role = role;
    if (role === 'admin') store.seedIfEmpty();
    loading('Carico i dati…');
    startData();
  });
  addEventListener('hashchange', () => render(true));
}

boot();

if ('serviceWorker' in navigator && !store.isDemo && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    // controlla se c'è una nuova versione ogni volta che l'app torna in primo piano
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch((e) => console.warn('SW', e));
  // quando arriva una nuova versione, ricarica una sola volta per mostrarla
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
}

// esposto per debug dalla console
window.bloomLab = { state, isAdmin };
