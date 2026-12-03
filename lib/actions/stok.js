/** Aksi layar STOK: bahan baku, produk jadi, riwayat pergerakan stok. */
import { getState, setState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { decimal, errMsg } from '../core/format';
import { api, reloadCatalog } from '../data/repo';
import { toast, confirmDialog } from '../ui/feedback';
import { openCameraScanner } from '../features/scanner';

export async function loadMoves() {
  try {
    patch('stok', { moves: await api().listStockMoves(150) });
  } catch (e) {
    toast('Gagal memuat riwayat: ' + errMsg(e));
  }
}

export const findStockTarget = (s, kind, id) => (kind === 'ingredient' ? s.data.ingredients : s.data.products).find((x) => x.id === id);

const openMove = (kind, id, mode) => {
  setState({ stockMove: { kind, id, mode, qty: '', note: '' } });
  patch('ui', { modal: 'stockMove' });
};

export const stok = defineActions({
  tab: (v) => { patch('stok', { tab: v }); if (v === 'riwayat') loadMoves(); },
  move: (kind, id, mode) => openMove(kind, id, mode),
  scanProduct: () => {
    openCameraScanner({
      title: 'Scan produk untuk barang masuk', continuous: false,
      onCode: (code) => {
        const p = getState().data.products.find((x) => x.barcode === code);
        if (!p) return `Barcode ${code} belum terdaftar`;
        if (!p.track_stock) return `${p.name} tidak dilacak stoknya`;
        setTimeout(() => openMove('product', p.id, 'restock'), 50);
        return p.name;
      },
    });
  },
});

export const stockMove = defineActions({
  qty: (v) => setState((s) => ({ stockMove: { ...s.stockMove, qty: v } })),
  note: (v) => setState((s) => ({ stockMove: { ...s.stockMove, note: v } })),
  save: async () => {
    const s = getState();
    const m = s.stockMove;
    const target = findStockTarget(s, m.kind, m.id);
    if (!target || m.qty === '') return;
    const value = decimal(m.qty);
    const delta = m.mode === 'restock' ? value : value - Number(target.stock);
    if (m.mode === 'restock' && !(value > 0)) return toast('Jumlah harus lebih dari 0');
    if (m.mode === 'adjust' && value < 0) return toast('Stok tidak boleh minus');
    if (delta === 0) { patch('ui', { modal: null }); return; }
    const key = m.kind === 'ingredient' ? 'ingredient_id' : 'product_id';
    try {
      await api().adjustStock([{ [key]: m.id, qty: delta }], m.mode, m.note.trim());
      await reloadCatalog();
      patch('ui', { modal: null });
      toast(`${m.mode === 'restock' ? 'Barang masuk' : 'Koreksi'} ${target.name} disimpan`);
      if (s.stok.tab === 'riwayat') loadMoves();
    } catch (e) {
      toast('Gagal menyimpan: ' + errMsg(e));
    }
  },
});

export const ing = defineActions({
  create: () => { setState({ ingForm: { id: null, name: '', unit: 'gr', min_stock: '', stock: '' } }); patch('ui', { modal: 'ingForm' }); },
  edit: (id) => {
    const i = getState().data.ingredients.find((x) => x.id === id);
    if (!i) return;
    setState({ ingForm: { ...i, min_stock: String(i.min_stock) } });
    patch('ui', { modal: 'ingForm' });
  },
  field: (f, v) => setState((s) => ({ ingForm: { ...s.ingForm, [f]: v } })),
  save: async () => {
    const f = getState().ingForm;
    if (!f.name.trim()) return toast('Nama bahan wajib diisi');
    const row = { name: f.name.trim(), unit: f.unit, min_stock: decimal(f.min_stock) };
    if (f.id) row.id = f.id; else row.stock = decimal(f.stock);
    try {
      await api().upsert('ingredients', row);
      await reloadCatalog();
      patch('ui', { modal: null });
      toast('Bahan disimpan');
    } catch (e) {
      toast('Gagal menyimpan: ' + errMsg(e));
    }
  },
  remove: async () => {
    const s = getState();
    const f = s.ingForm;
    const used = s.data.products.filter((p) => (p.recipe || []).some((r) => r.ingredient_id === f.id)).length
      + s.data.toppings.filter((t) => (t.recipe || []).some((r) => r.ingredient_id === f.id)).length;
    const { ok } = await confirmDialog({
      title: 'Hapus bahan?', danger: true, ok: 'Hapus',
      text: used ? `“${f.name}” dipakai di ${used} resep. Resep tersebut tidak akan memotong bahan ini lagi.` : `“${f.name}” akan dihapus.`,
    });
    if (!ok) return;
    await api().remove('ingredients', f.id);
    await reloadCatalog();
    patch('ui', { modal: null });
  },
});
