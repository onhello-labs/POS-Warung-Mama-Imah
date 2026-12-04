'use client';
/*
 * PERUBAHAN:
 * - Menampilkan label "Diproses" pada transaksi yang masih dimasak di dapur.
 */
/** Layar RIWAYAT TRANSAKSI: daftar per tanggal, struk, refund, cetak ulang. */
import { useEffect } from 'react';
import { useAppState, getState, patch } from '@/lib/core/store';
import { rp, isoDay, parseDay, dateLabel, timeLabel } from '@/lib/core/format';
import { payLabel } from '@/lib/domain/defaults';
import { onTableChange } from '@/lib/data/repo';
import { invoiceNo, channelLabel } from '@/lib/ui/selectors';
import { trx, loadTrx } from '@/lib/actions/trx';
import { isInProcess } from '@/lib/domain/kitchen';
import Receipt from '../Receipt';
import { icon } from '../icons';
import { Btn, Field, SearchBox, GroupHead, TRow, Badge, Empty, EmptyText, CenterBox, PageHead } from '../ui';

export default function TransaksiScreen() {
  const s = useAppState();

  useEffect(() => {
    patch('trx', { date: getState().trx.date || isoDay() });
    loadTrx();
    return onTableChange('sales', loadTrx);
  }, []);

  const { q, list, sel, date, loading } = s.trx;
  const query = q.trim().toLowerCase();
  const channels = s.data.settings.channels;
  const rows = list.filter((t) => !query || invoiceNo(t).toLowerCase().includes(query) || (t.customer || '').toLowerCase().includes(query) || String(t.queue).toLowerCase() === query);
  const okSum = list.filter((t) => t.status === 'ok').reduce((a, t) => a + Number(t.total), 0);
  const selected = list.find((t) => t.id === sel);
  const isToday = date === isoDay();

  return (
    <div className="flex min-h-0 min-w-0 flex-1 max-md:flex-col max-md:overflow-y-auto">
      <section className="flex min-h-0 w-[420px] shrink-0 flex-col border-r border-line bg-white max-lg:w-[340px] max-md:max-h-[50vh] max-md:w-full max-md:border-b max-md:border-r-0">
        <div className="flex flex-col gap-3 px-4 pb-3 pt-5">
          <PageHead title="Riwayat Transaksi" />
          <div className="flex items-center gap-2">
            <Btn square aria-label="Hari sebelumnya" onClick={() => trx.shift(-1)}>{icon.left()}</Btn>
            <Field type="date" className="flex-1" value={date} max={isoDay()} aria-label="Tanggal" onChange={(e) => trx.date(e.target.value)} />
            <Btn square aria-label="Hari berikutnya" onClick={() => trx.shift(1)} disabled={isToday}>{icon.right()}</Btn>
            {!isToday && <Btn onClick={trx.today}>Hari ini</Btn>}
          </div>
          <SearchBox className="w-full" value={q} placeholder="Cari no. invoice, antrian, pelanggan" aria-label="Cari transaksi" onChange={(e) => trx.search(e.target.value)} />
        </div>
        <GroupHead>
          <span>{isToday ? 'Hari ini · ' : ''}{dateLabel(parseDay(date))}</span>
          <span className="text-muted">{list.length} trx · {rp(okSum)}</span>
        </GroupHead>
        <div className="scroll-area flex-1">
          {loading && !list.length && <EmptyText>Memuat…</EmptyText>}
          {rows.map((t) => (
            <TRow key={t.id} on={t.id === sel} onClick={() => trx.select(t.id)}>
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sel text-xs font-extrabold text-navy">{t.queue}</div>
              <div className="flex-1">
                <div className="font-bold">{rp(t.total)}</div>
                <div className="text-xs text-muted">
                  {timeLabel(t.ts)} · {invoiceNo(t)} · {t.channel !== 'warung' ? channelLabel(channels, t.channel) : payLabel(t.method)}{t.customer ? ' · ' + t.customer : ''}
                </div>
              </div>
              {isInProcess(t) && <Badge tone="warn">Diproses</Badge>}
              {t.status === 'refund' ? <Badge tone="bad">Refund</Badge> : <Badge>Lunas</Badge>}
            </TRow>
          ))}
          {!loading && !rows.length && <EmptyText>{list.length ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi di tanggal ini.'}</EmptyText>}
        </div>
      </section>
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        {selected ? (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-6 py-[18px]">
              <div className="flex-1">
                <div className="text-lg font-extrabold">{invoiceNo(selected)}</div>
                <div className="text-[13px] text-muted">{dateLabel(selected.ts)} · {timeLabel(selected.ts)} · {channelLabel(channels, selected.channel)}</div>
                {selected.status === 'refund' && (
                  <div className="text-xs font-bold text-danger">
                    Refund {selected.refund_ts ? dateLabel(selected.refund_ts) + ' ' + timeLabel(selected.refund_ts) : ''}{selected.refund_reason ? ' · ' + selected.refund_reason : ''}
                  </div>
                )}
              </div>
              <Btn variant="danger" onClick={trx.refund} disabled={selected.status === 'refund'}>{selected.status === 'refund' ? 'Sudah di-refund' : 'Refund'}</Btn>
              <Btn onClick={trx.print}>{icon.print()}Cetak Ulang</Btn>
            </div>
            <div className="scroll-area flex flex-1 items-start justify-center bg-receipt py-6">
              <Receipt biz={s.data.settings.biz} sale={selected} channels={channels} />
            </div>
          </>
        ) : (
          <CenterBox className="flex-1"><Empty title="Pilih transaksi" text="Struknya akan tampil di sini." /></CenterBox>
        )}
      </section>
    </div>
  );
}
