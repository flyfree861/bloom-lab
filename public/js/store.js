// Livello dati: Firebase (Auth Google + Firestore con cache offline) oppure demo locale.
import { firebaseConfig, OWNER_EMAIL } from './config.js';
import { DEFAULT_SETTINGS, DEFAULT_MIXES, demoData } from './defaults.js';

export const isDemo = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('INSERISCI');
export const COLLECTIONS = ['materials', 'products', 'orders', 'mixes', 'users'];
const owner = OWNER_EMAIL.trim().toLowerCase();

const FB = 'https://www.gstatic.com/firebasejs/13.5.0';
let fa, fs, auth, db;

/* ----------- stato di sincronizzazione ----------- */
const syncListeners = new Set();
const pending = {};
let syncState = { online: navigator.onLine, pending: false, error: null };
function emitSync(patch) {
  syncState = { ...syncState, ...patch };
  syncListeners.forEach((cb) => cb(syncState));
}
export function onSync(cb) { syncListeners.add(cb); cb(syncState); return () => syncListeners.delete(cb); }
addEventListener('online', () => emitSync({ online: true }));
addEventListener('offline', () => emitSync({ online: false }));

/* ================= DEMO (localStorage) ================= */
const DEMO_KEY = 'bloomlab-demo-v1';
let demo = null;
const demoSubs = new Set();
function demoLoad() {
  try { demo = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { demo = null; }
  if (!demo) {
    const d = demoData();
    demo = { ...d, users: [{ id: 'demo@bloomlab.it', email: 'demo@bloomlab.it', role: 'admin', name: 'Sonia (demo)' }], settings: { ...DEFAULT_SETTINGS } };
    demoPersist();
  }
}
function demoPersist() { try { localStorage.setItem(DEMO_KEY, JSON.stringify(demo)); } catch { /* memoria piena o non disponibile */ } }
function demoEmit(name) {
  demoSubs.forEach((cb) => cb(name, name === 'settings' ? demo.settings : [...demo[name]]));
}
export function resetDemo() { try { localStorage.removeItem(DEMO_KEY); } catch {} location.reload(); }

/* ================= INIT / AUTH ================= */
export async function init() {
  if (isDemo) { demoLoad(); return; }
  const [fbApp, fbAuth, fbStore] = await Promise.all([
    import(`${FB}/firebase-app.js`), import(`${FB}/firebase-auth.js`), import(`${FB}/firebase-firestore.js`),
  ]);
  fa = fbAuth; fs = fbStore;
  const app = fbApp.initializeApp(firebaseConfig);
  auth = fa.getAuth(app);
  auth.languageCode = 'it';
  db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
  });
  try { await fa.getRedirectResult(auth); } catch (e) { console.warn(e); }
}

export function onUser(cb) {
  if (isDemo) { cb({ email: 'demo@bloomlab.it', displayName: 'Sonia (demo)', photoURL: '' }); return () => {}; }
  return fa.onAuthStateChanged(auth, (u) => cb(u ? { email: u.email.toLowerCase(), displayName: u.displayName, photoURL: u.photoURL, uid: u.uid } : null));
}

export async function signIn() {
  const provider = new fa.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await fa.signInWithPopup(auth, provider);
  } catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
      await fa.signInWithRedirect(auth, provider);
    } else if (e.code !== 'auth/popup-closed-by-user') throw e;
  }
}

export async function signOut() {
  if (isDemo) return;
  try { localStorage.removeItem('bloomlab-role'); } catch {}
  await fa.signOut(auth);
}

/** Controlla se l'utente può entrare e con quale ruolo: 'admin' | 'collaboratore' | null */
export async function checkAccess(user) {
  if (isDemo) return 'admin';
  const email = user.email;
  if (email === owner) {
    // l'amministratrice principale ha sempre accesso; ci assicuriamo che esista il suo profilo
    fs.setDoc(fs.doc(db, 'users', email), { email, role: 'admin', owner: true, name: user.displayName || '' }, { merge: true }).catch(console.warn);
    return 'admin';
  }
  try {
    const snap = await fs.getDoc(fs.doc(db, 'users', email));
    const role = snap.exists() ? (snap.data().role || 'collaboratore') : null;
    try { localStorage.setItem('bloomlab-role', JSON.stringify({ email, role })); } catch {}
    if (snap.exists() && !snap.data().name && user.displayName) {
      fs.updateDoc(fs.doc(db, 'users', email), { name: user.displayName }).catch(() => {});
    }
    return role;
  } catch (e) {
    // offline senza cache: usa l'ultimo ruolo noto su questo dispositivo
    try {
      const c = JSON.parse(localStorage.getItem('bloomlab-role'));
      if (c?.email === email) return c.role;
    } catch {}
    if (e.code === 'permission-denied') return null;
    throw e;
  }
}

/** Alla prima apertura crea impostazioni e miscele predefinite. */
export async function seedIfEmpty() {
  if (isDemo) return;
  try {
    const snap = await fs.getDocFromServer(fs.doc(db, 'settings', 'general'));
    if (snap.exists()) return;
    const batch = fs.writeBatch(db);
    batch.set(fs.doc(db, 'settings', 'general'), DEFAULT_SETTINGS);
    for (const m of DEFAULT_MIXES) {
      batch.set(fs.doc(db, 'mixes', m.id), { ...m, components: m.components.map(({ materialKey, ...c }) => c) });
    }
    await batch.commit();
  } catch (e) { console.warn('seed saltato', e); }
}

/* ================= DATI ================= */
export function subscribeAll(cb) {
  if (isDemo) {
    demoSubs.add(cb);
    COLLECTIONS.forEach(demoEmit); demoEmit('settings');
    return () => demoSubs.delete(cb);
  }
  const unsubs = COLLECTIONS.map((name) =>
    fs.onSnapshot(fs.collection(db, name), { includeMetadataChanges: true }, (snap) => {
      pending[name] = snap.metadata.hasPendingWrites;
      emitSync({ pending: Object.values(pending).some(Boolean), error: null });
      cb(name, snap.docs.map((d) => ({ ...d.data(), id: d.id })));
    }, (err) => { console.warn(name, err); emitSync({ error: err.code }); if (name !== 'users') cb(name, []); }),
  );
  unsubs.push(fs.onSnapshot(fs.doc(db, 'settings', 'general'), (snap) => {
    cb('settings', { ...DEFAULT_SETTINGS, ...(snap.exists() ? snap.data() : {}) });
  }, (err) => { console.warn(err); cb('settings', { ...DEFAULT_SETTINGS }); }));
  return () => unsubs.forEach((u) => u());
}

const clean = (o) => JSON.parse(JSON.stringify(o)); // rimuove undefined

export function newId(prefix = '') {
  if (!isDemo) return fs.doc(fs.collection(db, 'materials')).id;
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Salva (crea o aggiorna). Non attende il server: offline la scrittura resta in coda. */
export function save(coll, obj, who) {
  const id = obj.id || (coll === 'users' ? obj.email : newId());
  const data = clean({ ...obj, id: undefined, updatedAt: new Date().toISOString(), updatedBy: who || '' });
  if (isDemo) {
    const list = demo[coll];
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list[i] = { ...data, id }; else list.push({ ...data, id });
    demoPersist(); demoEmit(coll);
    return Promise.resolve(id);
  }
  fs.setDoc(fs.doc(db, coll, id), data).catch(reportError);
  return Promise.resolve(id);
}

export function remove(coll, id) {
  if (isDemo) {
    demo[coll] = demo[coll].filter((x) => x.id !== id);
    demoPersist(); demoEmit(coll); return Promise.resolve();
  }
  fs.deleteDoc(fs.doc(db, coll, id)).catch(reportError);
  return Promise.resolve();
}

export function saveSettings(obj) {
  if (isDemo) { demo.settings = clean(obj); demoPersist(); demoEmit('settings'); return Promise.resolve(); }
  fs.setDoc(fs.doc(db, 'settings', 'general'), clean(obj)).catch(reportError);
  return Promise.resolve();
}

/** Esporta tutto in JSON (backup). */
export function exportAll(state) {
  const { materials, products, orders, mixes, settings } = state;
  return JSON.stringify({ exportedAt: new Date().toISOString(), materials, products, orders, mixes, settings }, null, 2);
}

let errorHandler = (e) => console.error(e);
export function onError(cb) { errorHandler = cb; }
function reportError(e) {
  emitSync({ error: e.code });
  errorHandler(e.code === 'permission-denied'
    ? 'Non hai i permessi per questa modifica (serve un account amministratore).'
    : 'Errore di salvataggio: ' + (e.message || e.code));
}
