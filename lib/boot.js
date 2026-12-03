/**
 * Titik masuk aplikasi (dipanggil sekali dari AppShell di browser).
 * Urutan: siapkan state perangkat → pilih backend → cek login → muat katalog → sinkron realtime.
 */
import './state';
import { CONFIG } from './config';
import { setState, getState } from './core/store';
import { setErrorHandler } from './core/actions';
import { errMsg } from './core/format';
import { initBackend, reloadCatalog, startSync } from './data/repo';
import { toast, isConfirmOpen } from './ui/feedback';
import { loadCart, handleScannedCode } from './actions/kasir';
import { listenKeyboardScanner } from './features/scanner';

let started = false;

export function boot() {
  if (started) return;
  started = true;

  setState({ cart: loadCart(), online: navigator.onLine });
  setErrorHandler((e) => { console.error(e); toast(errMsg(e), 4500); });

  // Scanner barcode fisik: aktif di layar kasir saat tidak ada modal
  listenKeyboardScanner(
    (code) => handleScannedCode(code).catch((e) => toast(errMsg(e))),
    () => { const s = getState(); return s.boot === 'ready' && s.screen === 'kasir' && !s.ui.modal && !isConfirmOpen(); },
  );

  // Tanggal berganti saat aplikasi terbuka semalaman → perbarui tampilan
  setInterval(() => {
    const s = getState();
    if (s.boot === 'ready' && !s.ui.modal) setState({});
  }, 60_000);

  run();
}

async function enterApp(user) {
  setState({ user, boot: 'loading' });
  await reloadCatalog();
  startSync();
  setState({ boot: 'ready' });
}

async function run() {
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
