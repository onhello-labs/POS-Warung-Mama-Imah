/** Modal pilih varian seblak (level pedas, tipe, topping/isian, catatan, porsi). */
import { getState, setState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, rp, num, initials } from '../../core/format.js';
import { LEVELS } from '../../domain/defaults.js';
import { upsertVariant, priceOf, qtyInCart } from '../../domain/cart.js';
import { remainingStock } from '../../domain/inventory.js';
import { modal, stepper } from '../components.js';
import { icon } from '../icons.js';
import { setCart } from './kasir.js';

export function openVariant(product, line = null) {
  setState({
    variant: line
      ? { pid: product.id, level: line.level, tipe: line.tipe, tops: [...line.tops], note: line.note || '', qty: line.qty, editKey: line.key }
      : { pid: product.id, level: null, tipe: null, tops: [], note: '', qty: 1, editKey: null },
  });
  patch('ui', { modal: 'variant' });
}

const draft = (fn) => setState((s) => ({ variant: { ...s.variant, ...fn(s.variant) } }));

/** Validasi draft → { ok, hint, unit, product } */
function evaluate(s) {
  const dr = s.variant;
  const product = s.data.products.find((p) => p.id === dr.pid);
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

register({
  'variant.level': (d) => draft(() => ({ level: d.v })),
  'variant.tipe': (d) => draft(() => ({ tipe: d.v })),
  'variant.toggleTop': (d) => draft((v) => ({ tops: v.tops.includes(d.id) ? v.tops.filter((x) => x !== d.id) : [...v.tops, d.id] })),
  'variant.isiInc': (d) => draft((v) => ({ tops: [...v.tops, d.id] })),
  'variant.isiDec': (d) => draft((v) => {
    const tops = [...v.tops];
    const i = tops.lastIndexOf(d.id);
    if (i >= 0) tops.splice(i, 1);
    return { tops };
  }),
  'variant.clearIsi': () => draft(() => ({ tops: [] })),
  'variant.note': (v) => draft(() => ({ note: v })),
  'variant.qtyInc': () => draft((v) => ({ qty: v.qty + 1 })),
  'variant.qtyDec': () => draft((v) => ({ qty: Math.max(1, v.qty - 1) })),
  'variant.commit': () => {
    const s = getState();
    if (!evaluate(s).ok) return;
    setCart((c) => upsertVariant(c, s.variant));
    setState({ variant: null });
    patch('ui', { modal: null });
  },
});

export function viewVariant(s) {
  const dr = s.variant;
  if (!dr) return '';
  const { product, unit, topsSum, hint, ok } = evaluate(s);
  if (!product) return '';
  const ch = s.cart.channel;
  const allTops = s.data.toppings;

  const levels = LEVELS.map((l) => `<button class="opt ${dr.level === l.id ? 'on' : ''}" data-a="variant.level" data-v="${l.id}">
      <span class="chili">${l.chili ? icon.chili().repeat(l.chili) : '<span class="muted xsmall">tanpa cabai</span>'}</span>${l.label}</button>`).join('');
  const tipes = s.data.settings.tipes.map((t) => `<button class="opt opt-blue ${dr.tipe === t ? 'on' : ''}" data-a="variant.tipe" data-v="${esc(t)}">${esc(t)}</button>`).join('');

  let toppings;
  if (product.custom) {
    toppings = `<div class="vsec"><div class="vsec-head"><b>Pilih Isian Sendiri</b><span class="req">Wajib · min. 1 isian</span></div>
      <div class="isi-sum"><span>${dr.tops.length ? `${dr.tops.length} isian · +${rp(topsSum)} (dasar ${rp(priceOf(product, ch))})` : `Belum ada isian · harga dasar ${rp(priceOf(product, ch))}`}</span>
        <button class="linkbtn" data-a="variant.clearIsi">Reset isian</button></div>
      <div class="opt-grid">${allTops.map((t) => {
        const c = dr.tops.filter((x) => x === t.id).length;
        return `<div class="top top-col ${c ? 'on' : ''}"><div><div class="b">${esc(t.name)}</div><div class="muted xsmall">${rp(priceOf(t, ch))} / porsi</div></div>
          ${stepper({ value: c, dec: 'variant.isiDec', inc: 'variant.isiInc', data: `data-id="${esc(t.id)}"`, decDisabled: !c, label: t.name })}</div>`;
      }).join('')}</div></div>`;
  } else {
    const list = allTops.filter((t) => t.popular || dr.tops.includes(t.id));
    toppings = list.length ? `<div class="vsec"><div class="vsec-head"><b>Topping Tambahan</b><span class="muted xsmall">Opsional · boleh lebih dari 1</span></div>
      <div class="opt-grid">${list.map((t) => {
        const on = dr.tops.includes(t.id);
        return `<button class="top ${on ? 'on' : ''}" data-a="variant.toggleTop" data-id="${esc(t.id)}"><span class="box">${on ? icon.check(14) : ''}</span>
          <span class="grow">${esc(t.name)}<br><span class="muted xsmall">+${num(priceOf(t, ch))}</span></span></button>`;
      }).join('')}</div></div>` : '';
  }

  const body = `
    <div class="vsec"><div class="vsec-head"><b>Tingkat Kepedasan</b><span class="req">Wajib · pilih 1</span></div><div class="opt-grid opt-4">${levels}</div></div>
    <div class="vsec"><div class="vsec-head"><b>Tipe Seblak</b><span class="req">Wajib · pilih 1</span></div><div class="opt-grid opt-5">${tipes}</div></div>
    ${toppings}
    <label class="vsec"><b>Catatan <span class="muted xsmall">(opsional)</span></b>
      <textarea class="area" rows="2" data-k="variant-note" data-in="variant.note" placeholder="Contoh: kuahnya dikit, tanpa daun bawang">${esc(dr.note)}</textarea></label>`;
  const foot = `${stepper({ value: dr.qty, dec: 'variant.qtyDec', inc: 'variant.qtyInc', label: 'porsi' })}
    <div class="grow hint">${esc(hint)}</div>
    <button class="btn btn-primary btn-lg w-320" data-a="variant.commit" ${ok ? '' : 'disabled'}>${dr.editKey ? 'Simpan' : 'Tambah'} · ${rp(unit * dr.qty)}</button>`;

  return modal({
    title: product.name,
    sub: `${rp(priceOf(product, ch))}${product.description ? ' · ' + esc(product.description) : ''}`,
    lead: `<div class="ptile v ptile-sm">${esc(initials(product.name))}</div>`,
    body, foot, cls: 'dialog-lg',
  });
}
