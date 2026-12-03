'use client';
/** Layar PENGELUARAN: catat biaya harian (belanja bahan, gas, gaji, dll). */
import { useEffect } from 'react';
import { useAppState } from '@/lib/core/store';
import { rp, num, isoDay, parseDay, dateLabel, monthLabel } from '@/lib/core/format';
import { EXPENSE_CATEGORIES } from '@/lib/domain/defaults';
import { onTableChange } from '@/lib/data/repo';
import { biaya, loadBiaya } from '@/lib/actions/biaya';
import { icon } from '../icons';
import { Btn, Field, Card, Chips, Chip, Lbl, FieldBlock, Form, Grid2, ListHead, ListRow, GroupHead, EmptyText, PageHead } from '../ui';

export default function BiayaScreen() {
  const s = useAppState();

  useEffect(() => {
    loadBiaya();
    return onTableChange('expenses', loadBiaya);
  }, []);

  const { month, list, form, saving } = s.biaya;
  const total = list.reduce((a, e) => a + Number(e.amount), 0);
  const byDay = new Map();
  list.forEach((e) => { if (!byDay.has(e.date)) byDay.set(e.date, []); byDay.get(e.date).push(e); });

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-6 pb-7 pt-5 max-md:overflow-y-auto max-md:p-4">
      <PageHead title="Pengeluaran" sub="Dipakai untuk menghitung laba bersih di laporan & WhatsApp." />
      <div className="flex min-h-0 flex-1 gap-4 max-md:flex-col max-md:overflow-y-auto">
        <Card pad className="w-[400px] shrink-0 self-start max-md:w-full">
          <Form>
            <h2>Catat Pengeluaran</h2>
            <Grid2>
              <FieldBlock label="Tanggal"><Field type="date" value={form.date} max={isoDay()} onChange={(e) => biaya.date(e.target.value)} /></FieldBlock>
              <FieldBlock label="Nominal (Rp) *">
                <Field inputMode="numeric" placeholder="0" value={form.amount ? num(form.amount) : ''} onChange={(e) => biaya.field('amount', e.target.value)} />
              </FieldBlock>
            </Grid2>
            <div>
              <Lbl>Kategori</Lbl>
              <Chips wrap>
                {EXPENSE_CATEGORIES.map((c) => <Chip key={c} small on={form.category === c} onClick={() => biaya.category(c)}>{c}</Chip>)}
              </Chips>
            </div>
            <FieldBlock label="Catatan">
              <Field value={form.note} placeholder="mis. cabai 2kg, kerupuk 5kg" onChange={(e) => biaya.field('note', e.target.value)} />
            </FieldBlock>
            <Btn size="lg" variant="primary" onClick={biaya.save} disabled={saving || !(Number(form.amount) > 0)}>{saving ? 'Menyimpan…' : 'Simpan Pengeluaran'}</Btn>
          </Form>
        </Card>
        <Card className="scroll-area flex-1">
          <ListHead>
            <div className="flex items-center gap-2">
              <Field small type="month" value={month} aria-label="Bulan" onChange={(e) => biaya.month(e.target.value)} />
              <b className="whitespace-nowrap">{monthLabel(parseDay(month + '-01'))}</b>
            </div>
            <b className="text-warn">{rp(total)}</b>
          </ListHead>
          {byDay.size ? [...byDay].map(([date, rows]) => (
            <div key={date}>
              <GroupHead><span>{dateLabel(parseDay(date))}</span><span className="text-muted">{rp(rows.reduce((a, e) => a + Number(e.amount), 0))}</span></GroupHead>
              {rows.map((e) => (
                <ListRow key={e.id}>
                  <div className="flex-1">
                    <div className="text-[13px] font-bold">{e.category}</div>
                    {e.note && <div className="text-xs text-muted">{e.note}</div>}
                  </div>
                  <b>{rp(e.amount)}</b>
                  <Btn size="sm" square aria-label="Hapus" onClick={() => biaya.remove(e.id)}>{icon.trash(16)}</Btn>
                </ListRow>
              ))}
            </div>
          )) : <EmptyText>Belum ada pengeluaran bulan ini.</EmptyText>}
        </Card>
      </div>
    </div>
  );
}
