'use client';
/** Layar PENGATURAN: profil bisnis & struk, saluran jualan, laporan WhatsApp, akun & data. */
import { useEffect } from 'react';
import { useAppState } from '@/lib/core/store';
import { bizInitials, stableJson } from '@/lib/core/format';
import { setelan, initSetelanDrafts, sampleSale } from '@/lib/actions/setelan';
import Receipt from '../Receipt';
import { icon } from '../icons';
import { Btn, FileBtn, Field, Area, Select, Card, Check, Lbl, FieldBlock, Form, Grid2, ListRow, Warn, PageHead, Segmented } from '../ui';

function ImgPicker({ b, field, label, hint }) {
  return (
    <div className="flex items-center gap-3.5">
      <div className="flex size-[84px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#F0B48F] bg-orange-bg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {b[field] ? <img src={b[field]} alt={label} className="size-full bg-white object-contain" />
          : field === 'logo' ? <span className="text-[26px] font-extrabold text-orange">{bizInitials(b.name)}</span>
          : <span className="text-xs text-muted">Belum ada</span>}
      </div>
      <Form>
        <b className="text-[13px]">{label}</b>
        <div className="text-xs text-muted">{hint}</div>
        <div className="flex flex-wrap items-center gap-2">
          <FileBtn onFile={(input) => setelan.image(field, input)}>Pilih Gambar</FileBtn>
          {b[field] && <Btn size="sm" variant="danger" onClick={() => setelan.clearImage(field)}>Hapus</Btn>}
        </div>
      </Form>
    </div>
  );
}

function BizSection({ s }) {
  const b = s.setelan.biz;
  const clean = stableJson(b) === stableJson(s.data.settings.biz);
  const field = (f) => ({ value: b[f] || '', onChange: (e) => setelan.biz(f, e.target.value) });
  return (
    <Card pad as="section" id="profil">
      <Form>
        <h2>Profil Bisnis &amp; Struk</h2>
        <ImgPicker b={b} field="logo" label="Logo bisnis" hint="PNG/JPG persegi. Dicetak hitam-putih di printer thermal." />
        <Check checked={b.showLogo} onChange={setelan.showLogo}>Tampilkan logo di struk</Check>
        <FieldBlock label="Nama bisnis *"><Field {...field('name')} /></FieldBlock>
        <FieldBlock label="Alamat"><Area rows={2} {...field('address')} /></FieldBlock>
        <Grid2>
          <FieldBlock label="No. telepon toko"><Field inputMode="tel" {...field('phone')} /></FieldBlock>
          <FieldBlock label="Nama kasir di struk"><Field {...field('kasir')} /></FieldBlock>
        </Grid2>
        <div><Lbl>Ukuran kertas printer</Lbl><Segmented items={[{ id: '58', label: '58 mm' }, { id: '80', label: '80 mm' }]} value={b.paper} onChange={setelan.paper} /></div>
        <FieldBlock label="Catatan kaki struk"><Area rows={2} {...field('footer')} /></FieldBlock>
        <h2 className="mt-4">Pembayaran Non-Tunai</h2>
        <FieldBlock label="Rekening transfer"><Area rows={2} placeholder={'BCA 1234567890\na.n. Imah'} {...field('bank')} /></FieldBlock>
        <ImgPicker b={b} field="qris" label="Gambar QRIS toko" hint="Foto/screenshot QRIS statis warung. Ditampilkan saat pelanggan bayar QRIS." />
        <div className="flex flex-wrap items-center gap-2">
          <Btn size="lg" variant="primary" className="w-[200px]" onClick={setelan.saveBiz} disabled={clean || !b.name.trim()}>Simpan Profil</Btn>
          <Btn size="lg" onClick={setelan.resetBiz} disabled={clean}>Batalkan</Btn>
          {!clean && <span className="text-[13px] font-bold text-warn">Ada perubahan belum disimpan</span>}
        </div>
      </Form>
    </Card>
  );
}

function ChannelSection({ s }) {
  return (
    <Card pad as="section">
      <Form>
        <h2>Saluran Jualan</h2>
        <div className="text-[13px] text-muted">Harga tiap produk bisa dibedakan per saluran di halaman Menu.</div>
        {s.data.settings.channels.map((c) => (
          <label key={c.id} className="flex min-h-8 cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input type="checkbox" className="size-5 shrink-0 accent-navy" checked={!!c.active} disabled={c.id === 'warung'}
              onChange={(e) => setelan.channelActive(c.id, e.target.checked)} />
            {/* Disimpan saat kolom ditinggalkan (seperti event "change" versi lama) */}
            <Field key={c.label} small className="flex-1" aria-label="Nama saluran" defaultValue={c.label}
              onBlur={(e) => setelan.channelLabel(c.id, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
          </label>
        ))}
      </Form>
    </Card>
  );
}

function ReportSection({ s }) {
  const r = s.setelan.report;
  const clean = stableJson(r) === stableJson(s.data.settings.report);
  return (
    <Card pad as="section">
      <Form>
        <h2 className="flex items-center gap-2">{icon.wa()} Laporan Otomatis ke WhatsApp</h2>
        <Check checked={r.enabled} onChange={(v) => setelan.reportCheck('enabled', v)}>Kirim laporan otomatis</Check>
        <Grid2>
          <FieldBlock label="Jam kirim (WIB)">
            <Select value={Number(r.hour)} onChange={(e) => setelan.reportHour(e.target.value)}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}.00</option>)}
            </Select>
          </FieldBlock>
          <Form>
            <Check checked={r.weekly} onChange={(v) => setelan.reportCheck('weekly', v)}>Mingguan (tiap Minggu)</Check>
            <Check checked={r.monthly} onChange={(v) => setelan.reportCheck('monthly', v)}>Bulanan (akhir bulan)</Check>
          </Form>
        </Grid2>
        <div>
          <Lbl>Nomor WhatsApp tujuan</Lbl>
          {r.targets.length ? r.targets.map((t) => (
            <ListRow key={t} tight>
              <span className="flex-1 font-bold">+{t}</span>
              <Btn size="sm" square aria-label="Hapus nomor" onClick={() => setelan.removeTarget(t)}>{icon.trash(16)}</Btn>
            </ListRow>
          )) : <div className="text-[13px] text-muted">Belum ada nomor.</div>}
          <div className="mt-2 flex items-center gap-2">
            <Field className="flex-1" inputMode="tel" placeholder="08xx-xxxx-xxxx" value={s.setelan.newTarget}
              onChange={(e) => setelan.newTarget(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') setelan.addTarget(); }} />
            <Btn onClick={setelan.addTarget} disabled={!s.setelan.newTarget.trim()}>Tambah</Btn>
          </div>
        </div>
        <div className="text-xs text-muted">Laporan harian dikirim setiap hari di jam di atas. Mingguan = Senin–Minggu, dikirim hari Minggu. Bulanan dikirim di hari terakhir bulan. Isinya: penjualan, pengeluaran, laba bersih, per saluran, menu terlaris, dan bahan yang menipis.</div>
        <div className="flex flex-wrap items-center gap-2">
          <Btn variant="primary" onClick={setelan.saveReport} disabled={clean}>Simpan</Btn>
          <Btn variant="wa" onClick={setelan.testReport} disabled={s.setelan.sending || !r.targets.length}>{icon.wa()}{s.setelan.sending ? 'Mengirim…' : 'Kirim tes sekarang'}</Btn>
        </div>
      </Form>
    </Card>
  );
}

function AccountSection({ s }) {
  const demo = s.mode === 'demo';
  return (
    <Card pad as="section">
      <Form>
        <h2>Akun &amp; Data</h2>
        {demo ? (
          <>
            <Warn className="text-[13px]">{icon.alert(16)} <span><b>Mode demo.</b> Data hanya tersimpan di browser ini. Sambungkan Supabase (lihat README) supaya tablet & HP owner tersinkron.</span></Warn>
            <div className="flex flex-wrap items-center gap-2">
              <Btn onClick={setelan.seedSales}>Isi transaksi contoh</Btn>
              <Btn variant="danger" onClick={setelan.resetDemo}>Reset data demo</Btn>
            </div>
          </>
        ) : (
          <>
            <div className="text-[13px]">Login sebagai <b>{(s.user && s.user.email) || '-'}</b> · data tersimpan online &amp; tersinkron.</div>
            <div className="flex flex-wrap items-center gap-2">
              {!s.data.products.length && <Btn onClick={setelan.seedCatalog}>Isi menu contoh</Btn>}
              <Btn variant="danger" onClick={setelan.logout}>{icon.logout()}Keluar</Btn>
            </div>
          </>
        )}
      </Form>
    </Card>
  );
}

export default function SetelanScreen() {
  const s = useAppState();
  useEffect(() => { initSetelanDrafts(); }, []);
  if (!s.setelan.biz) return null;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 max-md:flex-col max-md:overflow-y-auto">
      <div className="scroll-area flex min-w-0 flex-1 flex-col gap-4 px-6 pb-7 pt-5 max-md:p-4">
        <PageHead title="Pengaturan" />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] items-start gap-4">
          <BizSection s={s} />
          <Form><ReportSection s={s} /><ChannelSection s={s} /><AccountSection s={s} /></Form>
        </div>
      </div>
      <aside className="flex w-[380px] shrink-0 flex-col border-l border-line bg-receipt max-lg:hidden">
        <div className="px-5 pb-2 pt-5">
          <b>Pratinjau Struk</b>
          <div className="text-xs text-muted">Berubah langsung saat kamu mengetik · {s.setelan.biz.paper} mm</div>
        </div>
        <div className="scroll-area flex flex-1 items-start justify-center py-6">
          <Receipt biz={s.setelan.biz} sale={sampleSale(s.setelan.biz)} channels={s.data.settings.channels} />
        </div>
      </aside>
    </div>
  );
}
