/** Aksi layar RIWAYAT TRANSAKSI. */
import { getState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { rp, isoDay, parseDay, errMsg } from '../core/format';
import { shiftAnchor } from '../domain/reports';
import { api, reloadCatalog } from '../data/repo';
import { toast, confirmDialog } from '../ui/feedback';
import { invoiceNo } from '../ui/selectors';
import { printReceipt } from '../features/print';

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

export const trx = defineActions({
  search: (v) => patch('trx', { q: v }),
  date: (value) => { if (value) { patch('trx', { date: value }); loadTrx(); } },
  shift: (dir) => { patch('trx', (t) => ({ date: shiftAnchor('day', t.date, dir) })); loadTrx(); },
  today: () => { patch('trx', { date: isoDay() }); loadTrx(); },
  select: (id) => patch('trx', { sel: id }),
  print: async () => {
    const s = getState();
    const sale = s.trx.list.find((x) => x.id === s.trx.sel);
    if (sale) await printReceipt(s.data.settings.biz, sale, s.data.settings.channels);
  },
  refund: async () => {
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
