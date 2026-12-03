/** Layar RIWAYAT TRANSAKSI: daftar per tanggal, struk, refund, cetak ulang. */
import { getState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, rp, isoDay, parseDay, dateLabel, timeLabel, errMsg } from '../../core/format.js';
import { payLabel } from '../../domain/defaults.js';
import { shiftAnchor } from '../../domain/reports.js';
import { api, onTableChange, reloadCatalog } from '../../data/repo.js';
import { pageHead, empty } from '../components.js';
import { icon } from '../icons.js';
import { toast, confirmDialog } from '../feedback.js';
import { receiptHTML, invoiceNo, channelLabel } from '../receipt.js';
import { printReceipt } from '../../features/print.js';

export async function loadTrx() {
  const { date } = getState().trx;
  patch('trx', { loading: true });
  try {
    const from = parseDay(date);
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
    const list = await api().listSales(from, to);
    const sel = getState().trx.sel;
    patch('trx', { list, loading: false, sel: list.some((x) => x.id === sel) ? sel : (list[0] || {}).id || null });
  } catch (e) {
    patch('trx', { loading: false });
    toast('Gagal memuat transaksi: ' + errMsg(e));
  }
}

onTableChange('sales', () => { if (getState().screen === 'trx') loadTrx(); });

register({
  'trx.search': (v) => patch('trx', { q: v }),
  'trx.date': (el) => { if (el.value) { patch('trx', { date: el.value }); loadTrx(); } },
  'trx.shift': (d) => { patch('trx', (t) => ({ date: shiftAnchor('day', t.date, Number(d.v)) })); loadTrx(); },
  'trx.today': () => { patch('trx', { date: isoDay() }); loadTrx(); },
  'trx.select': (d) => patch('trx', { sel: d.id }),
  'trx.print': async () => {
    const s = getState();
    const sale = s.trx.list.find((x) => x.id === s.trx.sel);
    if (sale) await printReceipt(s.data.settings.biz, sale, s.data.settings.channels);
  },
  'trx.refund': async () => {
    const s = getState();
    const sale = s.trx.list.find((x) => x.id === s.trx.sel);
    if (!sale) return;
    const { ok, text } = await confirmDialog({
      title: `Refund ${invoiceNo(sale)}?`,
      text: `Uang ${rp(sale.total)} dikembalikan ke pelanggan dan stok yang terpakai dikembalikan. Tindakan ini tidak bisa dibatalkan.`,
      ok: 'Ya, Refund', danger: true, input: { placeholder: 'Alasan refund (opsional), mis. salah input' },
    });
    if (!ok) return;
    try {
      await api().refundSale(sale.id, text.trim());
      toast(`Transaksi ${invoiceNo(sale)} di-refund`);
      await Promise.all([loadTrx(), reloadCatalog()]);
    } catch (e) {
      toast('Refund gagal: ' + errMsg(e));
    }
  },
});

export function viewTrx(s) {
  const { q, list, sel, date, loading } = s.trx;
  const query = q.trim().toLowerCase();
  const channels = s.data.settings.channels;
  const rows = list.filter((t) => !query || invoiceNo(t).toLowerCase().includes(query) || (t.customer || '').toLowerCase().includes(query) || t.queue.toLowerCase() === query);
  const okSum = list.filter((t) => t.status === 'ok').reduce((a, t) => a + Number(t.total), 0);
  const selected = list.find((t) => t.id === sel);
  const isToday = date === isoDay();

  return `<div class="split">
  <section class="side-list">
    <div class="side-head">
      ${pageHead('Riwayat Transaksi')}
      <div class="row-gap">
        <button class="btn btn-icon" aria-label="Hari sebelumnya" data-a="trx.shift" data-v="-1">${icon.left()}</button>
        <input type="date" class="field grow" data-ch="trx.date" value="${esc(date)}" max="${isoDay()}" aria-label="Tanggal">
        <button class="btn btn-icon" aria-label="Hari berikutnya" data-a="trx.shift" data-v="1" ${isToday ? 'disabled' : ''}>${icon.right()}</button>
        ${isToday ? '' : '<button class="btn" data-a="trx.today">Hari ini</button>'}
      </div>
      <label class="search">${icon.search()}<input data-k="trx-q" data-in="trx.search" value="${esc(q)}" placeholder="Cari no. invoice, antrian, pelanggan" aria-label="Cari transaksi"></label>
    </div>
    <div class="group-head"><span>${isToday ? 'Hari ini · ' : ''}${dateLabel(parseDay(date))}</span><span class="muted">${list.length} trx · ${rp(okSum)}</span></div>
    <div class="scroll grow" data-sk="trx-list">
      ${loading && !list.length ? '<div class="empty-text muted">Memuat…</div>' : ''}
      ${rows.map((t) => `<button class="trow ${t.id === sel ? 'on' : ''}" data-a="trx.select" data-id="${esc(t.id)}">
        <div class="queue">${esc(t.queue)}</div>
        <div class="grow"><div class="b">${rp(t.total)}</div>
          <div class="muted xsmall">${timeLabel(t.ts)} · ${esc(invoiceNo(t))} · ${t.channel !== 'warung' ? esc(channelLabel(channels, t.channel)) : esc(payLabel(t.method))}${t.customer ? ' · ' + esc(t.customer) : ''}</div></div>
        ${t.status === 'refund' ? '<span class="badge bad">Refund</span>' : '<span class="badge ok">Lunas</span>'}</button>`).join('')}
      ${!loading && !rows.length ? `<div class="empty-text muted">${list.length ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi di tanggal ini.'}</div>` : ''}
    </div>
  </section>
  <section class="detail">
    ${selected ? `<div class="detail-head">
        <div class="grow"><div class="h2">${esc(invoiceNo(selected))}</div>
          <div class="muted small">${dateLabel(selected.ts)} · ${timeLabel(selected.ts)} · ${esc(channelLabel(channels, selected.channel))}</div>
          ${selected.status === 'refund' ? `<div class="text-danger xsmall b">Refund ${selected.refund_ts ? dateLabel(selected.refund_ts) + ' ' + timeLabel(selected.refund_ts) : ''}${selected.refund_reason ? ' · ' + esc(selected.refund_reason) : ''}</div>` : ''}</div>
        <button class="btn btn-danger" data-a="trx.refund" ${selected.status === 'refund' ? 'disabled' : ''}>${selected.status === 'refund' ? 'Sudah di-refund' : 'Refund'}</button>
        <button class="btn" data-a="trx.print">${icon.print()}Cetak Ulang</button>
      </div>
      <div class="scroll grow receipt-bg" data-sk="trx-receipt">${receiptHTML(s.data.settings.biz, selected, { channels })}</div>`
    : `<div class="grow center-box">${empty('Pilih transaksi', 'Struknya akan tampil di sini.')}</div>`}
  </section></div>`;
}
