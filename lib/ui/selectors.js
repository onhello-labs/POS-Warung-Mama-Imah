/** Turunan state yang dipakai banyak layar (di-memo supaya hemat). */
import { indexCatalog, cartTotals } from '../domain/cart';
import { pad } from '../core/format';

let lastP = null, lastT = null, lastIdx = null;
export function catalogOf(state) {
  const { products, toppings } = state.data;
  if (products !== lastP || toppings !== lastT) {
    lastP = products; lastT = toppings;
    lastIdx = indexCatalog(products, toppings);
  }
  return lastIdx;
}

export const totalsOf = (state) => cartTotals(state.cart, catalogOf(state));

export const activeChannels = (state) => state.data.settings.channels.filter((c) => c.active);

export const categoriesOf = (products) => {
  const out = [];
  products.forEach((p) => { if (!out.includes(p.category)) out.push(p.category); });
  return out;
};

/** Kategori tersimpan (sesuai urutan dibuat) + kategori lain yang sudah dipakai produk */
export const allCategories = (state) => [
  ...new Set([...state.data.settings.categories, ...categoriesOf(state.data.products)]),
];

export const invoiceNo = (sale) => 'INV-' + pad(sale.no, 4);

/** Nama saluran lama, supaya riwayat transaksi tetap terbaca */
const OLD_CHANNELS = { gofood: 'GoFood', grabfood: 'GrabFood', shopeefood: 'ShopeeFood' };
export const channelLabel = (channels, id) => ((channels || []).find((c) => c.id === id) || { label: OLD_CHANNELS[id] || id }).label;
