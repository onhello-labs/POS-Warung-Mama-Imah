/*
 * PERUBAHAN:
 * - Menambah updateSale().
 * - PERLU DIJALANKAN MANUAL di Supabase: kolom sales.kitchen, dan create_sale harus menyimpannya
 * - (lihat skema di komentar bawah).
 */
/**
 * Backend ONLINE (Supabase): data tersinkron antar perangkat.
 *
 * Skema yang diharapkan (schema public):
 *   tabel  settings(key text pk, value jsonb), products, toppings, ingredients,
 *          held_orders, sales, expenses, stock_moves   — kolom id uuid
 *          products.image text (foto produk, data URL):
 *            alter table products add column if not exists image text;
 *          sales.kitchen text (status dapur: 'proses' | 'selesai'):
 *            alter table sales add column if not exists kitchen text;
 *            (create_sale juga harus menyimpan p_sale->>'kitchen')
 *   rpc    create_sale(p_sale jsonb, p_moves jsonb) → sales row
 *          refund_sale(p_id uuid, p_reason text)
 *          adjust_stock(p_moves jsonb, p_reason text, p_note text)
 *   edge   send-report  body { kind: 'daily' | 'weekly' | 'monthly' }
 *   realtime diaktifkan untuk tabel-tabel di atas.
 */
import { createClient } from '@supabase/supabase-js';

export function createSupabaseBackend(config, emit) {
  const sb = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);

  const q = async (promise) => {
    const { data, error } = await promise;
    if (error) throw error;
    return data;
  };

  return {
    mode: 'cloud',

    getUser: async () => {
      const { data } = await sb.auth.getSession();
      return (data.session && data.session.user) || null;
    },
    onAuthChange: (cb) => {
      const { data } = sb.auth.onAuthStateChange((_event, session) => cb((session && session.user) || null));
      return () => data.subscription.unsubscribe();
    },
    signIn: async (email, password) => {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    signOut: async () => {
      const { error } = await sb.auth.signOut();
      if (error) throw error;
    },

    loadCatalog: async () => {
      const [settingRows, products, toppings, ingredients, held] = await Promise.all([
        q(sb.from('settings').select('key, value')),
        q(sb.from('products').select('*').order('sort')),
        q(sb.from('toppings').select('*').order('sort')),
        q(sb.from('ingredients').select('*').order('name')),
        q(sb.from('held_orders').select('*').order('created_at')),
      ]);
      const settings = Object.fromEntries((settingRows || []).map((r) => [r.key, r.value]));
      return { settings, products, toppings, ingredients, held };
    },

    saveSetting: (key, value) => q(sb.from('settings').upsert({ key, value })),

    upsert: (table, row) => q(sb.from(table).upsert(row).select().single()),

    remove: (table, id) => q(sb.from(table).delete().eq('id', id)),

    listSales: (from, to) => q(sb.from('sales').select('*')
      .gte('ts', from.toISOString()).lt('ts', to.toISOString())
      .order('ts', { ascending: false })),

    createSale: (sale, moves) => q(sb.rpc('create_sale', { p_sale: sale, p_moves: moves })),

    updateSale: (id, changes) => q(sb.from('sales').update(changes).eq('id', id).select().single()),

    refundSale: (id, reason) => q(sb.rpc('refund_sale', { p_id: id, p_reason: reason })),

    listExpenses: (from, to) => q(sb.from('expenses').select('*')
      .gte('date', from).lt('date', to)
      .order('date', { ascending: false }).order('created_at', { ascending: false })),

    listStockMoves: (limit = 150) => q(sb.from('stock_moves').select('*').order('ts', { ascending: false }).limit(limit)),

    adjustStock: (moves, reason, note) => q(sb.rpc('adjust_stock', { p_moves: moves, p_reason: reason, p_note: note })),

    sendReport: async (kind) => {
      const { error } = await sb.functions.invoke('send-report', { body: { kind } });
      if (error) throw error;
    },

    seedCatalog: async ({ ingredients, products, toppings }) => {
      await q(sb.from('ingredients').insert(ingredients));
      await q(sb.from('products').insert(products));
      await q(sb.from('toppings').insert(toppings));
    },

    startSync: () => {
      sb.channel('pos-sync')
        .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => emit(payload.table))
        .subscribe();
    },
  };
}
