/*
 * PERUBAHAN:
 * - saleItems() menyimpan "category" tiap item supaya item seblak bisa dikenali dapur.
 */
/**
 * Logika keranjang (murni, tanpa DOM).
 * Keranjang hanya menyimpan referensi produk/topping; harga dihitung ulang
 * dari katalog sesuai saluran jualan yang dipilih (Warung/GoFood/…).
 *
 * cart = {
 *   channel, orderType, customer, discType: 'rp'|'pct', discVal, ongkir,
 *   lines: [{ key, pid, qty, level, tipe, tops: [toppingId…], note }]
 * }
 */
import { uid } from '../core/format';
import { levelLabel } from './defaults';

export const emptyCart = (channel = 'warung') => ({
  channel, orderType: 'dine', customer: '', discType: 'rp', discVal: 0, ongkir: 0, lines: [],
});

/** Harga entitas (produk/topping) untuk saluran tertentu; fallback ke harga warung. */
export function priceOf(entity, channel) {
  const p = (entity && entity.prices) || {};
  const v = p[channel];
  return Number(v != null && v !== '' ? v : p.warung || 0);
}

/** Indeks katalog untuk pencarian cepat. */
export function indexCatalog(products, toppings) {
  return {
    products: new Map(products.map((p) => [p.id, p])),
    toppings: new Map(toppings.map((t) => [t.id, t])),
  };
}

/** Hitung tampilan satu baris keranjang. */
export function lineView(line, catalog, channel) {
  const product = catalog.products.get(line.pid);
  if (!product) return { ...line, valid: false, name: '(produk dihapus)', unit: 0, total: 0, tops: [] };
  const tops = (line.tops || []).map((id) => catalog.toppings.get(id)).filter(Boolean)
    .map((t) => ({ id: t.id, name: t.name, price: priceOf(t, channel), recipe: t.recipe || [] }));
  const base = priceOf(product, channel);
  const unit = base + tops.reduce((a, t) => a + t.price, 0);
  return {
    ...line, valid: product.active !== false, product, name: product.name, base, tops, unit,
    total: unit * line.qty, custom: !!product.custom, levelLabel: line.level ? levelLabel(line.level) : '',
  };
}

/** Total keranjang. */
export function cartTotals(cart, catalog) {
  const lines = cart.lines.map((l) => lineView(l, catalog, cart.channel));
  const subtotal = lines.reduce((a, l) => a + l.total, 0);
  const val = Number(cart.discVal) || 0;
  const discount = cart.discType === 'pct'
    ? Math.round((subtotal * Math.min(100, val)) / 100)
    : Math.min(val, subtotal);
  const ongkir = cart.channel === 'warung' && cart.orderType === 'deliv' ? Number(cart.ongkir) || 0 : 0;
  return {
    lines, subtotal, discount, ongkir,
    total: subtotal - discount + ongkir,
    count: lines.reduce((a, l) => a + l.qty, 0),
    hasInvalid: lines.some((l) => !l.valid),
  };
}

/** Jumlah unit produk di keranjang (opsional mengecualikan satu baris). */
export const qtyInCart = (cart, pid, exceptKey) =>
  cart.lines.filter((l) => l.pid === pid && l.key !== exceptKey).reduce((a, l) => a + l.qty, 0);

const sameConfig = (a, b) =>
  a.pid === b.pid && a.level === b.level && a.tipe === b.tipe && (a.note || '') === (b.note || '') &&
  [...(a.tops || [])].sort().join() === [...(b.tops || [])].sort().join();

/** Tambah produk tanpa varian (+1). */
export function addSimple(cart, pid, qty = 1) {
  const existing = cart.lines.find((l) => l.pid === pid && !l.level);
  const lines = existing
    ? cart.lines.map((l) => (l === existing ? { ...l, qty: l.qty + qty } : l))
    : [...cart.lines, { key: uid(), pid, qty, level: null, tipe: null, tops: [], note: '' }];
  return { ...cart, lines };
}

/** Simpan hasil modal varian: ubah baris lama (editKey) atau gabung/ tambah baris baru. */
export function upsertVariant(cart, draft) {
  const line = {
    key: draft.editKey || uid(), pid: draft.pid, qty: draft.qty,
    level: draft.level, tipe: draft.tipe, tops: [...draft.tops], note: (draft.note || '').trim(),
  };
  if (draft.editKey) return { ...cart, lines: cart.lines.map((l) => (l.key === draft.editKey ? line : l)) };
  const same = cart.lines.find((l) => sameConfig(l, line));
  if (same) return { ...cart, lines: cart.lines.map((l) => (l === same ? { ...l, qty: l.qty + line.qty } : l)) };
  return { ...cart, lines: [...cart.lines, line] };
}

export function changeQty(cart, key, delta) {
  const lines = cart.lines
    .map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l))
    .filter((l) => l.qty > 0);
  return { ...cart, lines };
}

/** Snapshot item untuk disimpan di transaksi (tidak ikut berubah kalau menu diedit). */
export function saleItems(totals) {
  return totals.lines.filter((l) => l.valid).map((l) => ({
    pid: l.pid, name: l.name, category: l.product.category || '', price: l.base, qty: l.qty, custom: l.custom,
    level: l.level || null, level_label: l.levelLabel || '', tipe: l.tipe || null,
    tops: l.tops.map(({ id, name, price }) => ({ id, name, price })), note: l.note || '',
  }));
}

/** Harga satuan item transaksi (snapshot). */
export const itemUnit = (it) => Number(it.price) + (it.tops || []).reduce((a, t) => a + Number(t.price), 0);

/** Baris keterangan item (level, topping, catatan) untuk keranjang & struk. */
export function itemDetails(it) {
  const out = [];
  const lvl = it.level_label || it.levelLabel || (it.level ? levelLabel(it.level) : '');
  if (lvl) out.push(lvl + (it.tipe ? ' · ' + it.tipe : ''));
  if (it.tops && it.tops.length) {
    const count = new Map();
    it.tops.forEach((t) => count.set(t.name, (count.get(t.name) || 0) + 1));
    const list = [...count].map(([name, c]) => name + (c > 1 ? ' x' + c : '')).join(', ');
    out.push((it.custom ? 'Isian: ' : '+ ') + list);
  }
  if (it.note) out.push('Catatan: ' + it.note);
  return out;
}
