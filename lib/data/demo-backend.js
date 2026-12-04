/*
 * PERUBAHAN:
 * - Menambah updateSale(id, changes), dipakai untuk menandai pesanan dapur selesai.
 */
/**
 * Backend MODE DEMO: seluruh data disimpan di localStorage browser ini.
 * Tab lain di browser yang sama ikut tersinkron lewat event "storage".
 */
import { uid, isoDay, pad } from '../core/format';
import { sampleCatalog } from '../domain/defaults';

export const DEMO_KEY = 'pos-mmi-demo-v2';
const TABLES = ['products', 'toppings', 'ingredients', 'held_orders', 'sales', 'expenses', 'stock_moves'];

function freshDb() {
  const { products, toppings, ingredients } = sampleCatalog();
  return {
    settings: {}, products, toppings, ingredients,
    held_orders: [], sales: [], expenses: [], stock_moves: [], seq: { sale: 0 },
  };
}

function loadDb() {
  try {
    const db = JSON.parse(localStorage.getItem(DEMO_KEY));
    if (db && Array.isArray(db.products)) {
      TABLES.forEach((t) => { if (!Array.isArray(db[t])) db[t] = []; });
      db.settings = db.settings || {};
      db.seq = db.seq || { sale: db.sales.reduce((a, s) => Math.max(a, Number(s.no) || 0), 0) };
      return db;
    }
  } catch { /* data rusak → mulai baru */ }
  return freshDb();
}

const clone = (x) => JSON.parse(JSON.stringify(x));
const bySort = (a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0);
const desc = (key) => (a, b) => (a[key] < b[key] ? 1 : a[key] > b[key] ? -1 : 0);

/** Nomor antrian harian: A01…A99, B01…, dst. */
function queueLabel(n) {
  return String.fromCharCode(65 + Math.floor((n - 1) / 99)) + pad(((n - 1) % 99) + 1);
}

export function createDemoBackend(emit) {
  let db = loadDb();

  function commit(...tables) {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(db));
    } catch {
      throw new Error('Penyimpanan browser penuh. Hapus gambar besar atau reset data demo.');
    }
    tables.forEach((t) => emit(t));
  }

  function table(name) {
    if (!TABLES.includes(name)) throw new Error('Tabel tidak dikenal: ' + name);
    return db[name];
  }

  function applyMoves(moves, reason, note = '', saleId = null) {
    const ts = new Date().toISOString();
    for (const m of moves) {
      const qty = Number(m.qty) || 0;
      if (!qty) continue;
      const target = m.ingredient_id
        ? db.ingredients.find((i) => i.id === m.ingredient_id)
        : db.products.find((p) => p.id === m.product_id);
      if (target) target.stock = Math.round((Number(target.stock) + qty) * 1000) / 1000;
      db.stock_moves.push({
        id: uid(), ts, product_id: m.product_id || null, ingredient_id: m.ingredient_id || null,
        qty, reason, note, sale_id: saleId,
      });
    }
  }

  function nextQueue(ts) {
    const day = isoDay(ts);
    return queueLabel(db.sales.filter((s) => isoDay(s.ts) === day).length + 1);
  }

  return {
    mode: 'demo',
    getUser: async () => ({ id: 'demo', email: 'demo@perangkat-ini' }),
    onAuthChange: () => () => {},
    signIn: async () => {},
    signOut: async () => { throw new Error('Mode demo tidak memakai akun'); },

    loadCatalog: async () => clone({
      settings: db.settings,
      products: [...db.products].sort(bySort),
      toppings: [...db.toppings].sort(bySort),
      ingredients: [...db.ingredients].sort((a, b) => a.name.localeCompare(b.name, 'id')),
      held: [...db.held_orders].sort((a, b) => (a.created_at < b.created_at ? -1 : 1)),
    }),

    saveSetting: async (key, value) => {
      db.settings = { ...db.settings, [key]: clone(value) };
      commit('settings');
    },

    upsert: async (name, row) => {
      const rows = table(name);
      const i = row.id ? rows.findIndex((r) => r.id === row.id) : -1;
      let saved;
      if (i >= 0) {
        saved = { ...rows[i], ...clone(row) };
        rows[i] = saved;
      } else {
        saved = { id: row.id || uid(), created_at: new Date().toISOString(), ...clone(row) };
        rows.push(saved);
      }
      commit(name);
      return clone(saved);
    },

    remove: async (name, id) => {
      db[name] = table(name).filter((r) => r.id !== id);
      commit(name);
    },

    listSales: async (from, to) => clone(db.sales
      .filter((s) => { const t = new Date(s.ts); return t >= from && t < to; })
      .sort(desc('ts'))),

    createSale: async (sale, moves) => {
      const ts = new Date();
      db.seq.sale += 1;
      const row = { ...clone(sale), id: uid(), no: db.seq.sale, queue: nextQueue(ts), ts: ts.toISOString(), status: 'ok' };
      applyMoves(moves, 'sale', '', row.id);
      db.sales.push(row);
      commit('sales', 'stock_moves', 'products', 'ingredients');
      return clone(row);
    },

    updateSale: async (id, changes) => {
      const sale = db.sales.find((s) => s.id === id);
      if (!sale) throw new Error('Transaksi tidak ditemukan');
      Object.assign(sale, clone(changes));
      commit('sales');
      return clone(sale);
    },

    refundSale: async (id, reason) => {
      const sale = db.sales.find((s) => s.id === id);
      if (!sale) throw new Error('Transaksi tidak ditemukan');
      if (sale.status === 'refund') throw new Error('Transaksi sudah di-refund');
      sale.status = 'refund';
      sale.refund_ts = new Date().toISOString();
      sale.refund_reason = reason || '';
      const back = db.stock_moves.filter((m) => m.sale_id === id && m.reason === 'sale')
        .map((m) => ({ product_id: m.product_id, ingredient_id: m.ingredient_id, qty: -Number(m.qty) }));
      applyMoves(back, 'refund', reason || '', id);
      commit('sales', 'stock_moves', 'products', 'ingredients');
      return clone(sale);
    },

    listExpenses: async (from, to) => clone(db.expenses
      .filter((e) => e.date >= from && e.date < to)
      .sort((a, b) => (a.date === b.date ? desc('created_at')(a, b) : desc('date')(a, b)))),

    listStockMoves: async (limit = 150) => clone([...db.stock_moves].sort(desc('ts')).slice(0, limit)),

    adjustStock: async (moves, reason, note) => {
      applyMoves(moves, reason, note);
      commit('stock_moves', 'products', 'ingredients');
    },

    sendReport: async () => {
      throw new Error('Kirim WhatsApp hanya tersedia saat tersambung ke Supabase.');
    },

    seedCatalog: async (catalog) => {
      db.ingredients.push(...catalog.ingredients);
      db.products.push(...catalog.products);
      db.toppings.push(...catalog.toppings);
      commit('ingredients', 'products', 'toppings');
    },

    /** build() → daftar transaksi tanpa id/no/antrian; dinomori urut waktu. */
    seedDemoSales: async (build) => {
      const sales = build().sort((a, b) => (a.ts < b.ts ? -1 : 1));
      for (const s of sales) {
        db.seq.sale += 1;
        db.sales.push({ ...s, id: uid(), no: db.seq.sale, queue: nextQueue(s.ts) });
      }
      commit('sales');
    },

    startSync: () => {
      window.addEventListener('storage', (e) => {
        if (e.key !== DEMO_KEY) return;
        db = loadDb();
        ['settings', ...TABLES].forEach((t) => emit(t));
      });
    },
  };
}
