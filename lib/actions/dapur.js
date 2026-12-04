/*
 * PERUBAHAN:
 * - FILE BARU: loadKitchen() memuat pesanan 24 jam terakhir yang masih diproses;
 * - aksi dapur.open, dapur.print, dapur.finish.
 */
/** Aksi pesanan DAPUR: daftar seblak yang sedang diproses, struk dapur, tandai selesai. */
import { getState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { DAY, errMsg } from '../core/format';
import { KITCHEN_STATUS, isInProcess } from '../domain/kitchen';
import { api } from '../data/repo';
import { toast } from '../ui/feedback';
import { invoiceNo } from '../ui/selectors';
import { printKitchenTicket } from '../features/print';

/** Muat pesanan yang masih diproses (24 jam terakhir), urut dari yang paling lama. */
export async function loadKitchen() {
  patch('dapur', { loading: true });
  try {
    const now = Date.now();
    const sales = await api().listSales(new Date(now - DAY), new Date(now + DAY));
    const list = sales.filter(isInProcess).sort((a, b) => new Date(a.ts) - new Date(b.ts));
    patch('dapur', { list, loading: false });
  } catch (e) {
    patch('dapur', { loading: false });
    toast('Gagal memuat pesanan dapur: ' + errMsg(e));
  }
}

const findSale = (id) => {
  const s = getState();
  return s.dapur.list.find((x) => x.id === id) || (s.done && s.done.id === id ? s.done : null);
};

export const dapur = defineActions({
  open: () => { patch('ui', { modal: 'dapur' }); loadKitchen(); },
  print: async (id) => {
    const sale = findSale(id);
    const st = getState().data.settings;
    if (sale) await printKitchenTicket(st.biz, sale, st.channels);
  },
  finish: async (id) => {
    const sale = findSale(id);
    if (!sale) return;
    await api().updateSale(id, { kitchen: KITCHEN_STATUS.done });
    toast(`Antrian ${sale.queue} (${invoiceNo(sale)}) selesai dimasak`);
    await loadKitchen();
  },
});
