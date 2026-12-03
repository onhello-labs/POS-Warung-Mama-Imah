/** Aksi layar PENGELUARAN. */
import { getState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { rp, digits, isoDay, parseDay, dateLabel, errMsg } from '../core/format';
import { api } from '../data/repo';
import { toast, confirmDialog } from '../ui/feedback';
import { blankExpense } from '../state';

const monthRange = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return [isoDay(new Date(y, m - 1, 1)), isoDay(new Date(y, m, 1))];
};

export async function loadBiaya() {
  const [from, to] = monthRange(getState().biaya.month);
  try {
    patch('biaya', { list: await api().listExpenses(from, to) });
  } catch (e) {
    toast('Gagal memuat pengeluaran: ' + errMsg(e));
  }
}

const setForm = (values) => patch('biaya', (b) => ({ form: { ...b.form, ...values } }));

export const biaya = defineActions({
  month: (value) => { if (value) { patch('biaya', { month: value }); loadBiaya(); } },
  field: (f, v) => setForm({ [f]: f === 'amount' ? digits(v) || '' : v }),
  date: (value) => setForm({ date: value }),
  category: (v) => setForm({ category: v }),
  save: async () => {
    const f = getState().biaya.form;
    if (!(Number(f.amount) > 0)) return toast('Isi nominal pengeluaran');
    if (!f.date) return toast('Isi tanggal');
    patch('biaya', { saving: true });
    try {
      await api().upsert('expenses', { date: f.date, category: f.category, amount: Number(f.amount), note: f.note.trim() });
      patch('biaya', { form: { ...blankExpense(), date: f.date, category: f.category }, saving: false });
      if (f.date.slice(0, 7) !== getState().biaya.month) patch('biaya', { month: f.date.slice(0, 7) });
      await loadBiaya();
      toast('Pengeluaran dicatat');
    } catch (e) {
      patch('biaya', { saving: false });
      toast('Gagal menyimpan: ' + errMsg(e));
    }
  },
  remove: async (id) => {
    const e = getState().biaya.list.find((x) => x.id === id);
    if (!e) return;
    const { ok } = await confirmDialog({ title: 'Hapus pengeluaran?', text: `${e.category} ${rp(e.amount)} pada ${dateLabel(parseDay(e.date))}.`, ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('expenses', id);
    await loadBiaya();
  },
});
