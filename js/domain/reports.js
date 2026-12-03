/**
 * Periode laporan & ringkasan penjualan (murni).
 */
import { DAY, isoDay, parseDay, dateLabel, shortDate, monthLabel } from '../core/format.js';
import { itemUnit } from './cart.js';

/**
 * Rentang waktu laporan.
 * mode: 'day' | 'week' (Senin–Minggu) | 'month'; anchor: "YYYY-MM-DD"
 * Hasil: { from: Date, to: Date (eksklusif), label, days: ["YYYY-MM-DD", …] }
 */
export function periodRange(mode, anchor) {
  const a = parseDay(anchor);
  let from, to, label;
  if (mode === 'week') {
    const dow = (a.getDay() + 6) % 7;
    from = new Date(a.getFullYear(), a.getMonth(), a.getDate() - dow);
    to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
    label = `${shortDate(from)} – ${dateLabel(new Date(to.getTime() - DAY))}`;
  } else if (mode === 'month') {
    from = new Date(a.getFullYear(), a.getMonth(), 1);
    to = new Date(a.getFullYear(), a.getMonth() + 1, 1);
    label = monthLabel(from);
  } else {
    from = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    to = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1);
    label = dateLabel(from);
  }
  const days = [];
  for (let d = new Date(from); d < to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(isoDay(d));
  return { from, to, label, days };
}

/** Geser anchor ke periode sebelum/sesudahnya. */
export function shiftAnchor(mode, anchor, dir) {
  const a = parseDay(anchor);
  if (mode === 'week') a.setDate(a.getDate() + 7 * dir);
  else if (mode === 'month') a.setMonth(a.getMonth() + dir, 1);
  else a.setDate(a.getDate() + dir);
  return isoDay(a);
}

const inc = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by);

/** Ringkasan lengkap untuk halaman Laporan. */
export function summarize({ sales, expenses, days = [] }) {
  const ok = sales.filter((s) => s.status === 'ok');
  const refunded = sales.filter((s) => s.status === 'refund');
  const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);

  const net = sum(ok, (s) => s.total);
  const refund = sum(refunded, (s) => s.total);
  const expense = sum(expenses, (e) => e.amount);

  const byChannel = new Map(), byMethod = new Map(), chCount = new Map(), mCount = new Map();
  const products = new Map(), levels = new Map(), tipes = new Map(), toppings = new Map();
  const daily = new Map(days.map((d) => [d, { sales: 0, expense: 0 }]));
  const expenseByCat = new Map();

  for (const s of ok) {
    inc(byChannel, s.channel, Number(s.total)); inc(chCount, s.channel);
    inc(byMethod, s.method, Number(s.total)); inc(mCount, s.method);
    const d = isoDay(s.ts);
    if (daily.has(d)) daily.get(d).sales += Number(s.total);
    for (const it of s.items || []) {
      const p = products.get(it.name) || { name: it.name, qty: 0, revenue: 0, variant: !!it.level };
      p.qty += Number(it.qty);
      p.revenue += itemUnit(it) * Number(it.qty);
      products.set(it.name, p);
      if (it.level) { inc(levels, it.level, Number(it.qty)); if (it.tipe) inc(tipes, it.tipe, Number(it.qty)); }
      for (const t of it.tops || []) inc(toppings, t.name, Number(it.qty));
    }
  }
  for (const e of expenses) {
    inc(expenseByCat, e.category, Number(e.amount));
    if (daily.has(e.date)) daily.get(e.date).expense += Number(e.amount);
  }

  return {
    count: sales.length, okCount: ok.length, refundCount: refunded.length,
    net, refund, gross: net + refund, expense, profit: net - expense,
    avg: ok.length ? net / ok.length : 0,
    discount: sum(ok, (s) => s.discount), ongkir: sum(ok, (s) => s.ongkir),
    byChannel: [...byChannel].map(([id, amount]) => ({ id, amount, count: chCount.get(id) })),
    byMethod: [...byMethod].map(([id, amount]) => ({ id, amount, count: mCount.get(id) })),
    products: [...products.values()].sort((a, b) => b.revenue - a.revenue),
    levels, tipes,
    toppings: [...toppings].sort((a, b) => b[1] - a[1]),
    expenseByCat: [...expenseByCat].sort((a, b) => b[1] - a[1]),
    daily: [...daily].map(([date, v]) => ({ date, ...v })),
  };
}

/** CSV transaksi (dibuka rapi di Excel/Google Sheets). */
export function salesCsv(sales, labels) {
  const rows = [['No', 'Tanggal', 'Jam', 'Antrian', 'Saluran', 'Tipe', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'Ongkir', 'Total', 'Status', 'Item']];
  for (const s of [...sales].sort((a, b) => new Date(a.ts) - new Date(b.ts))) {
    const d = new Date(s.ts);
    rows.push([
      labels.no(s), isoDay(d), d.toTimeString().slice(0, 5), s.queue, labels.channel(s.channel), labels.orderType(s.order_type),
      s.customer, labels.method(s.method), s.subtotal, s.discount, s.ongkir, s.total, s.status === 'ok' ? 'Lunas' : 'Refund',
      (s.items || []).map((i) => `${i.qty}x ${i.name}`).join(' | '),
    ]);
  }
  return '﻿' + rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
}
