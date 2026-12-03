/** Layar PENGELUARAN: catat biaya harian (belanja bahan, gas, gaji, dll). */
import { getState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, rp, num, digits, isoDay, isoMonth, parseDay, dateLabel, monthLabel, errMsg } from '../../core/format.js';
import { EXPENSE_CATEGORIES } from '../../domain/defaults.js';
import { api, onTableChange } from '../../data/repo.js';
import { pageHead, fieldBlock } from '../components.js';
import { icon } from '../icons.js';
import { toast, confirmDialog } from '../feedback.js';

const monthRange = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return [isoDay(new Date(y, m - 1, 1)), isoDay(new Date(y, m, 1))];
};

export const blankExpense = () => ({ date: isoDay(), category: EXPENSE_CATEGORIES[0], amount: '', note: '' });

export async function loadBiaya() {
  const [from, to] = monthRange(getState().biaya.month);
  try {
    patch('biaya', { list: await api().listExpenses(from, to) });
  } catch (e) {
    toast('Gagal memuat pengeluaran: ' + errMsg(e));
  }
}
onTableChange('expenses', () => { if (getState().screen === 'biaya') loadBiaya(); });

const setForm = (values) => patch('biaya', (b) => ({ form: { ...b.form, ...values } }));

register({
  'biaya.month': (el) => { if (el.value) { patch('biaya', { month: el.value }); loadBiaya(); } },
  'biaya.field': (v, el) => setForm({ [el.dataset.f]: el.dataset.f === 'amount' ? digits(v) || '' : v }),
  'biaya.date': (el) => setForm({ date: el.value }),
  'biaya.category': (el) => setForm({ category: el.value }),
  'biaya.quickCat': (d) => setForm({ category: d.v }),
  'biaya.save': async () => {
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
  'biaya.delete': async (d) => {
    const e = getState().biaya.list.find((x) => x.id === d.id);
    const { ok } = await confirmDialog({ title: 'Hapus pengeluaran?', text: `${e.category} ${rp(e.amount)} pada ${dateLabel(parseDay(e.date))}.`, ok: 'Hapus', danger: true });
    if (!ok) return;
    await api().remove('expenses', d.id);
    await loadBiaya();
  },
});

export function viewBiaya(s) {
  const { month, list, form, saving } = s.biaya;
  const total = list.reduce((a, e) => a + Number(e.amount), 0);
  const byDay = new Map();
  list.forEach((e) => { if (!byDay.has(e.date)) byDay.set(e.date, []); byDay.get(e.date).push(e); });

  const formCard = `<div class="card pad form side-form">
    <h2>Catat Pengeluaran</h2>
    <div class="grid-2">
      ${fieldBlock('Tanggal', `<input type="date" class="field" data-ch="biaya.date" value="${esc(form.date)}" max="${isoDay()}">`)}
      ${fieldBlock('Nominal (Rp) *', `<input class="field" inputmode="numeric" data-k="biaya-amount" data-in="biaya.field" data-f="amount" value="${form.amount ? num(form.amount) : ''}" placeholder="0">`)}
    </div>
    <div><div class="lbl">Kategori</div><div class="chips wrap">${EXPENSE_CATEGORIES.map((c) => `<button class="chip chip-sm ${form.category === c ? 'on' : ''}" data-a="biaya.quickCat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
    ${fieldBlock('Catatan', `<input class="field" data-k="biaya-note" data-in="biaya.field" data-f="note" value="${esc(form.note)}" placeholder="mis. cabai 2kg, kerupuk 5kg">`)}
    <button class="btn btn-primary btn-lg" data-a="biaya.save" ${saving || !(Number(form.amount) > 0) ? 'disabled' : ''}>${saving ? 'Menyimpan…' : 'Simpan Pengeluaran'}</button>
  </div>`;

  const listCard = `<div class="card scroll grow" data-sk="biaya-list">
    <div class="list-head"><div class="row-gap"><input type="month" class="field sm" data-ch="biaya.month" value="${esc(month)}" aria-label="Bulan"><b>${monthLabel(parseDay(month + '-01'))}</b></div>
      <b class="text-warn">${rp(total)}</b></div>
    ${[...byDay].map(([date, rows]) => `<div class="group-head"><span>${dateLabel(parseDay(date))}</span><span class="muted">${rp(rows.reduce((a, e) => a + Number(e.amount), 0))}</span></div>
      ${rows.map((e) => `<div class="list-row"><div class="grow"><div class="b small">${esc(e.category)}</div>${e.note ? `<div class="muted xsmall">${esc(e.note)}</div>` : ''}</div>
        <b>${rp(e.amount)}</b><button class="btn btn-icon btn-sm" aria-label="Hapus" data-a="biaya.delete" data-id="${esc(e.id)}">${icon.trash(16)}</button></div>`).join('')}`).join('')
      || '<div class="empty-text muted">Belum ada pengeluaran bulan ini.</div>'}
  </div>`;

  return `<div class="page page-fill">
    ${pageHead('Pengeluaran', 'Dipakai untuk menghitung laba bersih di laporan & WhatsApp.')}
    <div class="two-pane two-pane-rev">${formCard}${listCard}</div>
  </div>`;
}
export const currentMonth = () => isoMonth();
