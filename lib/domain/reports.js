/*
 * PERUBAHAN:
 * - salesCsv() ditulis ulang: judul di baris pertama, info periode, tabel, baris TOTAL.
 * - Pemisah kolom ";" supaya Excel berbahasa Indonesia langsung membaginya per kolom.
 */
/**
 * Periode laporan & ringkasan penjualan (murni).
 */
import { DAY, isoDay, parseDay, dateLabel, shortDate, monthLabel } from '../core/format';
import { itemUnit } from './cart';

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
    discount: sum(ok, (s) => s.discount),
    byChannel: [...byChannel].map(([id, amount]) => ({ id, amount, count: chCount.get(id) })),
    byMethod: [...byMethod].map(([id, amount]) => ({ id, amount, count: mCount.get(id) })),
    products: [...products.values()].sort((a, b) => b.revenue - a.revenue),
    levels, tipes,
    toppings: [...toppings].sort((a, b) => b[1] - a[1]),
    expenseByCat: [...expenseByCat].sort((a, b) => b[1] - a[1]),
    daily: [...daily].map(([date, v]) => ({ date, ...v })),
  };
}

/* ---------- ekspor CSV ---------- */
/*
 * Pemisah ";" dipakai karena Excel berbahasa Indonesia memakai ";" sebagai
 * pemisah daftar: file langsung terbuka sebagai tabel per kolom.
 * Google Sheets mendeteksinya otomatis. BOM di awal agar huruf non-ASCII terbaca.
 */
const CSV_SEP = ';';
const CSV_BOM = '﻿';
const csvCell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
const toCsv = (rows) => CSV_BOM + rows.map((r) => r.map(csvCell).join(CSV_SEP)).join('\r\n');

const SALES_COLUMNS = ['No', 'Tanggal', 'Jam', 'Antrian', 'Saluran', 'Tipe', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'Total', 'Status', 'Item'];

/**
 * CSV transaksi berbentuk tabel: judul, info periode, header kolom, data, lalu baris total.
 * meta: { title, period, printedAt: Date }
 */
export function salesCsv(sales, labels, meta) {
  const sorted = [...sales].sort((a, b) => new Date(a.ts) - new Date(b.ts));
  const ok = sorted.filter((s) => s.status === 'ok');
  const sum = (f) => ok.reduce((a, s) => a + (Number(s[f]) || 0), 0);
  const printed = meta.printedAt || new Date();
  const blankCols = (n) => Array(n).fill('');

  const dataRows = sorted.map((s) => {
    const d = new Date(s.ts);
    return [
      labels.no(s), isoDay(d), d.toTimeString().slice(0, 5), s.queue, labels.channel(s.channel), labels.orderType(s.order_type),
      s.customer, labels.method(s.method), s.subtotal, s.discount, s.total, s.status === 'ok' ? 'Lunas' : 'Refund',
      (s.items || []).map((i) => `${i.qty}x ${i.name}`).join(' | '),
    ];
  });

  return toCsv([
    [meta.title],
    ['Periode', meta.period],
    ['Dibuat', `${dateLabel(printed)} ${printed.toTimeString().slice(0, 5)}`],
    ['Jumlah transaksi', `${ok.length} lunas · ${sorted.length - ok.length} refund`],
    [],
    SALES_COLUMNS,
    ...dataRows,
    [],
    ['TOTAL (lunas)', ...blankCols(7), sum('subtotal'), sum('discount'), sum('total'), '', ''],
  ]);
}
