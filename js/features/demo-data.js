/**
 * Data transaksi & pengeluaran contoh (khusus MODE DEMO) untuk mencoba laporan.
 */
import { DAY, isoDay } from '../core/format.js';
import { LEVELS, EXPENSE_CATEGORIES } from '../domain/defaults.js';
import { priceOf } from '../domain/cart.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export async function buildDemoSales(api, data) {
  if (!api.seedDemoSales) throw new Error('Hanya tersedia di mode demo');
  const variants = data.products.filter((p) => p.kind === 'variant' && p.active);
  const simples = data.products.filter((p) => p.kind === 'simple' && p.active);
  const channels = data.settings.channels.filter((c) => c.active).map((c) => c.id);
  const today = new Date(); today.setHours(0, 0, 0, 0);

  await api.seedDemoSales(() => {
    const sales = [];
    for (let k = 0; k < 60; k++) {
      const day = rand(0, 29);
      const ts = new Date(today.getTime() - day * DAY + rand(10, 21) * 3600_000 + rand(0, 59) * 60_000);
      if (ts > new Date()) continue;
      const channel = Math.random() < 0.7 ? 'warung' : pick(channels);
      const items = [];
      for (let i = 0; i < rand(1, 2) && variants.length; i++) {
        const p = pick(variants);
        const pool = p.custom ? data.toppings : data.toppings.filter((t) => t.popular);
        const tops = Array.from({ length: p.custom ? rand(2, 4) : rand(0, 1) }, () => pick(pool)).filter(Boolean)
          .map((t) => ({ id: t.id, name: t.name, price: priceOf(t, channel) }));
        const lvl = pick(LEVELS);
        items.push({ pid: p.id, name: p.name, price: priceOf(p, channel), qty: rand(1, 2), custom: p.custom, level: lvl.id, level_label: lvl.label, tipe: pick(data.settings.tipes), tops, note: '' });
      }
      if (simples.length && Math.random() < 0.8) {
        const p = pick(simples);
        items.push({ pid: p.id, name: p.name, price: priceOf(p, channel), qty: rand(1, 2), tops: [] });
      }
      const total = items.reduce((a, i) => a + (i.price + i.tops.reduce((x, t) => x + t.price, 0)) * i.qty, 0);
      const method = channel !== 'warung' ? 'ojol' : pick(['cash', 'cash', 'cash', 'qris', 'qris', 'tf']);
      const paid = method === 'cash' ? Math.ceil(total / 10000) * 10000 : total;
      sales.push({
        ts: ts.toISOString(), channel, order_type: channel === 'warung' ? pick(['dine', 'dine', 'take', 'deliv']) : 'take',
        customer: pick(['', '', 'Rina', 'Meja 2', 'Dimas', 'Sari', 'Budi']), method, items, subtotal: total, discount: 0, disc_label: '',
        ongkir: 0, total, paid, change: paid - total, kasir: data.settings.biz.kasir, status: Math.random() < 0.04 ? 'refund' : 'ok',
      });
    }
    return sales;
  });

  for (let d = 0; d < 30; d += rand(1, 3)) {
    const date = isoDay(new Date(today.getTime() - d * DAY));
    const category = pick(EXPENSE_CATEGORIES.slice(0, 3));
    await api.upsert('expenses', { date, category, amount: rand(5, 40) * 5000, note: category === 'Belanja bahan' ? 'belanja pasar' : '' });
  }
}
