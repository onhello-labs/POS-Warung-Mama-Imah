/** Layar STOK: bahan baku, produk jadi, dan riwayat pergerakan stok. */
import { getState, setState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, qtyFmt, decimal, dateLabel, timeLabel, errMsg } from '../../core/format.js';
import { UNITS } from '../../domain/defaults.js';
import { lowIngredients } from '../../domain/inventory.js';
import { api, reloadCatalog, onTableChange } from '../../data/repo.js';
import { pageHead, segmented, modal, fieldBlock } from '../components.js';
import { icon } from '../icons.js';
import { toast, confirmDialog } from '../feedback.js';
import { openCameraScanner } from '../../features/scanner.js';

const TABS = [{ id: 'bahan', label: 'Bahan Baku' }, { id: 'produk', label: 'Produk Jadi' }, { id: 'riwayat', label: 'Riwayat' }];
const REASON = { sale: 'Terjual', refund: 'Refund', restock: 'Barang masuk', adjust: 'Koreksi' };

export async function loadMoves() {
  try {
    patch('stok', { moves: await api().listStockMoves(150) });
  } catch (e) {
    toast('Gagal memuat riwayat: ' + errMsg(e));
  }
}
onTableChange('stock_moves', () => { const s = getState(); if (s.screen === 'stok' && s.stok.tab === 'riwayat') loadMoves(); });

const findTarget = (s, kind, id) => (kind === 'ingredient' ? s.data.ingredients : s.data.products).find((x) => x.id === id);

const openMove = (kind, id, mode) => {
  setState({ stockMove: { kind, id, mode, qty: '', note: '' } });
  patch('ui', { modal: 'stockMove' });
};

register({
  'stok.tab': (d) => { patch('stok', { tab: d.v }); if (d.v === 'riwayat') loadMoves(); },
  'stok.move': (d) => openMove(d.kind, d.id, d.mode),
  'move.qty': (v) => setState((s) => ({ stockMove: { ...s.stockMove, qty: v } })),
  'move.note': (v) => setState((s) => ({ stockMove: { ...s.stockMove, note: v } })),
  'move.save': async () => {
    const s = getState();
    const m = s.stockMove;
    const target = findTarget(s, m.kind, m.id);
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
  'stok.scanProduct': () => {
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

  /* ----- bahan baku ----- */
  'ing.new': () => { setState({ ingForm: { id: null, name: '', unit: 'gr', min_stock: '', stock: '' } }); patch('ui', { modal: 'ingForm' }); },
  'ing.edit': (d) => {
    const i = getState().data.ingredients.find((x) => x.id === d.id);
    setState({ ingForm: { ...i, min_stock: String(i.min_stock) } });
    patch('ui', { modal: 'ingForm' });
  },
  'ing.field': (v, el) => setState((s) => ({ ingForm: { ...s.ingForm, [el.dataset.f]: v } })),
  'ing.unit': (el) => setState((s) => ({ ingForm: { ...s.ingForm, unit: el.value } })),
  'ing.save': async () => {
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
  'ing.delete': async () => {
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

/* ---------- tampilan ---------- */
const actions = (kind, id) => `<div class="row-gap end">
  <button class="btn btn-sm" data-a="stok.move" data-kind="${kind}" data-id="${esc(id)}" data-mode="restock">${icon.plus(16)}Masuk</button>
  <button class="btn btn-sm" data-a="stok.move" data-kind="${kind}" data-id="${esc(id)}" data-mode="adjust">Koreksi</button>
  ${kind === 'ingredient' ? `<button class="btn btn-sm btn-icon" aria-label="Ubah" data-a="ing.edit" data-id="${esc(id)}">${icon.edit(16)}</button>` : ''}</div>`;

function bahanTab(s) {
  const list = s.data.ingredients;
  const low = new Set(lowIngredients(list).map((i) => i.id));
  return `<div class="card scroll grow" data-sk="stok-bahan">
    <div class="list-head"><b>${list.length} bahan${low.size ? ` · <span class="text-danger">${low.size} menipis</span>` : ''}</b><button class="btn btn-sm" data-a="ing.new">${icon.plus(16)}Bahan Baru</button></div>
    ${list.length ? `<table class="table stack"><thead><tr><th>Bahan</th><th class="right">Stok</th><th class="right">Batas minimum</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map((i) => `<tr><td class="b">${esc(i.name)}</td><td class="right nowrap">${qtyFmt(i.stock)} ${esc(i.unit)}</td><td class="right nowrap muted">${qtyFmt(i.min_stock)} ${esc(i.unit)}</td>
        <td>${low.has(i.id) ? `<span class="badge bad">${Number(i.stock) <= 0 ? 'Habis' : 'Menipis'}</span>` : '<span class="badge ok">Aman</span>'}</td><td>${actions('ingredient', i.id)}</td></tr>`).join('')}
    </tbody></table>` : '<div class="empty-text muted">Belum ada bahan baku. Tambahkan bahan, lalu isi resep di halaman Menu.</div>'}
  </div>`;
}

function produkTab(s) {
  const list = s.data.products.filter((p) => p.track_stock);
  return `<div class="card scroll grow" data-sk="stok-produk">
    <div class="list-head"><b>${list.length} produk jadi</b><button class="btn btn-sm" data-a="stok.scanProduct">${icon.scan(16)}Scan barang masuk</button></div>
    ${list.length ? `<table class="table stack"><thead><tr><th>Produk</th><th>Barcode</th><th class="right">Stok</th><th></th></tr></thead><tbody>
      ${list.map((p) => `<tr><td class="b">${esc(p.name)}</td><td class="muted">${esc(p.barcode || '-')}</td>
        <td class="right nowrap ${Number(p.stock) <= 0 ? 'text-danger b' : Number(p.stock) <= 5 ? 'text-warn b' : ''}">${qtyFmt(p.stock)} pcs</td><td>${actions('product', p.id)}</td></tr>`).join('')}
    </tbody></table>` : '<div class="empty-text muted">Belum ada produk yang dilacak stoknya. Centang “lacak stok” di form produk (halaman Menu).</div>'}
  </div>`;
}

function riwayatTab(s) {
  const ing = new Map(s.data.ingredients.map((i) => [i.id, i]));
  const prod = new Map(s.data.products.map((p) => [p.id, p]));
  const rows = s.stok.moves.map((m) => {
    const target = m.ingredient_id ? ing.get(m.ingredient_id) : prod.get(m.product_id);
    const unit = m.ingredient_id ? (target ? target.unit : '') : 'pcs';
    return `<tr><td class="nowrap muted">${dateLabel(m.ts).split(', ')[1]} ${timeLabel(m.ts)}</td><td class="b">${esc(target ? target.name : '(dihapus)')}</td>
      <td class="right nowrap ${Number(m.qty) < 0 ? 'text-danger' : 'text-ok'}">${Number(m.qty) > 0 ? '+' : ''}${qtyFmt(m.qty)} ${esc(unit)}</td>
      <td>${REASON[m.reason] || m.reason}</td><td class="muted">${esc(m.note || '')}</td></tr>`;
  }).join('');
  return `<div class="card scroll grow" data-sk="stok-riwayat">
    ${rows ? `<table class="table stack"><thead><tr><th>Waktu</th><th>Barang</th><th class="right">Jumlah</th><th>Jenis</th><th>Catatan</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<div class="empty-text muted">Belum ada pergerakan stok.</div>'}
  </div>`;
}

export function viewStok(s) {
  const tab = s.stok.tab;
  const body = tab === 'bahan' ? bahanTab(s) : tab === 'produk' ? produkTab(s) : riwayatTab(s);
  return `<div class="page page-fill">
    ${pageHead('Stok', 'Bahan baku berkurang otomatis sesuai resep. Produk jadi berkurang per pcs terjual.', segmented(TABS, tab, 'stok.tab'))}
    ${body}
  </div>`;
}

export function viewStockMove(s) {
  const m = s.stockMove;
  const target = m && findTarget(s, m.kind, m.id);
  if (!target) return '';
  const unit = m.kind === 'ingredient' ? target.unit : 'pcs';
  const restock = m.mode === 'restock';
  const value = decimal(m.qty);
  const after = m.qty === '' ? null : restock ? Number(target.stock) + value : value;
  return modal({
    title: `${restock ? 'Barang Masuk' : 'Koreksi Stok'} · ${target.name}`,
    sub: `Stok sekarang: <b>${qtyFmt(target.stock)} ${esc(unit)}</b>`,
    cls: 'dialog-sm',
    body: `<div class="form">
      ${fieldBlock(restock ? `Jumlah masuk (${esc(unit)})` : `Stok sebenarnya setelah dihitung (${esc(unit)})`,
        `<input class="field" inputmode="decimal" data-k="move-qty" data-in="move.qty" value="${esc(m.qty)}" data-autofocus>`)}
      ${fieldBlock('Catatan', `<input class="field" data-k="move-note" data-in="move.note" value="${esc(m.note)}" placeholder="${restock ? 'mis. belanja pasar' : 'mis. hitung ulang, rusak'}">`)}
      ${after != null ? `<div class="muted small">Stok setelah disimpan: <b>${qtyFmt(after)} ${esc(unit)}</b></div>` : ''}
      ${restock ? '<div class="muted xsmall">Biaya belanjanya catat di halaman Pengeluaran supaya laba bersih akurat.</div>' : ''}
    </div>`,
    foot: `<div class="grow"></div><button class="btn btn-primary" data-a="move.save" ${m.qty === '' ? 'disabled' : ''}>Simpan</button>`,
  });
}

export function viewIngForm(s) {
  const f = s.ingForm;
  if (!f) return '';
  return modal({
    title: f.id ? 'Ubah Bahan' : 'Bahan Baru', cls: 'dialog-sm',
    body: `<div class="form">
      ${fieldBlock('Nama bahan *', `<input class="field" data-k="ing-name" data-in="ing.field" data-f="name" value="${esc(f.name)}" data-autofocus>`)}
      <div class="grid-2">
        ${fieldBlock('Satuan', `<select class="field" data-ch="ing.unit">${UNITS.map((u) => `<option ${u === f.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>`)}
        ${fieldBlock('Batas minimum', `<input class="field" inputmode="decimal" data-k="ing-min" data-in="ing.field" data-f="min_stock" value="${esc(f.min_stock)}" placeholder="0">`)}
      </div>
      ${f.id ? '' : fieldBlock('Stok awal', `<input class="field" inputmode="decimal" data-k="ing-stock" data-in="ing.field" data-f="stock" value="${esc(f.stock)}" placeholder="0">`)}
      <div class="muted xsmall">Kalau stok ≤ batas minimum, bahan ditandai “menipis” dan ikut di laporan WhatsApp.</div>
    </div>`,
    foot: `${f.id ? '<button class="btn btn-danger" data-a="ing.delete">Hapus</button>' : ''}<div class="grow"></div><button class="btn btn-primary" data-a="ing.save" ${f.name.trim() ? '' : 'disabled'}>Simpan</button>`,
  });
}
