/** Aksi layar PENGATURAN: profil bisnis & struk, saluran jualan, laporan WhatsApp, akun & data. */
import { getState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { errMsg } from '../core/format';
import { sampleCatalog } from '../domain/defaults';
import { api, reloadCatalog, saveSetting } from '../data/repo';
import { DEMO_KEY } from '../data/demo-backend';
import { toast, confirmDialog } from '../ui/feedback';
import { readImageFile } from '../features/image';
import { buildDemoSales } from '../features/demo-data';
import { CART_KEY } from './kasir';

/** 0812-3456-789 / +62 812… → 628123456789 */
export function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}

/** Draft pengaturan disalin saat layar dibuka; disimpan saat tombol Simpan. */
export function initSetelanDrafts() {
  const st = getState().data.settings;
  patch('setelan', { biz: { ...st.biz }, report: { ...st.report, targets: [...st.report.targets] }, newTarget: '' });
}

/** Transaksi contoh untuk pratinjau struk. */
export const sampleSale = (biz) => ({
  no: 12, queue: 'A05', ts: new Date().toISOString(), channel: 'warung', order_type: 'take', customer: 'Rina', kasir: biz.kasir,
  method: 'cash', items: [
    { name: 'Seblak Ceker', price: 20000, qty: 1, level_label: 'Pedas', tipe: 'Nyemek', tops: [{ name: 'Telur', price: 3000 }], note: 'kuahnya dikit' },
    { name: 'Es Jeruk', price: 7000, qty: 2, tops: [] },
  ],
  subtotal: 37000, discount: 0, ongkir: 0, total: 37000, paid: 50000, change: 13000, status: 'ok',
});

const bizDraft = (values) => patch('setelan', (x) => ({ biz: { ...x.biz, ...values } }));
const reportDraft = (values) => patch('setelan', (x) => ({ report: { ...x.report, ...values } }));

export const setelan = defineActions({
  biz: (f, v) => bizDraft({ [f]: v }),
  paper: (v) => bizDraft({ paper: v }),
  showLogo: (checked) => bizDraft({ showLogo: checked }),
  image: async (field, input) => {
    try {
      const url = await readImageFile(input.files && input.files[0], field === 'qris' ? 700 : 256);
      bizDraft({ [field]: url });
    } catch (e) { toast(errMsg(e)); }
    input.value = '';
  },
  clearImage: (f) => bizDraft({ [f]: null }),
  saveBiz: async () => {
    const b = getState().setelan.biz;
    if (!b.name.trim()) return toast('Nama bisnis wajib diisi');
    await saveSetting('biz', { ...b, name: b.name.trim() });
    toast('Profil bisnis disimpan — berlaku di semua struk');
  },
  resetBiz: () => patch('setelan', { biz: { ...getState().data.settings.biz } }),

  /* saluran jualan: langsung tersimpan */
  channelActive: async (id, checked) => {
    const channels = getState().data.settings.channels.map((c) => (c.id === id ? { ...c, active: checked } : c));
    await saveSetting('channels', channels);
  },
  channelLabel: async (id, value) => {
    const label = value.trim();
    const cur = getState().data.settings.channels;
    if (!label || (cur.find((c) => c.id === id) || {}).label === label) return;
    await saveSetting('channels', cur.map((c) => (c.id === id ? { ...c, label } : c)));
  },

  /* laporan WhatsApp */
  reportCheck: (f, checked) => reportDraft({ [f]: checked }),
  reportHour: (v) => reportDraft({ hour: Number(v) }),
  newTarget: (v) => patch('setelan', { newTarget: v }),
  addTarget: () => {
    const s = getState().setelan;
    const n = normalizePhone(s.newTarget);
    if (n.length < 10) return toast('Nomor WA tidak valid');
    if (s.report.targets.includes(n)) return toast('Nomor sudah ada');
    patch('setelan', { report: { ...s.report, targets: [...s.report.targets, n] }, newTarget: '' });
  },
  removeTarget: (v) => reportDraft({ targets: getState().setelan.report.targets.filter((t) => t !== v) }),
  saveReport: async () => {
    await saveSetting('report', getState().setelan.report);
    toast('Pengaturan laporan WhatsApp disimpan');
  },
  testReport: async () => {
    patch('setelan', { sending: true });
    try {
      await saveSetting('report', getState().setelan.report);
      await api().sendReport('daily');
      toast('Laporan hari ini terkirim ke WhatsApp');
    } catch (e) {
      toast('Gagal kirim: ' + errMsg(e), 6000);
    } finally {
      patch('setelan', { sending: false });
    }
  },

  /* akun & data */
  logout: async () => {
    const { ok } = await confirmDialog({ title: 'Keluar dari akun?', text: 'Perangkat ini harus login lagi untuk memakai kasir.', ok: 'Keluar' });
    if (ok) await api().signOut();
  },
  seedCatalog: async () => {
    const { ok } = await confirmDialog({ title: 'Isi menu contoh?', text: 'Menambahkan menu seblak, minuman, cemilan, topping, dan bahan baku contoh beserta resepnya. Bisa diubah/dihapus nanti.', ok: 'Isi Contoh' });
    if (!ok) return;
    await api().seedCatalog(sampleCatalog());
    await reloadCatalog();
    toast('Menu contoh ditambahkan');
  },
  seedSales: async () => {
    const { ok } = await confirmDialog({ title: 'Isi transaksi contoh?', text: 'Menambahkan ±60 transaksi & pengeluaran contoh selama 30 hari terakhir untuk mencoba laporan (mode demo).', ok: 'Isi Contoh' });
    if (!ok) return;
    await buildDemoSales(api(), getState().data);
    toast('Transaksi contoh ditambahkan');
  },
  resetDemo: async () => {
    const { ok } = await confirmDialog({ title: 'Reset data demo?', text: 'Semua data demo di browser ini dihapus dan diganti data awal.', ok: 'Reset', danger: true });
    if (!ok) return;
    localStorage.removeItem(DEMO_KEY);
    localStorage.removeItem(CART_KEY);
    location.reload();
  },
});
