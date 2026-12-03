/**
 * Modal pembayaran, modal "pembayaran berhasil", dan pesanan tersimpan.
 */
import { getState, setState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, rp, num, timeLabel, errMsg } from '../../core/format.js';
import { PAY_METHODS, OJOL_METHOD, orderTypeLabel, payLabel } from '../../domain/defaults.js';
import { emptyCart, saleItems, cartTotals } from '../../domain/cart.js';
import { movesForSale } from '../../domain/inventory.js';
import { api, reloadCatalog } from '../../data/repo.js';
import { catalogOf, totalsOf } from '../selectors.js';
import { modal } from '../components.js';
import { icon } from '../icons.js';
import { toast, confirmDialog } from '../feedback.js';
import { receiptHTML, invoiceNo, channelLabel } from '../receipt.js';
import { printReceipt } from '../../features/print.js';
import { setCart } from './kasir.js';

/** Pilihan uang cepat: uang pas + pembulatan ke atas yang umum. */
export function quickCash(total) {
  const c = new Set([total]);
  [5000, 10000, 20000, 50000, 100000].forEach((step) => { const v = Math.ceil(total / step) * step; if (v > total) c.add(v); });
  [50000, 100000].forEach((v) => { if (v > total) c.add(v); });
  return [...c].sort((a, b) => a - b).slice(0, 4);
}

const isOjol = (s) => s.cart.channel !== 'warung';
const canConfirm = (s) => {
  if (s.pay.busy) return false;
  if (isOjol(s) || s.pay.method !== 'cash') return true;
  return Number(s.pay.cash || 0) >= totalsOf(s).total;
};

async function confirmPay() {
  const s = getState();
  if (!canConfirm(s)) return;
  const t = totalsOf(s);
  if (!t.lines.length || t.hasInvalid) return;
  const method = isOjol(s) ? OJOL_METHOD.id : s.pay.method;
  const paid = method === 'cash' ? Number(s.pay.cash) : t.total;
  const c = s.cart;
  const sale = {
    channel: c.channel, order_type: isOjol(s) ? 'take' : c.orderType, customer: c.customer.trim(), method,
    items: saleItems(t), subtotal: t.subtotal, discount: t.discount,
    disc_label: t.discount && c.discType === 'pct' ? `(${c.discVal}%)` : '',
    ongkir: t.ongkir, total: t.total, paid, change: paid - t.total, kasir: s.data.settings.biz.kasir || '',
  };
  patch('pay', { busy: true });
  try {
    const saved = await api().createSale(sale, movesForSale(t.lines));
    setCart(emptyCart(c.channel));
    setState({ done: saved });
    patch('pay', { busy: false });
    patch('kasir', { cartOpen: false });
    patch('ui', { modal: 'done' });
    reloadCatalog().catch(() => {});
  } catch (e) {
    patch('pay', { busy: false });
    toast('Gagal menyimpan transaksi: ' + errMsg(e), 4500);
  }
}

register({
  'pay.open': () => {
    const s = getState();
    if (!s.cart.lines.length) return;
    setState({ pay: { method: 'cash', cash: '', busy: false } });
    patch('ui', { modal: 'pay' });
  },
  'pay.method': (d) => patch('pay', { method: d.v }),
  'pay.quick': (d) => patch('pay', { cash: String(d.v) }),
  'pay.key': (d) => patch('pay', (p) => {
    let cash = p.cash;
    if (d.v === 'del') cash = cash.slice(0, -1);
    else if (d.v === 'clear') cash = '';
    else if (cash.length < 9) cash = (cash + d.v).replace(/^0+/, '');
    return { cash };
  }),
  'pay.confirm': confirmPay,
  'done.print': async () => {
    const s = getState();
    await printReceipt(s.data.settings.biz, s.done, s.data.settings.channels);
  },
  'done.new': () => { setState({ done: null }); patch('ui', { modal: null }); },

  // pesanan tersimpan (bayar nanti)
  'held.save': async () => {
    const s = getState();
    if (!s.cart.lines.length) return;
    await api().upsert('held_orders', { cart: s.cart });
    setCart(emptyCart(s.cart.channel));
    patch('kasir', { cartOpen: false });
    await reloadCatalog();
    toast('Pesanan disimpan. Buka lagi lewat tombol “Disimpan”.');
  },
  'held.open': () => patch('ui', { modal: 'held' }),
  'held.resume': async (d) => {
    const s = getState();
    const h = s.data.held.find((x) => x.id === d.id);
    if (!h) return;
    if (s.cart.lines.length) await api().upsert('held_orders', { cart: s.cart });
    await api().remove('held_orders', h.id);
    setCart({ ...emptyCart(), ...h.cart });
    patch('ui', { modal: null });
    await reloadCatalog();
  },
  'held.delete': async (d) => {
    const { ok } = await confirmDialog({ title: 'Hapus pesanan tersimpan?', text: 'Pesanan ini belum dibayar dan akan dibuang.', ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('held_orders', d.id);
    await reloadCatalog();
  },
});

/* Keyboard di modal bayar: angka, Backspace, Enter */
document.addEventListener('keydown', (e) => {
  const s = getState();
  if (!s.ui || s.ui.modal !== 'pay' || s.ui.confirm) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (!isOjol(s) && s.pay.method === 'cash') {
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); patch('pay', (p) => ({ cash: p.cash.length < 9 ? (p.cash + e.key).replace(/^0+/, '') : p.cash })); return; }
    if (e.key === 'Backspace') { e.preventDefault(); patch('pay', (p) => ({ cash: p.cash.slice(0, -1) })); return; }
  }
  if (e.key === 'Enter') { e.preventDefault(); confirmPay(); }
});

/* ---------- tampilan ---------- */
export function viewPay(s) {
  const t = totalsOf(s);
  const c = s.cart;
  const ojol = isOjol(s);
  const method = ojol ? 'ojol' : s.pay.method;
  const cash = Number(s.pay.cash || 0);
  const enough = cash >= t.total;
  const biz = s.data.settings.biz;
  const chName = channelLabel(s.data.settings.channels, c.channel);

  const left = `
    <div class="pay-total"><div class="small op">Total tagihan · ${t.count} item</div><div class="pay-amount">${rp(t.total)}</div>
      <div class="xsmall op">${ojol ? esc(chName) : esc(orderTypeLabel(c.orderType))}${c.customer.trim() ? ' · ' + esc(c.customer.trim()) : ''}${t.discount ? ' · diskon ' + rp(t.discount) : ''}${t.ongkir ? ' · ongkir ' + rp(t.ongkir) : ''}</div></div>
    ${ojol ? '' : `<div><div class="lbl">Metode Pembayaran</div><div class="row-gap">${PAY_METHODS.map((m) => `<button class="chip grow center ${method === m.id ? 'on' : ''}" data-a="pay.method" data-v="${m.id}">${m.label}</button>`).join('')}</div></div>`}
    ${method === 'cash' ? `
      <div class="cash-box"><div class="muted xsmall b">Uang diterima</div><div class="cash-amount">${rp(cash)}</div></div>
      <div class="grid-4">${quickCash(t.total).map((v, i) => `<button class="chip center" data-a="pay.quick" data-v="${v}">${i === 0 ? 'Uang pas' : v % 1000 ? num(v) : num(v / 1000) + 'rb'}</button>`).join('')}</div>
      <div class="change ${enough ? 'ok' : 'bad'}"><span>${enough ? 'Kembalian' : 'Kurang'}</span><b>${rp(Math.abs(cash - t.total))}</b></div>` : ''}`;

  let right;
  if (method === 'cash') {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'];
    right = `<div class="keypad">${keys.map((k) => `<button class="key" data-a="pay.key" data-v="${k}" aria-label="${k === 'del' ? 'Hapus angka' : k}">${k === 'del' ? '⌫' : k}</button>`).join('')}</div>
      <div class="muted xsmall center">Bisa ketik angka di keyboard · Enter untuk konfirmasi</div>`;
  } else if (method === 'qris') {
    right = `<div class="pay-info"><div class="qris-box">${biz.qris ? `<img src="${esc(biz.qris)}" alt="QRIS toko">` : '<span class="muted small">Gambar QRIS belum diunggah.<br>Atur di Pengaturan.</span>'}</div>
      <b>Minta pelanggan scan QRIS</b><div class="muted small">Konfirmasi setelah notifikasi pembayaran <b>${rp(t.total)}</b> masuk.</div></div>`;
  } else if (method === 'tf') {
    right = `<div class="pay-info"><b>Transfer Bank</b><div class="bank-box pre">${biz.bank ? esc(biz.bank) : 'Rekening belum diisi.\nAtur di Pengaturan.'}</div>
      <div class="muted small">Cek mutasi masuk <b>${rp(t.total)}</b> sebelum konfirmasi.</div></div>`;
  } else {
    right = `<div class="pay-info"><b>Pesanan ${esc(chName)}</b><div class="muted small">Pastikan pesanan sudah diterima di aplikasi ${esc(chName)}. Pembayaran tercatat sebagai “${esc(payLabel('ojol'))}”.</div></div>`;
  }

  return `<div class="backdrop" data-backdrop="ui.closeModal"><div class="dialog dialog-pay" role="dialog" aria-label="Pembayaran">
    <div class="pay-left">
      <div class="row-between"><div class="dialog-title">Pembayaran</div><button class="btn btn-icon btn-soft" aria-label="Tutup" data-a="ui.closeModal">${icon.close()}</button></div>
      ${left}
    </div>
    <div class="pay-right">${right}
      <button class="btn btn-primary btn-lg" data-a="pay.confirm" ${canConfirm(s) ? '' : 'disabled'}>${s.pay.busy ? 'Menyimpan…' : icon.check() + 'Konfirmasi Pembayaran'}</button>
    </div>
  </div></div>`;
}

export function viewDone(s) {
  const sale = s.done;
  if (!sale) return '';
  const st = s.data.settings;
  return `<div class="backdrop"><div class="dialog dialog-pay" role="dialog" aria-label="Pembayaran berhasil">
    <div class="pay-left">
      <div class="done-ico">${icon.check(32)}</div>
      <div class="dialog-title big">Pembayaran berhasil</div>
      <div class="muted small">${esc(invoiceNo(sale))} · Antrian ${esc(sale.queue)} · ${esc(payLabel(sale.method))}</div>
      <div class="card pad">
        <div class="row-between small"><span class="muted">Total</span><b>${rp(sale.total)}</b></div>
        ${sale.method === 'cash' ? `<div class="row-between small"><span class="muted">Diterima</span><b>${rp(sale.paid)}</b></div>
          <div class="row-between change-big"><span>Kembalian</span><span>${rp(sale.change)}</span></div>` : ''}
      </div>
      <div class="grow"></div>
      <button class="btn btn-lg" data-a="done.print">${icon.print()}Cetak Struk</button>
      <button class="btn btn-primary btn-lg" data-a="done.new" data-autofocus>Pesanan Baru</button>
    </div>
    <div class="pay-right receipt-bg scroll">${receiptHTML(st.biz, sale, { channels: st.channels })}</div>
  </div></div>`;
}

export function viewHeld(s) {
  const catalog = catalogOf(s);
  const rows = s.data.held.map((h) => {
    const t = cartTotals({ ...emptyCart(), ...h.cart }, catalog);
    return `<div class="list-row">
      <div class="grow"><div class="b">${esc(h.cart.customer || 'Tanpa nama')} <span class="muted xsmall">· ${h.cart.channel !== 'warung' ? esc(channelLabel(s.data.settings.channels, h.cart.channel)) : esc(orderTypeLabel(h.cart.orderType))}</span></div>
        <div class="muted xsmall">${timeLabel(h.created_at)} · ${t.count} item · ${esc(t.lines.map((l) => l.name).join(', ').slice(0, 60))}</div></div>
      <b>${rp(t.total)}</b>
      <button class="btn btn-icon" aria-label="Hapus" data-a="held.delete" data-id="${esc(h.id)}">${icon.trash()}</button>
      <button class="btn" data-a="held.resume" data-id="${esc(h.id)}">Lanjutkan</button></div>`;
  }).join('');
  return modal({
    title: 'Pesanan Disimpan', sub: 'Belum dibayar · lanjutkan untuk menambah item atau membayar',
    body: rows || '<div class="empty-text muted">Tidak ada pesanan tersimpan.</div>', cls: 'dialog-md',
  });
}
