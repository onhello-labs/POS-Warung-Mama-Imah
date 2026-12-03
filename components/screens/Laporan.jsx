'use client';
/** Layar LAPORAN: harian / mingguan / bulanan, laba bersih, kirim ke WhatsApp. */
import { useEffect } from 'react';
import { useAppState } from '@/lib/core/store';
import { rp, qtyFmt, isoDay, shortDate, parseDay, HARI } from '@/lib/core/format';
import { LEVELS, payLabel } from '@/lib/domain/defaults';
import { periodRange, summarize } from '@/lib/domain/reports';
import { lowIngredients } from '@/lib/domain/inventory';
import { onTableChange } from '@/lib/data/repo';
import { channelLabel } from '@/lib/ui/selectors';
import { lap, loadLap, WA_LABEL } from '@/lib/actions/lap';
import { icon } from '../icons';
import { Btn, Field, Card, CardHead, Segmented, PageHead, cn } from '../ui';

const MODES = [{ id: 'day', label: 'Harian' }, { id: 'week', label: 'Mingguan' }, { id: 'month', label: 'Bulanan' }];

const Stat = ({ label, value, sub, className }) => (
  <Card className="px-[18px] py-4">
    <div className="text-[13px] font-bold text-muted">{label}</div>
    <div className={cn('mb-0.5 mt-1.5 whitespace-nowrap text-[clamp(20px,2.2vw,26px)] font-extrabold', className)}>{value}</div>
    <div className="text-xs text-muted">{sub}</div>
  </Card>
);

const BarRow = ({ label, amount, max, sub, color = 'var(--color-navy)' }) => (
  <div className="mb-2.5 grid grid-cols-[minmax(90px,160px)_1fr_54px_96px] items-center gap-2.5 text-sm max-md:grid-cols-[minmax(80px,120px)_1fr_44px_84px]">
    <div className="truncate font-semibold">{label}</div>
    <div className="h-2.5 overflow-hidden rounded-md bg-[#EEF1F5]">
      <div className="h-full rounded-md" style={{ width: `${max ? Math.max(3, Math.round((amount / max) * 100)) : 0}%`, background: color }} />
    </div>
    <div className="text-right text-xs text-muted">{sub}</div>
    <div className="whitespace-nowrap text-right font-bold">{rp(amount)}</div>
  </div>
);

const NoData = ({ children = 'Belum ada data.' }) => <div className="text-[13px] text-muted">{children}</div>;
const KV = ({ k, v, vClass = 'text-muted' }) => (
  <div className="flex items-center justify-between gap-2 text-[13px]"><span className="font-bold">{k}</span><span className={vClass}>{v}</span></div>
);
const Tile = ({ n, label, style, className }) => (
  <div className={cn('flex flex-col rounded-xl px-1.5 py-2.5 text-center text-xs font-bold', className)} style={style}>
    <b className="text-[22px]">{n}</b><span>{label}</span>
  </div>
);

function DailyChart({ daily, mode }) {
  if (mode === 'day' || !daily.length) return null;
  const max = Math.max(1, ...daily.map((d) => Math.max(d.sales, d.expense)));
  return (
    <Card pad className="col-span-full">
      <CardHead>
        <h2>Penjualan vs Pengeluaran per Hari</h2>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <i className="inline-block size-2.5 rounded-[3px] bg-navy" />Penjualan
          <i className="ml-2 inline-block size-2.5 rounded-[3px] bg-amber-500" />Pengeluaran
        </span>
      </CardHead>
      <div className={cn('flex h-[180px] items-stretch gap-2', mode === 'month' && 'gap-[3px]')}>
        {daily.map((d) => {
          const dt = parseDay(d.date);
          return (
            <div key={d.date} className="flex min-w-0 flex-1 flex-col gap-1" title={`${shortDate(dt)}: penjualan ${rp(d.sales)}, pengeluaran ${rp(d.expense)}`}>
              <div className="flex flex-1 items-end gap-0.5 border-b border-line">
                <div className="min-h-0 flex-1 rounded-t-[3px] bg-navy" style={{ height: `${(d.sales / max) * 100}%` }} />
                <div className="min-h-0 flex-1 rounded-t-[3px] bg-amber-500" style={{ height: `${(d.expense / max) * 100}%` }} />
              </div>
              <div className={cn('text-center text-[11px] text-muted', mode === 'month' && 'max-sm:text-[9px]')}>
                {mode === 'week' ? HARI[dt.getDay()].slice(0, 3) : dt.getDate()}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function LaporanScreen() {
  const s = useAppState();

  useEffect(() => {
    loadLap();
    const off1 = onTableChange('sales', loadLap);
    const off2 = onTableChange('expenses', loadLap);
    return () => { off1(); off2(); };
  }, []);

  const { mode, date, sales, expenses, loading, sending } = s.lap;
  const r = periodRange(mode, date);
  const sum = summarize({ sales, expenses, days: r.days });
  const channels = s.data.settings.channels;
  const isCurrent = r.days.includes(isoDay());
  const low = lowIngredients(s.data.ingredients);

  const maxCh = Math.max(0, ...sum.byChannel.map((x) => x.amount));
  const maxM = Math.max(0, ...sum.byMethod.map((x) => x.amount));
  const top = sum.products.slice(0, 8);
  const maxP = top.length ? top[0].revenue : 0;
  const maxE = sum.expenseByCat.length ? sum.expenseByCat[0][1] : 0;

  return (
    <div className="scroll-area flex min-w-0 flex-1 flex-col gap-4 px-6 pb-7 pt-5 max-md:p-4">
      <PageHead title="Laporan Penjualan" sub={`${s.data.settings.biz.name} · ${r.label}${loading ? ' · memuat…' : ''}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Btn onClick={lap.csv} disabled={!sales.length}>{icon.dl()}CSV</Btn>
          <Btn variant="wa" onClick={lap.wa} disabled={sending} title={`Kirim laporan ${WA_LABEL[mode]} ke nomor WA owner`}>{icon.wa()}{sending ? 'Mengirim…' : 'Kirim WA'}</Btn>
        </div>
      </PageHead>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented items={MODES} value={mode} onChange={lap.mode} className="min-w-[300px] max-sm:flex-[1_1_100%]" />
        <div className="flex items-center gap-2">
          <Btn square aria-label="Sebelumnya" onClick={() => lap.shift(-1)}>{icon.left()}</Btn>
          {mode === 'month'
            ? <Field type="month" value={date.slice(0, 7)} aria-label="Bulan" onChange={(e) => lap.date(e.target.value)} />
            : <Field type="date" value={date} aria-label="Tanggal" onChange={(e) => lap.date(e.target.value)} />}
          <Btn square aria-label="Berikutnya" onClick={() => lap.shift(1)}>{icon.right()}</Btn>
          {!isCurrent && <Btn onClick={lap.now}>Sekarang</Btn>}
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
        <Stat label="Penjualan Bersih" value={rp(sum.net)} sub={`${sum.okCount} transaksi lunas`} />
        <Stat label="Pengeluaran" value={rp(sum.expense)} sub={`${expenses.length} catatan`} className="text-warn" />
        <Stat label="Laba Bersih" value={rp(sum.profit)} sub="penjualan − pengeluaran" className={sum.profit >= 0 ? 'text-ok' : 'text-danger'} />
        <Stat label="Rata-rata / Transaksi" value={rp(sum.avg)} sub={`diskon ${rp(sum.discount)} · ongkir ${rp(sum.ongkir)}`} />
        <Stat label="Refund" value={sum.refund ? '-' + rp(sum.refund) : 'Rp0'} sub={`${sum.refundCount} transaksi`} className={sum.refund ? 'text-danger' : ''} />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3 max-sm:grid-cols-1">
        <DailyChart daily={sum.daily} mode={mode} />
        <Card pad className="col-span-2 max-md:col-auto">
          <CardHead><h2>Menu Terlaris</h2><span className="text-xs text-muted">Qty · Omzet</span></CardHead>
          {top.length
            ? top.map((p) => <BarRow key={p.name} label={p.name} amount={p.revenue} max={maxP} sub={p.qty + 'x'} color={p.variant ? 'var(--color-orange)' : 'var(--color-blue)'} />)
            : <NoData>Belum ada penjualan di periode ini.</NoData>}
        </Card>
        <Card pad>
          <CardHead><h2>Per Saluran</h2></CardHead>
          {sum.byChannel.length ? sum.byChannel.map((x) => <BarRow key={x.id} label={channelLabel(channels, x.id)} amount={x.amount} max={maxCh} sub={x.count + ' trx'} />) : <NoData />}
          <CardHead className="mt-4"><h2>Metode Bayar</h2></CardHead>
          {sum.byMethod.length ? sum.byMethod.map((x) => <BarRow key={x.id} label={payLabel(x.id)} amount={x.amount} max={maxM} sub={x.count + ' trx'} />) : <NoData />}
        </Card>
        <Card pad>
          <CardHead><h2>Pengeluaran per Kategori</h2></CardHead>
          {sum.expenseByCat.length ? sum.expenseByCat.map(([c, a]) => <BarRow key={c} label={c} amount={a} max={maxE} sub="" color="var(--color-warn)" />) : <NoData>Belum ada pengeluaran.</NoData>}
        </Card>
        <Card pad>
          <CardHead><h2>Level Pedas</h2><span className="text-xs text-muted">porsi</span></CardHead>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-2">
            {LEVELS.map((l) => <Tile key={l.id} n={sum.levels.get(l.id) || 0} label={l.label} style={{ background: l.bg, color: l.fg }} />)}
          </div>
        </Card>
        <Card pad>
          <CardHead><h2>Tipe Seblak</h2><span className="text-xs text-muted">porsi</span></CardHead>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-2">
            {s.data.settings.tipes.map((t) => <Tile key={t} n={sum.tipes.get(t) || 0} label={t} className="bg-sel text-navy" />)}
          </div>
        </Card>
        <Card pad>
          <CardHead><h2>Topping Terlaris</h2></CardHead>
          {sum.toppings.length ? <div className="flex flex-col gap-1.5">{sum.toppings.slice(0, 6).map(([n, q]) => <KV key={n} k={n} v={`${q} porsi`} />)}</div> : <NoData />}
        </Card>
        <Card pad className={cn(low.length && 'border-[#F3C4C4] bg-[#FFFBFB]')}>
          <CardHead><h2>Stok Bahan Menipis</h2></CardHead>
          {low.length ? <div className="flex flex-col gap-1.5">{low.map((i) => <KV key={i.id} k={i.name} v={`${qtyFmt(i.stock)} ${i.unit}`} vClass="text-danger" />)}</div> : <NoData>Semua bahan aman.</NoData>}
        </Card>
      </div>
    </div>
  );
}
