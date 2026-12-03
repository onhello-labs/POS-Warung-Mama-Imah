/**
 * Kerangka aplikasi: navigasi (rail), banner status, layar aktif, dan modal.
 */
import { getState, setState, patch } from '../core/store.js';
import { register, dispatch } from '../core/events.js';
import { esc, bizInitials, isoDay } from '../core/format.js';
import { icon } from './icons.js';
import { viewFeedback } from './feedback.js';
import { viewKasir } from './screens/kasir.js';
import { viewVariant } from './screens/kasir-variant.js';
import { viewPay, viewDone, viewHeld } from './screens/kasir-pay.js';
import { viewTrx, loadTrx } from './screens/transaksi.js';
import { viewLap, loadLap } from './screens/laporan.js';
import { viewMenu } from './screens/menu.js';
import { viewStok, viewStockMove, viewIngForm, loadMoves } from './screens/stok.js';
import { viewBiaya, loadBiaya } from './screens/biaya.js';
import { viewSetelan, initSetelanDrafts } from './screens/setelan.js';
import { viewLogin } from './screens/login.js';

/** Daftar layar: label nav, ikon, tampilan, dan aksi saat dibuka. */
const SCREENS = {
  kasir: { label: 'Kasir', icon: icon.kasir, view: viewKasir },
  trx: { label: 'Transaksi', icon: icon.trx, view: viewTrx, enter: () => { patch('trx', { date: getState().trx.date || isoDay() }); loadTrx(); } },
  lap: { label: 'Laporan', icon: icon.lap, view: viewLap, enter: loadLap },
  menu: { label: 'Menu', icon: icon.menu, view: viewMenu },
  stok: { label: 'Stok', icon: icon.stok, view: viewStok, enter: () => { if (getState().stok.tab === 'riwayat') loadMoves(); } },
  biaya: { label: 'Biaya', icon: icon.biaya, view: viewBiaya, enter: loadBiaya },
  setelan: { label: 'Setelan', icon: icon.setelan, view: viewSetelan, enter: initSetelanDrafts },
};

const MODALS = {
  variant: viewVariant, pay: viewPay, done: viewDone, held: viewHeld,
  stockMove: viewStockMove, ingForm: viewIngForm,
};

export function navigate(screen) {
  if (!SCREENS[screen]) return;
  setState({ screen });
  patch('ui', { modal: null });
  patch('kasir', { cartOpen: false });
  try { history.replaceState(null, '', '#' + screen); } catch { /* diblokir di iframe */ }
  if (SCREENS[screen].enter) SCREENS[screen].enter();
}

register({
  'nav.go': (d) => navigate(d.v),
  'ui.closeModal': () => {
    const m = getState().ui.modal;
    if (m === 'done') { setState({ done: null }); }
    patch('ui', { modal: null });
  },
});

document.addEventListener('keydown', (e) => {
  const s = getState();
  if (!s.ui) return;
  if (e.key === 'Enter' && s.ui.confirm && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); dispatch('confirm.yes'); return; }
  if (e.key !== 'Escape') return;
  if (s.ui.confirm) { e.preventDefault(); dispatch('confirm.no'); return; }
  if (s.ui.modal) { e.preventDefault(); dispatch('ui.closeModal'); }
});

function rail(s) {
  const biz = s.data.settings.biz;
  return `<nav class="rail" aria-label="Menu utama">
    <div class="rail-logo">${biz.logo ? `<img src="${esc(biz.logo)}" alt="Logo">` : esc(bizInitials(biz.name))}</div>
    ${Object.entries(SCREENS).map(([id, sc]) => `<button class="nav ${s.screen === id ? 'on' : ''}" data-a="nav.go" data-v="${id}" ${s.screen === id ? 'aria-current="page"' : ''}>${sc.icon()}<span>${sc.label}</span></button>`).join('')}
    <div class="rail-who">Kasir<br>${esc(biz.kasir || '-')}</div>
  </nav>`;
}

function banners(s) {
  let html = '';
  if (s.mode === 'cloud' && !s.online) html += `<div class="banner banner-bad">${icon.wifiOff(16)} Tidak ada koneksi internet. Kasir berhenti sampai internet kembali.</div>`;
  if (s.mode === 'demo') html += `<div class="banner banner-info">Mode demo — data hanya di browser ini. <button class="linkbtn" data-a="nav.go" data-v="setelan">Lihat pengaturan</button></div>`;
  return html;
}

export function viewApp(s) {
  if (s.boot === 'loading') return `<div class="boot"><div class="spinner"></div><div class="muted">Memuat data…</div></div>`;
  if (s.boot === 'error') return `<div class="boot"><div class="b">Gagal memuat aplikasi</div><div class="muted small">${esc(s.bootError)}</div><button class="btn" onclick="location.reload()">Coba lagi</button></div>`;
  if (s.boot === 'login') return viewLogin(s) + viewFeedback(s.ui);
  const screen = SCREENS[s.screen] || SCREENS.kasir;
  const modalView = s.ui.modal && MODALS[s.ui.modal];
  return `${rail(s)}<div class="main-col">${banners(s)}<main class="main">${screen.view(s)}</main></div>${modalView ? modalView(s) : ''}${viewFeedback(s.ui)}`;
}

export const screenFromHash = () => {
  const h = (location.hash || '').slice(1);
  return SCREENS[h] ? h : 'kasir';
};
