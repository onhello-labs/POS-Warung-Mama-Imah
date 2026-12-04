/*
 * PERUBAHAN:
 * - quickCash() diganti pay.exact (uang pas) dan pay.addCash (tambah nominal).
 * - Transaksi berisi seblak disimpan dengan status dapur "proses".
 * - Menambah done.printKitchen untuk cetak struk dapur.
 */
/** Aksi pembayaran, "pembayaran berhasil", dan pesanan tersimpan (bayar nanti). */
import { getState, setState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { rp, errMsg } from '../core/format';
import { OJOL_METHOD, payLabel } from '../domain/defaults';
import { emptyCart, saleItems } from '../domain/cart';
import { movesForSale } from '../domain/inventory';
import { KITCHEN_STATUS, needsKitchen } from '../domain/kitchen';
import { api, reloadCatalog } from '../data/repo';
import { totalsOf } from '../ui/selectors';
import { toast, confirmDialog } from '../ui/feedback';
import { printReceipt, printKitchenTicket } from '../features/print';
import { setCart } from './kasir';

/** Batas digit uang diterima (Rp999.999.999). */
const MAX_CASH_DIGITS = 9;
const MAX_CASH = 10 ** MAX_CASH_DIGITS - 1;

export const isOjol = (s) => s.cart.channel !== 'warung';
export const canConfirm = (s) => {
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
  // verifikasi ulang angka sebelum disimpan, untuk mencegah salah ketik
  const lines = ['Total tagihan: ' + rp(t.total), 'Metode: ' + payLabel(method)];
  if (method === 'cash') lines.push('Uang yang diketik: ' + rp(paid), 'Kembalian: ' + rp(paid - t.total));
  const { ok } = await confirmDialog({
    title: method === 'cash' ? `Uang diterima ${rp(paid)}?` : `Sudah menerima ${rp(t.total)}?`,
    text: lines.join('\n'), ok: 'Ya, Sudah Benar', cancel: 'Periksa Lagi', focusCancel: true,
  });
  if (!ok) return;
  const c = s.cart;
  const sale = {
    channel: c.channel, order_type: isOjol(s) ? 'take' : c.orderType, customer: c.customer.trim(), method,
    items: saleItems(t), subtotal: t.subtotal, discount: t.discount,
    disc_label: t.discount && c.discType === 'pct' ? `(${c.discVal}%)` : '',
    ongkir: t.ongkir, total: t.total, paid, change: paid - t.total, kasir: s.data.settings.biz.kasir || '',
  };
  sale.kitchen = needsKitchen(sale) ? KITCHEN_STATUS.process : null;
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

const typeDigit = (k) => patch('pay', (p) => ({ cash: p.cash.length < MAX_CASH_DIGITS ? (p.cash + k).replace(/^0+/, '') : p.cash }));
const deleteDigit = () => patch('pay', (p) => ({ cash: p.cash.slice(0, -1) }));

export const pay = defineActions({
  open: () => {
    const s = getState();
    if (!s.cart.lines.length) return;
    setState({ pay: { method: 'cash', cash: '', busy: false } });
    patch('ui', { modal: 'pay' });
  },
  method: (v) => patch('pay', { method: v }),
  /** Uang pas: isi persis sebesar total tagihan. */
  exact: () => patch('pay', { cash: String(totalsOf(getState()).total) }),
  /** Tombol pecahan (10rb/50rb/100rb): tiap klik menambah nominalnya. */
  addCash: (v) => patch('pay', (p) => ({ cash: String(Math.min(MAX_CASH, Number(p.cash || 0) + v)) })),
  key: (v) => {
    if (v === 'del') deleteDigit();
    else if (v === 'clear') patch('pay', { cash: '' });
    else typeDigit(v);
  },
  confirm: confirmPay,
  /** Keyboard saat modal bayar terbuka: angka, Backspace, Enter */
  keydown: (e) => {
    const s = getState();
    if (s.ui.modal !== 'pay' || s.ui.confirm) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (!isOjol(s) && s.pay.method === 'cash') {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); typeDigit(e.key); return; }
      if (e.key === 'Backspace') { e.preventDefault(); deleteDigit(); return; }
    }
    if (e.key === 'Enter') { e.preventDefault(); return confirmPay(); }
  },
});

export const done = defineActions({
  print: async () => {
    const s = getState();
    await printReceipt(s.data.settings.biz, s.done, s.data.settings.channels);
  },
  printKitchen: async () => {
    const s = getState();
    await printKitchenTicket(s.data.settings.biz, s.done, s.data.settings.channels);
  },
  newOrder: () => { setState({ done: null }); patch('ui', { modal: null }); },
});

export const held = defineActions({
  save: async () => {
    const s = getState();
    if (!s.cart.lines.length) return;
    await api().upsert('held_orders', { cart: s.cart });
    setCart(emptyCart(s.cart.channel));
    patch('kasir', { cartOpen: false });
    await reloadCatalog();
    toast('Pesanan disimpan. Buka lagi lewat tombol “Disimpan”.');
  },
  open: () => patch('ui', { modal: 'held' }),
  resume: async (id) => {
    const s = getState();
    const h = s.data.held.find((x) => x.id === id);
    if (!h) return;
    if (s.cart.lines.length) await api().upsert('held_orders', { cart: s.cart });
    await api().remove('held_orders', h.id);
    setCart({ ...emptyCart(), ...h.cart, channel: 'warung', orderType: h.cart.orderType === 'take' ? 'take' : 'dine' });
    patch('ui', { modal: null });
    await reloadCatalog();
  },
  remove: async (id) => {
    const { ok } = await confirmDialog({ title: 'Hapus pesanan tersimpan?', text: 'Pesanan ini belum dibayar dan akan dibuang.', ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('held_orders', id);
    await reloadCatalog();
  },
});
