/**
 * Titik masuk aplikasi.
 * Urutan: siapkan store → pilih backend → cek login → muat katalog → sinkron realtime.
 */
import { CONFIG } from './config.js';
import { initStore, setState, getState, subscribe } from './core/store.js';
import { bindEvents, setErrorHandler } from './core/events.js';
import { createRenderer } from './core/render.js';
import { isoDay, isoMonth, errMsg } from './core/format.js';
import { DEFAULT_SETTINGS } from './domain/defaults.js';
import { initBackend, reloadCatalog, startSync } from './data/repo.js';
import { toast, isConfirmOpen } from './ui/feedback.js';
import { viewApp, navigate, screenFromHash } from './ui/app.js';
import { loadCart, handleScannedCode } from './ui/screens/kasir.js';
import { blankExpense } from './ui/screens/biaya.js';
import { listenKeyboardScanner } from './features/scanner.js';

const root = document.getElementById('app');

initStore({
  boot: 'loading', bootError: '', mode: null, user: null, online: navigator.onLine,
  screen: 'kasir',
  data: { settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), products: [], toppings: [], ingredients: [], held: [] },
  ui: { modal: null, toast: '', confirm: null },
  cart: loadCart(),
  kasir: { cat: 'all', q: '', cartOpen: false },
  variant: null,
  pay: { method: 'cash', cash: '', busy: false },
  done: null,
  trx: { date: isoDay(), q: '', list: [], sel: null, loading: false },
  lap: { mode: 'day', date: isoDay(), sales: [], expenses: [], loading: false, sending: false },
  menu: { tab: 'produk', productForm: null, toppingForm: null, newTipe: '' },
  stok: { tab: 'bahan', moves: [] },
  stockMove: null, ingForm: null,
  biaya: { month: isoMonth(), list: [], form: blankExpense(), saving: false },
  setelan: { biz: null, report: null, newTarget: '', sending: false },
  login: { email: '', password: '', busy: false, error: '' },
});

subscribe(createRenderer(root, viewApp));
bindEvents(root);
setErrorHandler((e) => { console.error(e); toast(errMsg(e), 4500); });

// Scanner barcode fisik: aktif di layar kasir saat tidak ada modal
listenKeyboardScanner(
  (code) => handleScannedCode(code),
  () => { const s = getState(); return s.boot === 'ready' && s.screen === 'kasir' && !s.ui.modal && !isConfirmOpen(); },
);

// Tanggal berganti saat aplikasi terbuka semalaman → perbarui tampilan
setInterval(() => {
  const s = getState();
  if (s.boot === 'ready' && !s.ui.modal) setState({});
}, 60_000);

async function enterApp(user) {
  setState({ user, boot: 'loading' });
  await reloadCatalog();
  startSync();
  setState({ boot: 'ready' });
  navigate(screenFromHash());
}

async function boot() {
  try {
    const backend = await initBackend(CONFIG);
    setState({ mode: backend.mode });
    const user = await backend.getUser();
    backend.onAuthChange((u) => {
      const s = getState();
      if (u && s.boot === 'login') enterApp(u).catch(fail);
      if (!u && s.boot === 'ready') setState({ boot: 'login', user: null });
    });
    if (user) await enterApp(user);
    else setState({ boot: 'login' });
  } catch (e) {
    fail(e);
  }
}
function fail(e) {
  console.error(e);
  setState({ boot: 'error', bootError: errMsg(e) });
}

window.addEventListener('hashchange', () => {
  const s = getState();
  const target = screenFromHash();
  if (s.boot === 'ready' && target !== s.screen) navigate(target);
});

boot();
