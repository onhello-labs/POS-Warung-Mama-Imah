/** Aksi layar KELOLA MENU: produk, topping, tipe seblak. */
import { getState, setState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { rp, digits, errMsg } from '../core/format';
import { generateInternalBarcode, normalizeCode } from '../domain/barcode';
import { api, reloadCatalog, saveSetting } from '../data/repo';
import { allCategories } from '../ui/selectors';
import { toast, confirmDialog } from '../ui/feedback';
import { goTo } from '../ui/nav';
import { openCameraScanner } from '../features/scanner';
import { readImageFile } from '../features/image';
import { printBarcodeLabels } from '../features/print';
import { cleanRecipe } from './recipe';

const blankProduct = (s, extra = {}) => ({
  id: null, name: '', category: s.kasir.cat !== 'all' ? s.kasir.cat : (allCategories(s)[0] || 'Lainnya'),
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

const productDraft = (p) => ({ ...p, barcode: p.barcode || '', prices: { ...p.prices }, recipe: [...(p.recipe || [])] });

export const menu = defineActions({
  tab: (v) => patch('menu', { tab: v }),

  /* ----- produk ----- */
  newProduct: (category) => patch('menu', {
    productForm: blankProduct(getState(), typeof category === 'string' ? { category } : {}),
  }),
  /** Dari tab Kategori: pindah ke tab Produk dengan kategori sudah terisi */
  newProductIn: (category) => patch('menu', { tab: 'produk', productForm: blankProduct(getState(), { category }) }),
  newWithBarcode: (code) => {
    goTo('menu');
    patch('menu', { tab: 'produk', productForm: blankProduct(getState(), { barcode: code, track_stock: true, stock: '' }) });
  },
  selectProduct: (id) => {
    const p = getState().data.products.find((x) => x.id === id);
    if (p) patch('menu', { productForm: productDraft(p) });
  },
  cancelProduct: () => patch('menu', { productForm: null }),
  saveProduct: async () => {
    const s = getState();
    const f = s.menu.productForm;
    if (!f.name.trim() || !f.category.trim()) return toast('Nama dan kategori wajib diisi');
    const row = {
      name: f.name.trim(), category: f.category.trim(), description: (f.description || '').trim(),
      kind: f.kind, custom: f.kind === 'variant' && !!f.custom, prices: cleanPrices(f.prices),
      barcode: normalizeCode(f.barcode) || null, track_stock: !!f.track_stock,
      recipe: cleanRecipe(f.recipe), active: !!f.active,
    };
    // hanya dikirim bila pernah diisi, agar tabel tanpa kolom image tetap bisa menyimpan
    if (f.image !== undefined) row.image = f.image;
    if (f.id) row.id = f.id;
    else {
      row.stock = f.track_stock ? digits(f.stock) : 0;
      row.sort = s.data.products.length;
    }
    try {
      const saved = await api().upsert('products', row);
      await reloadCatalog();
      const fresh = getState().data.products.find((p) => p.id === saved.id) || saved;
      patch('menu', { productForm: productDraft(fresh) });
      toast('Produk disimpan');
    } catch (e) {
      toast('Gagal menyimpan: ' + errMsg(e));
    }
  },
  deleteProduct: async () => {
    const f = getState().menu.productForm;
    const { ok } = await confirmDialog({ title: 'Hapus produk?', text: `“${f.name}” dihapus dari menu. Riwayat transaksi tetap aman.`, ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('products', f.id);
    patch('menu', { productForm: null });
    await reloadCatalog();
    toast('Produk dihapus');
  },

  /* ----- topping ----- */
  newTopping: () => patch('menu', { toppingForm: blankTopping() }),
  selectTopping: (id) => {
    const t = getState().data.toppings.find((x) => x.id === id);
    if (t) patch('menu', { toppingForm: { ...t, prices: { ...t.prices }, recipe: [...(t.recipe || [])] } });
  },
  cancelTopping: () => patch('menu', { toppingForm: null }),
  saveTopping: async () => {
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
  deleteTopping: async () => {
    const f = getState().menu.toppingForm;
    const { ok } = await confirmDialog({ title: 'Hapus topping?', text: `“${f.name}” dihapus dari pilihan topping.`, ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('toppings', f.id);
    patch('menu', { toppingForm: null });
    await reloadCatalog();
  },

  /* ----- kategori ----- */
  newCategory: (v) => patch('menu', { newCategory: v }),
  addCategory: async () => {
    const s = getState();
    const v = (s.menu.newCategory || '').trim();
    if (!v) return;
    const list = allCategories(s);
    if (list.some((c) => c.toLowerCase() === v.toLowerCase())) return toast('Kategori sudah ada');
    await saveSetting('categories', [...list, v]);
    patch('menu', { newCategory: '' });
    toast('Kategori ditambahkan');
  },
  renameCategory: async (from, value) => {
    const to = value.trim();
    if (!to || to === from) return;
    const s = getState();
    const list = allCategories(s);
    if (list.some((c) => c !== from && c.toLowerCase() === to.toLowerCase())) return toast('Kategori sudah ada');
    await saveSetting('categories', list.map((c) => (c === from ? to : c)));
    for (const p of s.data.products.filter((x) => x.category === from)) {
      await api().upsert('products', { ...p, category: to });
    }
    await reloadCatalog();
    // form & filter yang masih memegang nama lama ikut diganti
    if (getState().menu.productForm?.category === from) pf(() => ({ category: to }));
    if (getState().kasir.cat === from) patch('kasir', { cat: to });
    toast('Nama kategori diubah');
  },
  removeCategory: async (name) => {
    const s = getState();
    if (s.data.products.some((p) => p.category === name)) return toast('Kategori masih dipakai produk. Pindahkan produknya dulu.');
    const { ok } = await confirmDialog({ title: 'Hapus kategori?', text: `Kategori “${name}” akan dihapus.`, ok: 'Hapus', danger: true });
    if (!ok) return;
    await saveSetting('categories', allCategories(getState()).filter((c) => c !== name));
    if (getState().kasir.cat === name) patch('kasir', { cat: 'all' });
    if (getState().menu.productForm?.category === name) pf(() => ({ category: '' }));
  },

  /* ----- tipe seblak ----- */
  newTipe: (v) => patch('menu', { newTipe: v }),
  addTipe: async () => {
    const s = getState();
    const v = s.menu.newTipe.trim();
    if (!v || s.data.settings.tipes.includes(v)) return;
    await saveSetting('tipes', [...s.data.settings.tipes, v]);
    patch('menu', { newTipe: '' });
  },
  removeTipe: async (v) => {
    const tipes = getState().data.settings.tipes;
    if (tipes.length <= 1) return toast('Minimal harus ada 1 tipe');
    await saveSetting('tipes', tipes.filter((t) => t !== v));
  },
});

/** Form produk */
export const productForm = defineActions({
  field: (f, v) => pf(() => ({ [f]: v })),
  price: (channel, v) => pf((f) => ({ prices: { ...f.prices, [channel]: v === '' ? '' : digits(v) } })),
  check: (f, checked) => pf(() => ({ [f]: checked })),
  variant: (checked) => pf(() => ({ kind: checked ? 'variant' : 'simple', custom: false })),
  image: async (input) => {
    const form = getState().menu.productForm;
    try {
      const url = await readImageFile(input.files && input.files[0], 400);
      // abaikan bila pengguna sudah pindah ke produk lain saat gambar diproses
      if (getState().menu.productForm?.id === form.id) pf(() => ({ image: url }));
    } catch (e) { toast(errMsg(e)); }
    input.value = '';
  },
  clearImage: () => pf(() => ({ image: null })),
  genBarcode: () => {
    const s = getState();
    const used = new Set(s.data.products.map((p) => p.barcode).filter(Boolean));
    pf(() => ({ barcode: generateInternalBarcode(used) }));
  },
  scanBarcode: () => {
    openCameraScanner({
      title: 'Scan barcode produk', continuous: false,
      onCode: (code) => { pf(() => ({ barcode: normalizeCode(code) })); return 'Barcode terisi'; },
    });
  },
  printLabel: async () => {
    const f = getState().menu.productForm;
    if (!f.barcode) return toast('Isi atau buat barcode dulu');
    await printBarcodeLabels({ name: f.name || 'Produk', barcode: f.barcode }, rp(digits(f.prices.warung)), 1);
  },
});

/** Form topping */
export const toppingForm = defineActions({
  field: (f, v) => tf(() => ({ [f]: v })),
  price: (channel, v) => tf((f) => ({ prices: { ...f.prices, [channel]: v === '' ? '' : digits(v) } })),
  popular: (checked) => tf(() => ({ popular: checked })),
});
