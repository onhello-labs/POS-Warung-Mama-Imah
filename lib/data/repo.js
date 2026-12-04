/*
 * PERUBAHAN:
 * - Kontrak backend ditambah updateSale(id, changes).
 */
/**
 * Repositori data: memilih backend (demo/localStorage atau Supabase),
 * memuat katalog ke state, dan menyiarkan perubahan tabel (realtime).
 *
 * Kontrak backend:
 *   mode, getUser(), onAuthChange(cb), signIn(email, pw), signOut()
 *   loadCatalog() → { settings, products, toppings, ingredients, held }
 *   saveSetting(key, value), upsert(table, row) → row, remove(table, id)
 *   listSales(from: Date, to: Date), createSale(sale, moves) → sale, updateSale(id, changes), refundSale(id, reason)
 *   listExpenses(fromDay, toDayExclusive), listStockMoves(limit), adjustStock(moves, reason, note)
 *   sendReport('daily'|'weekly'|'monthly'), seedCatalog(catalog), [seedDemoSales(build)], startSync()
 */
import { setState } from '../core/store';
import { withDefaults } from '../domain/defaults';

const CATALOG_TABLES = new Set(['settings', 'products', 'toppings', 'ingredients', 'held_orders']);

let backend = null;
const tableListeners = new Map();

export function api() {
  if (!backend) throw new Error('Data belum siap');
  return backend;
}

export async function initBackend(config) {
  if (config.SUPABASE_URL && config.SUPABASE_ANON_KEY) {
    const { createSupabaseBackend } = await import('./supabase-backend');
    backend = createSupabaseBackend(config, emitTableChange);
  } else {
    const { createDemoBackend } = await import('./demo-backend');
    backend = createDemoBackend(emitTableChange);
  }
  return backend;
}

/** Daftarkan pendengar perubahan tabel. Mengembalikan fungsi untuk berhenti. */
export function onTableChange(table, fn) {
  if (!tableListeners.has(table)) tableListeners.set(table, new Set());
  tableListeners.get(table).add(fn);
  return () => tableListeners.get(table).delete(fn);
}

let reloadTimer = null;
function emitTableChange(table) {
  (tableListeners.get(table) || []).forEach((fn) => {
    try { fn(); } catch (e) { console.error(e); }
  });
  if (CATALOG_TABLES.has(table)) {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => reloadCatalog().catch((e) => console.error(e)), 300);
  }
}

export async function reloadCatalog() {
  const d = await api().loadCatalog();
  setState((s) => ({
    data: {
      ...s.data,
      settings: withDefaults(d.settings || {}),
      products: d.products || [],
      toppings: d.toppings || [],
      ingredients: d.ingredients || [],
      held: d.held || [],
    },
  }));
}

let syncing = false;
export function startSync() {
  if (syncing) return;
  syncing = true;
  window.addEventListener('online', () => setState({ online: true }));
  window.addEventListener('offline', () => setState({ online: false }));
  if (backend.startSync) backend.startSync();
}

/** Simpan satu bagian pengaturan (biz, channels, tipes, report) dan perbarui state. */
export async function saveSetting(key, value) {
  await api().saveSetting(key, value);
  setState((s) => ({ data: { ...s.data, settings: { ...s.data.settings, [key]: value } } }));
}
