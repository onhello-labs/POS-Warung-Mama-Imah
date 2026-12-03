/** Layar LAPORAN: harian / mingguan / bulanan, laba bersih, kirim ke WhatsApp. */
import { getState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, rp, qtyFmt, isoDay, shortDate, errMsg, parseDay, HARI } from '../../core/format.js';
import { LEVELS, orderTypeLabel, payLabel } from '../../domain/defaults.js';
import { periodRange, shiftAnchor, summarize, salesCsv } from '../../domain/reports.js';
import { lowIngredients } from '../../domain/inventory.js';
import { api, onTableChange } from '../../data/repo.js';
import { pageHead, segmented } from '../components.js';
import { icon } from '../icons.js';
import { toast } from '../feedback.js';
import { invoiceNo, channelLabel } from '../receipt.js';
import { downloadText } from '../../features/download.js';

const MODES = [{ id: 'day', label: 'Harian' }, { id: 'week', label: 'Mingguan' }, { id: 'month', label: 'Bulanan' }];
const WA_MODE = { day: 'daily', week: 'weekly', month: 'monthly' };
const WA_LABEL = { day: 'hari ini', week: 'minggu ini', month: 'bulan ini' };

export async function loadLap() {
  const { mode, date } = getState().lap;
  const r = periodRange(mode, date);
  patch('lap', { loading: true });
  try {
    const [sales, expenses] = await Promise.all([
      api().listSales(r.from, r.to),
      api().listExpenses(r.days[0], isoDay(r.to)),
    ]);
    patch('lap', { sales, expenses, loading: false });
  } catch (e) {
    patch('lap', { loading: false });
    toast('Gagal memuat laporan: ' + errMsg(e));
  }
}
const reloadIfVisible = () => { if (getState().screen === 'lap') loadLap(); };
onTableChange('sales', reloadIfVisible);
onTableChange('expenses', reloadIfVisible);

register({
  'lap.mode': (d) => { patch('lap', { mode: d.v }); loadLap(); },
  'lap.date': (el) => { if (el.value) { patch('lap', { date: el.value.length === 7 ? el.value + '-01' : el.value }); loadLap(); } },
  'lap.shift': (d) => { patch('lap', (l) => ({ date: shiftAnchor(l.mode, l.date, Number(d.v)) })); loadLap(); },
  'lap.now': () => { patch('lap', { date: isoDay() }); loadLap(); },
  'lap.csv': () => {
    const s = getState();
    const r = periodRange(s.lap.mode, s.lap.date);
    const ch = s.data.settings.channels;
    const csv = salesCsv(s.lap.sales, { no: invoiceNo, channel: (id) => channelLabel(ch, id), orderType: orderTypeLabel, method: payLabel });
    downloadText(`laporan-${s.lap.mode}-${r.days[0]}.csv`, csv, 'text/csv');
  },
  'lap.wa': async () => {
    const mode = getState().lap.mode;
    patch('lap', { sending: true });
    try {
      await api().sendReport(WA_MODE[mode]);
      toast(`Laporan ${WA_LABEL[mode]} terkirim ke WhatsApp`);
    } catch (e) {
      toast('Gagal kirim WA: ' + errMsg(e), 5000);
    } finally {
      patch('lap', { sending: false });
    }
  },
});

/* ---------- tampilan ---------- */
const stat = (label, value, sub, cls = '') =>
  `<div class="card stat"><div class="muted small b">${label}</div><div class="stat-val ${cls}">${value}</div><div class="muted xsmall">${sub}</div></div>`;

const barRow = (label, amount, max, sub, color = 'var(--navy)') =>
  `<div class="bar-row"><div class="bar-label">${esc(label)}</div>
    <div class="bar"><div style="width:${max ? Math.max(3, Math.round((amount / max) * 100)) : 0}%;background:${color}"></div></div>
    <div class="bar-sub muted">${sub}</div><div class="bar-val">${rp(amount)}</div></div>`;

function dailyChart(daily, mode) {
  if (mode === 'day' || !daily.length) return '';
  const max = Math.max(1, ...daily.map((d) => Math.max(d.sales, d.expense)));
  return `<div class="card pad span-all"><div class="card-head"><h2>Penjualan vs Pengeluaran per Hari</h2>
      <span class="legend"><i class="lg-sales"></i>Penjualan <i class="lg-exp"></i>Pengeluaran</span></div>
    <div class="chart ${mode === 'month' ? 'chart-month' : ''}">${daily.map((d) => {
      const dt = parseDay(d.date);
      return `<div class="chart-col" title="${shortDate(dt)}: penjualan ${rp(d.sales)}, pengeluaran ${rp(d.expense)}">
        <div class="chart-bars"><div class="cb-sales" style="height:${(d.sales / max) * 100}%"></div><div class="cb-exp" style="height:${(d.expense / max) * 100}%"></div></div>
        <div class="chart-x">${mode === 'week' ? HARI[dt.getDay()].slice(0, 3) : dt.getDate()}</div></div>`;
    }).join('')}</div></div>`;
}

export function viewLap(s) {
  const { mode, date, sales, expenses, loading, sending } = s.lap;
  const r = periodRange(mode, date);
  const sum = summarize({ sales, expenses, days: r.days });
  const channels = s.data.settings.channels;
  const isCurrent = r.days.includes(isoDay());
  const low = lowIngredients(s.data.ingredients);

  const picker = mode === 'month'
    ? `<input type="month" class="field" data-ch="lap.date" value="${esc(date.slice(0, 7))}" aria-label="Bulan">`
    : `<input type="date" class="field" data-ch="lap.date" value="${esc(date)}" aria-label="Tanggal">`;

  const maxCh = Math.max(0, ...sum.byChannel.map((x) => x.amount));
  const maxM = Math.max(0, ...sum.byMethod.map((x) => x.amount));
  const top = sum.products.slice(0, 8);
  const maxP = top.length ? top[0].revenue : 0;
  const maxE = sum.expenseByCat.length ? sum.expenseByCat[0][1] : 0;

  return `<div class="page scroll" data-sk="lap">
    ${pageHead('Laporan Penjualan', `${esc(s.data.settings.biz.name)} · ${esc(r.label)}${loading ? ' · memuat…' : ''}`,
      `<div class="row-gap wrap">
        <button class="btn" data-a="lap.csv" ${sales.length ? '' : 'disabled'}>${icon.dl()}CSV</button>
        <button class="btn btn-wa" data-a="lap.wa" ${sending ? 'disabled' : ''} title="Kirim laporan ${WA_LABEL[mode]} ke nomor WA owner">${icon.wa()}${sending ? 'Mengirim…' : 'Kirim WA'}</button>
      </div>`)}
    <div class="toolbar">
      ${segmented(MODES, mode, 'lap.mode')}
      <div class="row-gap">
        <button class="btn btn-icon" aria-label="Sebelumnya" data-a="lap.shift" data-v="-1">${icon.left()}</button>
        ${picker}
        <button class="btn btn-icon" aria-label="Berikutnya" data-a="lap.shift" data-v="1">${icon.right()}</button>
        ${isCurrent ? '' : '<button class="btn" data-a="lap.now">Sekarang</button>'}
      </div>
    </div>
    <div class="stats">
      ${stat('Penjualan Bersih', rp(sum.net), `${sum.okCount} transaksi lunas`)}
      ${stat('Pengeluaran', rp(sum.expense), `${expenses.length} catatan`, 'text-warn')}
      ${stat('Laba Bersih', rp(sum.profit), 'penjualan − pengeluaran', sum.profit >= 0 ? 'text-ok' : 'text-danger')}
      ${stat('Rata-rata / Transaksi', rp(sum.avg), `diskon ${rp(sum.discount)} · ongkir ${rp(sum.ongkir)}`)}
      ${stat('Refund', sum.refund ? '-' + rp(sum.refund) : 'Rp0', `${sum.refundCount} transaksi`, sum.refund ? 'text-danger' : '')}
    </div>
    <div class="grid-cards">
      ${dailyChart(sum.daily, mode)}
      <div class="card pad span-2"><div class="card-head"><h2>Menu Terlaris</h2><span class="muted xsmall">Qty · Omzet</span></div>
        ${top.length ? top.map((p) => barRow(p.name, p.revenue, maxP, p.qty + 'x', p.variant ? 'var(--orange)' : 'var(--blue)')).join('') : '<div class="muted small">Belum ada penjualan di periode ini.</div>'}</div>
      <div class="card pad"><div class="card-head"><h2>Per Saluran</h2></div>
        ${sum.byChannel.length ? sum.byChannel.map((x) => barRow(channelLabel(channels, x.id), x.amount, maxCh, x.count + ' trx')).join('') : '<div class="muted small">Belum ada data.</div>'}
        <div class="card-head mt"><h2>Metode Bayar</h2></div>
        ${sum.byMethod.length ? sum.byMethod.map((x) => barRow(payLabel(x.id), x.amount, maxM, x.count + ' trx')).join('') : '<div class="muted small">Belum ada data.</div>'}</div>
      <div class="card pad"><div class="card-head"><h2>Pengeluaran per Kategori</h2></div>
        ${sum.expenseByCat.length ? sum.expenseByCat.map(([c, a]) => barRow(c, a, maxE, '', 'var(--warn)')).join('') : '<div class="muted small">Belum ada pengeluaran.</div>'}</div>
      <div class="card pad"><div class="card-head"><h2>Level Pedas</h2><span class="muted xsmall">porsi</span></div>
        <div class="tiles">${LEVELS.map((l) => `<div class="tile" style="background:${l.bg};color:${l.fg}"><b>${sum.levels.get(l.id) || 0}</b><span>${l.label}</span></div>`).join('')}</div></div>
      <div class="card pad"><div class="card-head"><h2>Tipe Seblak</h2><span class="muted xsmall">porsi</span></div>
        <div class="tiles">${s.data.settings.tipes.map((t) => `<div class="tile tile-blue"><b>${sum.tipes.get(t) || 0}</b><span>${esc(t)}</span></div>`).join('')}</div></div>
      <div class="card pad"><div class="card-head"><h2>Topping Terlaris</h2></div>
        ${sum.toppings.length ? sum.toppings.slice(0, 6).map(([n, q]) => `<div class="row-between small"><span class="b">${esc(n)}</span><span class="muted">${q} porsi</span></div>`).join('') : '<div class="muted small">Belum ada data.</div>'}</div>
      <div class="card pad ${low.length ? 'card-warn' : ''}"><div class="card-head"><h2>Stok Bahan Menipis</h2></div>
        ${low.length ? low.map((i) => `<div class="row-between small"><span class="b">${esc(i.name)}</span><span class="text-danger">${qtyFmt(i.stock)} ${esc(i.unit)}</span></div>`).join('') : '<div class="muted small">Semua bahan aman.</div>'}</div>
    </div>
  </div>`;
}
