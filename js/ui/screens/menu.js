/** Layar KELOLA MENU: produk (harga per saluran, barcode, resep), topping, tipe seblak. */
import { getState, setState, patch } from '../../core/store.js';
import { register, dispatch } from '../../core/events.js';
import { esc, rp, num, digits, initials, errMsg } from '../../core/format.js';
import { generateInternalBarcode, normalizeCode } from '../../domain/barcode.js';
import { priceOf } from '../../domain/cart.js';
import { api, reloadCatalog, saveSetting } from '../../data/repo.js';
import { categoriesOf } from '../selectors.js';
import { pageHead, segmented, fieldBlock } from '../components.js';
import { icon } from '../icons.js';
import { toast, confirmDialog } from '../feedback.js';
import { openCameraScanner } from '../../features/scanner.js';
import { printBarcodeLabels } from '../../features/print.js';
import { recipeEditor, cleanRecipe } from './recipe-editor.js';

const TABS = [{ id: 'produk', label: 'Produk' }, { id: 'topping', label: 'Topping / Isian' }, { id: 'tipe', label: 'Tipe Seblak' }];

const blankProduct = (s, extra = {}) => ({
  id: null, name: '', category: s.kasir.cat !== 'all' ? s.kasir.cat : (categoriesOf(s.data.products)[0] || 'Lainnya'),
  description: '', kind: 'simple', custom: false, prices: { warung: '' }, barcode: '',
  track_stock: false, stock: '', recipe: [], active: true, ...extra,
});
const blankTopping = () => ({ id: null, name: '', prices: { warung: '' }, popular: true, recipe: [] });

const setForm = (key, fn) => setState((s) => ({ menu: { ...s.menu, [key]: { ...s.menu[key], ...fn(s.menu[key]) } } }));
const pf = (fn) => setForm('productForm', fn);
const tf = (fn) => setForm('toppingForm', fn);

/** Harga: kosong = ikut harga warung (tidak disimpan) */
const cleanPrices = (prices) => {
  const out = {};
  Object.entries(prices || {}).forEach(([k, v]) => { if (v !== '' && v != null) out[k] = digits(v); });
  if (out.warung == null) out.warung = 0;
  return out;
};

register({
  'menu.tab': (d) => patch('menu', { tab: d.v }),

  /* ----- produk ----- */
  'menu.newProduct': () => patch('menu', { productForm: blankProduct(getState()) }),
  'menu.newWithBarcode': (code) => {
    dispatch('nav.go', { v: 'menu' });
    patch('menu', { tab: 'produk', productForm: blankProduct(getState(), { barcode: code, track_stock: true, stock: '' }) });
  },
  'menu.selectProduct': (d) => {
    const p = getState().data.products.find((x) => x.id === d.id);
    if (p) patch('menu', { productForm: { ...p, barcode: p.barcode || '', prices: { ...p.prices }, recipe: [...(p.recipe || [])] } });
  },
  'menu.cancelProduct': () => patch('menu', { productForm: null }),
  'pf.field': (v, el) => pf(() => ({ [el.dataset.f]: v })),
  'pf.price': (v, el) => pf((f) => ({ prices: { ...f.prices, [el.dataset.channel]: v === '' ? '' : digits(v) } })),
  'pf.check': (el) => pf(() => ({ [el.dataset.f]: el.checked })),
  'pf.variant': (el) => pf(() => ({ kind: el.checked ? 'variant' : 'simple', custom: false })),
  'pf.genBarcode': () => {
    const s = getState();
    const used = new Set(s.data.products.map((p) => p.barcode).filter(Boolean));
    pf(() => ({ barcode: generateInternalBarcode(used) }));
  },
  'pf.scanBarcode': () => {
    openCameraScanner({
      title: 'Scan barcode produk', continuous: false,
      onCode: (code) => { pf(() => ({ barcode: normalizeCode(code) })); return 'Barcode terisi'; },
    });
  },
  'pf.printLabel': async () => {
    const s = getState();
    const f = s.menu.productForm;
    if (!f.barcode) return toast('Isi atau buat barcode dulu');
    await printBarcodeLabels({ name: f.name || 'Produk', barcode: f.barcode }, rp(digits(f.prices.warung)), 1);
  },
  'menu.saveProduct': async () => {
    const s = getState();
    const f = s.menu.productForm;
    if (!f.name.trim() || !f.category.trim()) return toast('Nama dan kategori wajib diisi');
    const row = {
      name: f.name.trim(), category: f.category.trim(), description: (f.description || '').trim(),
      kind: f.kind, custom: f.kind === 'variant' && !!f.custom, prices: cleanPrices(f.prices),
      barcode: normalizeCode(f.barcode) || null, track_stock: !!f.track_stock,
      recipe: cleanRecipe(f.recipe), active: !!f.active,
    };
    if (f.id) row.id = f.id;
    else {
      row.stock = f.track_stock ? digits(f.stock) : 0;
      row.sort = s.data.products.length;
    }
    try {
      const saved = await api().upsert('products', row);
      await reloadCatalog();
      const fresh = getState().data.products.find((p) => p.id === saved.id) || saved;
      patch('menu', { productForm: { ...fresh, barcode: fresh.barcode || '', prices: { ...fresh.prices }, recipe: [...(fresh.recipe || [])] } });
      toast('Produk disimpan');
    } catch (e) {
      toast('Gagal menyimpan: ' + errMsg(e));
    }
  },
  'menu.deleteProduct': async () => {
    const f = getState().menu.productForm;
    const { ok } = await confirmDialog({ title: 'Hapus produk?', text: `“${f.name}” dihapus dari menu. Riwayat transaksi tetap aman.`, ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('products', f.id);
    patch('menu', { productForm: null });
    await reloadCatalog();
    toast('Produk dihapus');
  },

  /* ----- topping ----- */
  'menu.newTopping': () => patch('menu', { toppingForm: blankTopping() }),
  'menu.selectTopping': (d) => {
    const t = getState().data.toppings.find((x) => x.id === d.id);
    if (t) patch('menu', { toppingForm: { ...t, prices: { ...t.prices }, recipe: [...(t.recipe || [])] } });
  },
  'menu.cancelTopping': () => patch('menu', { toppingForm: null }),
  'tf.field': (v, el) => tf(() => ({ [el.dataset.f]: v })),
  'tf.price': (v, el) => tf((f) => ({ prices: { ...f.prices, [el.dataset.channel]: v === '' ? '' : digits(v) } })),
  'tf.popular': (el) => tf(() => ({ popular: el.checked })),
  'menu.saveTopping': async () => {
    const s = getState();
    const f = s.menu.toppingForm;
    if (!f.name.trim()) return toast('Nama topping wajib diisi');
    const row = { name: f.name.trim(), prices: cleanPrices(f.prices), popular: !!f.popular, recipe: cleanRecipe(f.recipe) };
    if (f.id) row.id = f.id; else row.sort = s.data.toppings.length;
    try {
      const saved = await api().upsert('toppings', row);
      await reloadCatalog();
      patch('menu', { toppingForm: { ...saved, prices: { ...saved.prices }, recipe: [...(saved.recipe || [])] } });
      toast('Topping disimpan');
    } catch (e) {
      toast('Gagal menyimpan: ' + errMsg(e));
    }
  },
  'menu.deleteTopping': async () => {
    const f = getState().menu.toppingForm;
    const { ok } = await confirmDialog({ title: 'Hapus topping?', text: `“${f.name}” dihapus dari pilihan topping.`, ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('toppings', f.id);
    patch('menu', { toppingForm: null });
    await reloadCatalog();
  },

  /* ----- tipe seblak ----- */
  'menu.newTipe': (v) => patch('menu', { newTipe: v }),
  'menu.addTipe': async () => {
    const s = getState();
    const v = s.menu.newTipe.trim();
    if (!v || s.data.settings.tipes.includes(v)) return;
    await saveSetting('tipes', [...s.data.settings.tipes, v]);
    patch('menu', { newTipe: '' });
  },
  'menu.removeTipe': async (d) => {
    const tipes = getState().data.settings.tipes;
    if (tipes.length <= 1) return toast('Minimal harus ada 1 tipe');
    await saveSetting('tipes', tipes.filter((t) => t !== d.v));
  },
});

/* ---------- tampilan ---------- */
function priceInputs(prefix, prices, channels) {
  return `<div class="price-grid">${channels.map((c) => `
    <label class="fblock"><span class="lbl">${esc(c.label)}${c.id === 'warung' ? ' *' : ''}</span>
      <input class="field" inputmode="numeric" data-k="${prefix}-price-${c.id}" data-in="${prefix}.price" data-channel="${esc(c.id)}"
        value="${prices[c.id] === '' || prices[c.id] == null ? '' : num(prices[c.id])}" placeholder="${c.id === 'warung' ? '0' : 'sama dgn warung'}"></label>`).join('')}</div>`;
}

function productList(s) {
  const cats = categoriesOf(s.data.products);
  const sel = s.menu.productForm && s.menu.productForm.id;
  return `<div class="card list-card scroll" data-sk="menu-list">
    <div class="list-head"><b>${s.data.products.length} produk</b><button class="btn btn-sm" data-a="menu.newProduct">${icon.plus(16)}Produk Baru</button></div>
    ${cats.map((c) => `<div class="group-head">${esc(c)}</div>
      ${s.data.products.filter((p) => p.category === c).map((p) => `<button class="trow ${sel === p.id ? 'on' : ''}" data-a="menu.selectProduct" data-id="${esc(p.id)}">
        <div class="ptile ${p.kind === 'variant' ? 'v' : 's'} ptile-xs">${esc(initials(p.name))}</div>
        <div class="grow"><div class="b small">${esc(p.name)}</div>
          <div class="muted xsmall">${rp(priceOf(p, 'warung'))}${p.kind === 'variant' ? ' · varian' : ''}${p.track_stock ? ' · stok ' + num(p.stock) : ''}${p.barcode ? ' · ' + esc(p.barcode) : ''}</div></div>
        ${!p.active ? '<span class="badge bad">Nonaktif</span>' : p.track_stock && Number(p.stock) <= 0 ? '<span class="badge bad">Habis</span>' : ''}</button>`).join('')}`).join('')}
  </div>`;
}

function productForm(s) {
  const f = s.menu.productForm;
  if (!f) return `<div class="card form-card center-box muted small">Pilih produk untuk diubah,<br>atau tekan “Produk Baru”.</div>`;
  const cats = categoriesOf(s.data.products);
  const isVariant = f.kind === 'variant';
  return `<div class="card form-card scroll" data-sk="menu-form"><div class="form">
    <h2>${f.id ? 'Ubah Produk' : 'Produk Baru'}</h2>
    ${fieldBlock('Nama Produk *', `<input class="field" data-k="pf-name" data-in="pf.field" data-f="name" value="${esc(f.name)}">`)}
    <div class="grid-2">
      ${fieldBlock('Kategori *', `<input class="field" list="cat-list" data-k="pf-cat" data-in="pf.field" data-f="category" value="${esc(f.category)}"><datalist id="cat-list">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`)}
      ${fieldBlock('Deskripsi', `<input class="field" data-k="pf-desc" data-in="pf.field" data-f="description" value="${esc(f.description)}" placeholder="opsional">`)}
    </div>
    <div><div class="lbl">Harga per saluran (Rp)</div>${priceInputs('pf', f.prices, s.data.settings.channels)}</div>
    <label class="check"><input type="checkbox" data-ch="pf.variant" ${isVariant ? 'checked' : ''}>Seblak / pakai varian (level pedas, tipe &amp; topping)</label>
    ${isVariant ? `<label class="check indent"><input type="checkbox" data-ch="pf.check" data-f="custom" ${f.custom ? 'checked' : ''}>Isian pilih sendiri (harga = dasar + isian)</label>` : ''}
    ${isVariant ? '' : `<div>${fieldBlock('Barcode', `<div class="row-gap"><input class="field grow" inputmode="numeric" data-k="pf-barcode" data-in="pf.field" data-f="barcode" value="${esc(f.barcode)}" placeholder="scan / ketik / buat">
        <button class="btn" data-a="pf.scanBarcode" title="Scan pakai kamera">${icon.scan()}</button>
        <button class="btn" data-a="pf.genBarcode" title="Buat barcode untuk produk tanpa barcode">Buat</button>
        <button class="btn" data-a="pf.printLabel" ${f.barcode ? '' : 'disabled'} title="Cetak stiker barcode">${icon.print()}</button></div>`)}</div>
      <label class="check"><input type="checkbox" data-ch="pf.check" data-f="track_stock" ${f.track_stock ? 'checked' : ''}>Produk jadi: lacak stok per pcs</label>
      ${f.track_stock ? (f.id
        ? `<div class="indent muted small">Stok sekarang: <b>${num(f.stock)}</b>. Tambah/koreksi stok di halaman Stok.</div>`
        : `<div class="indent">${fieldBlock('Stok awal', `<input class="field w-160" inputmode="numeric" data-k="pf-stock" data-in="pf.field" data-f="stock" value="${esc(f.stock)}">`)}</div>`) : ''}`}
    ${recipeEditor('pf', f.recipe, s.data.ingredients)}
    <label class="check"><input type="checkbox" data-ch="pf.check" data-f="active" ${f.active ? 'checked' : ''}>Tersedia untuk dijual</label>
    <div class="row-gap wrap">
      <button class="btn btn-primary btn-lg w-200" data-a="menu.saveProduct" ${!f.name.trim() || !f.category.trim() ? 'disabled' : ''}>Simpan Produk</button>
      ${f.id ? '<button class="btn btn-danger btn-lg" data-a="menu.deleteProduct">Hapus</button>' : ''}
      <button class="btn btn-lg" data-a="menu.cancelProduct">Batal</button>
    </div>
  </div></div>`;
}

function toppingTab(s) {
  const f = s.menu.toppingForm;
  const list = `<div class="card list-card scroll" data-sk="top-list">
    <div class="list-head"><b>${s.data.toppings.length} topping</b><button class="btn btn-sm" data-a="menu.newTopping">${icon.plus(16)}Topping Baru</button></div>
    ${s.data.toppings.map((t) => `<button class="trow ${f && f.id === t.id ? 'on' : ''}" data-a="menu.selectTopping" data-id="${esc(t.id)}">
      <div class="grow"><div class="b small">${esc(t.name)}</div><div class="muted xsmall">${rp(priceOf(t, 'warung'))}${t.recipe && t.recipe.length ? ' · ' + t.recipe.length + ' bahan' : ''}</div></div>
      ${t.popular ? '<span class="badge ok">Populer</span>' : ''}</button>`).join('')}
  </div>`;
  const form = f ? `<div class="card form-card scroll" data-sk="top-form"><div class="form">
      <h2>${f.id ? 'Ubah Topping' : 'Topping Baru'}</h2>
      ${fieldBlock('Nama *', `<input class="field" data-k="tf-name" data-in="tf.field" data-f="name" value="${esc(f.name)}">`)}
      <div><div class="lbl">Harga per saluran (Rp)</div>${priceInputs('tf', f.prices, s.data.settings.channels)}</div>
      <label class="check"><input type="checkbox" data-ch="tf.popular" ${f.popular ? 'checked' : ''}>Populer (tampil juga di seblak biasa)</label>
      <div class="muted xsmall">Seblak “Pilih Sendiri” selalu menampilkan semua topping.</div>
      ${recipeEditor('tf', f.recipe, s.data.ingredients)}
      <div class="row-gap wrap">
        <button class="btn btn-primary btn-lg w-200" data-a="menu.saveTopping" ${f.name.trim() ? '' : 'disabled'}>Simpan Topping</button>
        ${f.id ? '<button class="btn btn-danger btn-lg" data-a="menu.deleteTopping">Hapus</button>' : ''}
        <button class="btn btn-lg" data-a="menu.cancelTopping">Batal</button>
      </div></div></div>`
    : `<div class="card form-card center-box muted small">Pilih topping untuk diubah,<br>atau tekan “Topping Baru”.</div>`;
  return `<div class="two-pane">${list}${form}</div>`;
}

function tipeTab(s) {
  return `<div class="card pad form narrow">
    <div class="muted small">Tipe seblak jadi pilihan wajib saat memesan seblak.</div>
    <div class="chips wrap">${s.data.settings.tipes.map((t) => `<span class="chip">${esc(t)}<button class="chip-x" aria-label="Hapus ${esc(t)}" data-a="menu.removeTipe" data-v="${esc(t)}">×</button></span>`).join('')}</div>
    <div class="row-gap"><input class="field grow" data-k="new-tipe" data-in="menu.newTipe" value="${esc(s.menu.newTipe)}" placeholder="Nama tipe baru, mis. Kering">
      <button class="btn" data-a="menu.addTipe" ${s.menu.newTipe.trim() ? '' : 'disabled'}>Tambah</button></div>
  </div>`;
}

export function viewMenu(s) {
  const tab = s.menu.tab;
  const body = tab === 'produk' ? `<div class="two-pane">${productList(s)}${productForm(s)}</div>` : tab === 'topping' ? toppingTab(s) : tipeTab(s);
  return `<div class="page page-fill">
    ${pageHead('Kelola Menu', 'Harga per saluran, barcode, resep bahan, topping, dan tipe seblak.', segmented(TABS, tab, 'menu.tab'))}
    ${body}
  </div>`;
}
