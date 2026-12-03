/** Layar PENGATURAN: profil bisnis & struk, saluran jualan, laporan WhatsApp, akun & data. */
import { getState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, bizInitials, errMsg, stableJson } from '../../core/format.js';
import { sampleCatalog } from '../../domain/defaults.js';
import { api, reloadCatalog, saveSetting } from '../../data/repo.js';
import { pageHead, fieldBlock, segmented } from '../components.js';
import { icon } from '../icons.js';
import { toast, confirmDialog } from '../feedback.js';
import { receiptHTML } from '../receipt.js';
import { readImageFile } from '../../features/image.js';
import { buildDemoSales } from '../../features/demo-data.js';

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

const bizDraft = (values) => patch('setelan', (x) => ({ biz: { ...x.biz, ...values } }));
const reportDraft = (values) => patch('setelan', (x) => ({ report: { ...x.report, ...values } }));

const sampleSale = (biz) => ({
  no: 12, queue: 'A05', ts: new Date().toISOString(), channel: 'warung', order_type: 'take', customer: 'Rina', kasir: biz.kasir,
  method: 'cash', items: [
    { name: 'Seblak Ceker', price: 20000, qty: 1, level_label: 'Pedas', tipe: 'Nyemek', tops: [{ name: 'Telur', price: 3000 }], note: 'kuahnya dikit' },
    { name: 'Es Jeruk', price: 7000, qty: 2, tops: [] },
  ],
  subtotal: 37000, discount: 0, ongkir: 0, total: 37000, paid: 50000, change: 13000, status: 'ok',
});

register({
  'set.biz': (v, el) => bizDraft({ [el.dataset.f]: v }),
  'set.paper': (d) => bizDraft({ paper: d.v }),
  'set.showLogo': (el) => bizDraft({ showLogo: el.checked }),
  'set.image': async (el) => {
    const field = el.dataset.f;
    try {
      const url = await readImageFile(el.files && el.files[0], field === 'qris' ? 700 : 256);
      bizDraft({ [field]: url });
    } catch (e) { toast(errMsg(e)); }
    el.value = '';
  },
  'set.clearImage': (d) => bizDraft({ [d.f]: null }),
  'set.saveBiz': async () => {
    const b = getState().setelan.biz;
    if (!b.name.trim()) return toast('Nama bisnis wajib diisi');
    await saveSetting('biz', { ...b, name: b.name.trim() });
    toast('Profil bisnis disimpan — berlaku di semua struk');
  },
  'set.resetBiz': () => patch('setelan', { biz: { ...getState().data.settings.biz } }),

  /* saluran jualan: langsung tersimpan */
  'set.channelActive': async (el) => {
    const channels = getState().data.settings.channels.map((c) => (c.id === el.dataset.id ? { ...c, active: el.checked } : c));
    await saveSetting('channels', channels);
  },
  'set.channelLabel': async (el) => {
    const label = el.value.trim();
    if (!label) return;
    const channels = getState().data.settings.channels.map((c) => (c.id === el.dataset.id ? { ...c, label } : c));
    await saveSetting('channels', channels);
  },

  /* laporan WhatsApp */
  'set.reportCheck': (el) => reportDraft({ [el.dataset.f]: el.checked }),
  'set.reportHour': (el) => reportDraft({ hour: Number(el.value) }),
  'set.newTarget': (v) => patch('setelan', { newTarget: v }),
  'set.addTarget': () => {
    const s = getState().setelan;
    const n = normalizePhone(s.newTarget);
    if (n.length < 10) return toast('Nomor WA tidak valid');
    if (s.report.targets.includes(n)) return toast('Nomor sudah ada');
    patch('setelan', { report: { ...s.report, targets: [...s.report.targets, n] }, newTarget: '' });
  },
  'set.removeTarget': (d) => reportDraft({ targets: getState().setelan.report.targets.filter((t) => t !== d.v) }),
  'set.saveReport': async () => {
    await saveSetting('report', getState().setelan.report);
    toast('Pengaturan laporan WhatsApp disimpan');
  },
  'set.testReport': async () => {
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
  'set.logout': async () => {
    const { ok } = await confirmDialog({ title: 'Keluar dari akun?', text: 'Perangkat ini harus login lagi untuk memakai kasir.', ok: 'Keluar' });
    if (ok) await api().signOut();
  },
  'set.seedCatalog': async () => {
    const { ok } = await confirmDialog({ title: 'Isi menu contoh?', text: 'Menambahkan menu seblak, minuman, cemilan, topping, dan bahan baku contoh beserta resepnya. Bisa diubah/dihapus nanti.', ok: 'Isi Contoh' });
    if (!ok) return;
    await api().seedCatalog(sampleCatalog());
    await reloadCatalog();
    toast('Menu contoh ditambahkan');
  },
  'set.seedSales': async () => {
    const { ok } = await confirmDialog({ title: 'Isi transaksi contoh?', text: 'Menambahkan ±60 transaksi & pengeluaran contoh selama 30 hari terakhir untuk mencoba laporan (mode demo).', ok: 'Isi Contoh' });
    if (!ok) return;
    await buildDemoSales(api(), getState().data);
    toast('Transaksi contoh ditambahkan');
  },
  'set.resetDemo': async () => {
    const { ok } = await confirmDialog({ title: 'Reset data demo?', text: 'Semua data demo di browser ini dihapus dan diganti data awal.', ok: 'Reset', danger: true });
    if (!ok) return;
    localStorage.removeItem('pos-mmi-demo-v2');
    localStorage.removeItem('pos-mmi-cart');
    location.reload();
  },
});

/* ---------- tampilan ---------- */
function bizSection(s) {
  const b = s.setelan.biz;
  const clean = stableJson(b) === stableJson(s.data.settings.biz);
  const imgPicker = (field, label, hint) => `<div class="img-pick">
    <div class="img-box">${b[field] ? `<img src="${esc(b[field])}" alt="${label}">` : field === 'logo' ? `<span class="ini">${esc(bizInitials(b.name))}</span>` : '<span class="muted xsmall">Belum ada</span>'}</div>
    <div class="form"><b class="small">${label}</b><div class="muted xsmall">${hint}</div>
      <div class="row-gap wrap"><label class="btn btn-sm file-btn">Pilih Gambar<input type="file" accept="image/*" data-ch="set.image" data-f="${field}"></label>
      ${b[field] ? `<button class="btn btn-sm btn-danger" data-a="set.clearImage" data-f="${field}">Hapus</button>` : ''}</div></div></div>`;

  return `<section class="card pad form" id="profil">
    <h2>Profil Bisnis &amp; Struk</h2>
    ${imgPicker('logo', 'Logo bisnis', 'PNG/JPG persegi. Dicetak hitam-putih di printer thermal.')}
    <label class="check"><input type="checkbox" data-ch="set.showLogo" ${b.showLogo ? 'checked' : ''}>Tampilkan logo di struk</label>
    ${fieldBlock('Nama bisnis *', `<input class="field" data-k="b-name" data-in="set.biz" data-f="name" value="${esc(b.name)}">`)}
    ${fieldBlock('Alamat', `<textarea class="area" rows="2" data-k="b-address" data-in="set.biz" data-f="address">${esc(b.address)}</textarea>`)}
    <div class="grid-2">
      ${fieldBlock('No. telepon toko', `<input class="field" inputmode="tel" data-k="b-phone" data-in="set.biz" data-f="phone" value="${esc(b.phone)}">`)}
      ${fieldBlock('Nama kasir di struk', `<input class="field" data-k="b-kasir" data-in="set.biz" data-f="kasir" value="${esc(b.kasir)}">`)}
    </div>
    <div><div class="lbl">Ukuran kertas printer</div>${segmented([{ id: '58', label: '58 mm' }, { id: '80', label: '80 mm' }], b.paper, 'set.paper')}</div>
    ${fieldBlock('Catatan kaki struk', `<textarea class="area" rows="2" data-k="b-footer" data-in="set.biz" data-f="footer">${esc(b.footer)}</textarea>`)}
    <h2 class="mt">Pembayaran Non-Tunai</h2>
    ${fieldBlock('Rekening transfer', `<textarea class="area" rows="2" data-k="b-bank" data-in="set.biz" data-f="bank" placeholder="BCA 1234567890&#10;a.n. Imah">${esc(b.bank)}</textarea>`)}
    ${imgPicker('qris', 'Gambar QRIS toko', 'Foto/screenshot QRIS statis warung. Ditampilkan saat pelanggan bayar QRIS.')}
    <div class="row-gap wrap">
      <button class="btn btn-primary btn-lg w-200" data-a="set.saveBiz" ${clean || !b.name.trim() ? 'disabled' : ''}>Simpan Profil</button>
      <button class="btn btn-lg" data-a="set.resetBiz" ${clean ? 'disabled' : ''}>Batalkan</button>
      ${clean ? '' : '<span class="text-warn small b">Ada perubahan belum disimpan</span>'}
    </div>
  </section>`;
}

function channelSection(s) {
  return `<section class="card pad form">
    <h2>Saluran Jualan</h2>
    <div class="muted small">Harga tiap produk bisa dibedakan per saluran di halaman Menu.</div>
    ${s.data.settings.channels.map((c) => `<div class="row-gap">
      <label class="check grow"><input type="checkbox" data-ch="set.channelActive" data-id="${esc(c.id)}" ${c.active ? 'checked' : ''} ${c.id === 'warung' ? 'disabled' : ''}>
        <input class="field sm grow" data-ch="set.channelLabel" data-id="${esc(c.id)}" value="${esc(c.label)}" aria-label="Nama saluran"></label></div>`).join('')}
  </section>`;
}

function reportSection(s) {
  const r = s.setelan.report;
  const clean = stableJson(r) === stableJson(s.data.settings.report);
  const hours = Array.from({ length: 24 }, (_, h) => h);
  return `<section class="card pad form">
    <h2>${icon.wa()} Laporan Otomatis ke WhatsApp</h2>
    <label class="check"><input type="checkbox" data-ch="set.reportCheck" data-f="enabled" ${r.enabled ? 'checked' : ''}>Kirim laporan otomatis</label>
    <div class="grid-2">
      ${fieldBlock('Jam kirim (WIB)', `<select class="field" data-ch="set.reportHour">${hours.map((h) => `<option value="${h}" ${h === Number(r.hour) ? 'selected' : ''}>${String(h).padStart(2, '0')}.00</option>`).join('')}</select>`)}
      <div class="form"><label class="check"><input type="checkbox" data-ch="set.reportCheck" data-f="weekly" ${r.weekly ? 'checked' : ''}>Mingguan (tiap Minggu)</label>
        <label class="check"><input type="checkbox" data-ch="set.reportCheck" data-f="monthly" ${r.monthly ? 'checked' : ''}>Bulanan (akhir bulan)</label></div>
    </div>
    <div><div class="lbl">Nomor WhatsApp tujuan</div>
      ${r.targets.map((t) => `<div class="list-row tight"><span class="grow b">+${esc(t)}</span><button class="btn btn-icon btn-sm" aria-label="Hapus nomor" data-a="set.removeTarget" data-v="${esc(t)}">${icon.trash(16)}</button></div>`).join('') || '<div class="muted small">Belum ada nomor.</div>'}
      <div class="row-gap mt-s"><input class="field grow" inputmode="tel" data-k="new-target" data-in="set.newTarget" value="${esc(s.setelan.newTarget)}" placeholder="08xx-xxxx-xxxx">
        <button class="btn" data-a="set.addTarget" ${s.setelan.newTarget.trim() ? '' : 'disabled'}>Tambah</button></div></div>
    <div class="muted xsmall">Laporan harian dikirim setiap hari di jam di atas. Mingguan = Senin–Minggu, dikirim hari Minggu. Bulanan dikirim di hari terakhir bulan. Isinya: penjualan, pengeluaran, laba bersih, per saluran, menu terlaris, dan bahan yang menipis.</div>
    <div class="row-gap wrap">
      <button class="btn btn-primary" data-a="set.saveReport" ${clean ? 'disabled' : ''}>Simpan</button>
      <button class="btn btn-wa" data-a="set.testReport" ${s.setelan.sending || !r.targets.length ? 'disabled' : ''}>${icon.wa()}${s.setelan.sending ? 'Mengirim…' : 'Kirim tes sekarang'}</button>
    </div>
  </section>`;
}

function accountSection(s) {
  const demo = s.mode === 'demo';
  return `<section class="card pad form">
    <h2>Akun &amp; Data</h2>
    ${demo
      ? `<div class="warn small">${icon.alert(16)} <span><b>Mode demo.</b> Data hanya tersimpan di browser ini. Sambungkan Supabase (lihat README) supaya tablet & HP owner tersinkron.</span></div>
         <div class="row-gap wrap"><button class="btn" data-a="set.seedSales">Isi transaksi contoh</button><button class="btn btn-danger" data-a="set.resetDemo">Reset data demo</button></div>`
      : `<div class="small">Login sebagai <b>${esc((s.user && s.user.email) || '-')}</b> · data tersimpan online &amp; tersinkron.</div>
         <div class="row-gap wrap">${s.data.products.length ? '' : '<button class="btn" data-a="set.seedCatalog">Isi menu contoh</button>'}
         <button class="btn btn-danger" data-a="set.logout">${icon.logout()}Keluar</button></div>`}
  </section>`;
}

export function viewSetelan(s) {
  if (!s.setelan.biz) return '';
  return `<div class="split">
    <div class="page scroll grow" data-sk="setelan">
      ${pageHead('Pengaturan')}
      <div class="settings-grid">
        ${bizSection(s)}
        <div class="form">${reportSection(s)}${channelSection(s)}${accountSection(s)}</div>
      </div>
    </div>
    <aside class="receipt-aside">
      <div class="aside-head"><b>Pratinjau Struk</b><div class="muted xsmall">Berubah langsung saat kamu mengetik · ${esc(s.setelan.biz.paper)} mm</div></div>
      <div class="scroll grow receipt-bg">${receiptHTML(s.setelan.biz, sampleSale(s.setelan.biz), { channels: s.data.settings.channels })}</div>
    </aside>
  </div>`;
}
