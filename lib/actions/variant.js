/** Aksi modal pilih varian seblak (level pedas, tipe, topping/isian, catatan, porsi). */
import { getState, setState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { upsertVariant, priceOf, qtyInCart } from '../domain/cart';
import { remainingStock } from '../domain/inventory';
import { setCart } from './kasir';

export function openVariant(product, line = null) {
  setState({
    variant: line
      ? { pid: product.id, level: line.level, tipe: line.tipe, tops: [...line.tops], note: line.note || '', qty: line.qty, editKey: line.key }
      : { pid: product.id, level: null, tipe: null, tops: [], note: '', qty: 1, editKey: null },
  });
  patch('ui', { modal: 'variant' });
}

const draft = (fn) => setState((s) => ({ variant: { ...s.variant, ...fn(s.variant) } }));

/** Validasi draft → { ok, hint, unit, topsSum, product } */
export function evaluateVariant(s) {
  const dr = s.variant;
  const product = s.data.products.find((p) => p.id === dr.pid);
  if (!product) return { product: null, unit: 0, topsSum: 0, hint: '', ok: false };
  const ch = s.cart.channel;
  const tops = s.data.toppings;
  const topsSum = dr.tops.reduce((a, id) => a + priceOf(tops.find((t) => t.id === id), ch), 0);
  const unit = priceOf(product, ch) + topsSum;
  const left = remainingStock(product, qtyInCart(s.cart, product.id, dr.editKey));
  const needIsi = product.custom && dr.tops.length === 0;
  const hint = !dr.level && !dr.tipe ? 'Pilih level pedas & tipe dulu'
    : !dr.level ? 'Pilih level pedas dulu'
    : !dr.tipe ? 'Pilih tipe seblak dulu'
    : needIsi ? 'Pilih minimal 1 isian'
    : dr.qty > left ? `Stok tinggal ${Math.max(0, left)}` : '';
  return { product, unit, topsSum, hint, ok: !hint };
}

export const variant = defineActions({
  level: (v) => draft(() => ({ level: v })),
  tipe: (v) => draft(() => ({ tipe: v })),
  toggleTop: (id) => draft((v) => ({ tops: v.tops.includes(id) ? v.tops.filter((x) => x !== id) : [...v.tops, id] })),
  isiInc: (id) => draft((v) => ({ tops: [...v.tops, id] })),
  isiDec: (id) => draft((v) => {
    const tops = [...v.tops];
    const i = tops.lastIndexOf(id);
    if (i >= 0) tops.splice(i, 1);
    return { tops };
  }),
  clearIsi: () => draft(() => ({ tops: [] })),
  note: (v) => draft(() => ({ note: v })),
  qtyInc: () => draft((v) => ({ qty: v.qty + 1 })),
  qtyDec: () => draft((v) => ({ qty: Math.max(1, v.qty - 1) })),
  commit: () => {
    const s = getState();
    if (!evaluateVariant(s).ok) return;
    setCart((c) => upsertVariant(c, s.variant));
    setState({ variant: null });
    patch('ui', { modal: null });
  },
});
