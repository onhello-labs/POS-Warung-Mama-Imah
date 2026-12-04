/*
 * PERUBAHAN:
 * - lap.csv sekarang mengirim judul dan periode laporan ke salesCsv().
 */
/** Aksi layar LAPORAN. */
import { getState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { isoDay, errMsg } from '../core/format';
import { orderTypeLabel, payLabel } from '../domain/defaults';
import { periodRange, shiftAnchor, salesCsv } from '../domain/reports';
import { api } from '../data/repo';
import { toast } from '../ui/feedback';
import { invoiceNo, channelLabel } from '../ui/selectors';
import { downloadText } from '../features/download';

export const WA_MODE = { day: 'daily', week: 'weekly', month: 'monthly' };
export const WA_LABEL = { day: 'hari ini', week: 'minggu ini', month: 'bulan ini' };
const MODE_TITLE = { day: 'Harian', week: 'Mingguan', month: 'Bulanan' };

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

export const lap = defineActions({
  mode: (v) => { patch('lap', { mode: v }); loadLap(); },
  date: (value) => { if (value) { patch('lap', { date: value.length === 7 ? value + '-01' : value }); loadLap(); } },
  shift: (dir) => { patch('lap', (l) => ({ date: shiftAnchor(l.mode, l.date, dir) })); loadLap(); },
  now: () => { patch('lap', { date: isoDay() }); loadLap(); },
  csv: () => {
    const s = getState();
    const r = periodRange(s.lap.mode, s.lap.date);
    const ch = s.data.settings.channels;
    const labels = { no: invoiceNo, channel: (id) => channelLabel(ch, id), orderType: orderTypeLabel, method: payLabel };
    const title = `LAPORAN PENJUALAN ${MODE_TITLE[s.lap.mode]} — ${s.data.settings.biz.name || 'Warung'}`.toUpperCase();
    const csv = salesCsv(s.lap.sales, labels, { title, period: r.label });
    downloadText(`laporan-${s.lap.mode}-${r.days[0]}.csv`, csv, 'text/csv');
  },
  wa: async () => {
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
