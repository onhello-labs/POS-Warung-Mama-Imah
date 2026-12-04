'use client';
/*
 * PERUBAHAN:
 * - FILE BARU: daftar pesanan dapur, dengan tombol "Struk Dapur" dan "Selesai".
 */
/** Modal PESANAN DAPUR: seblak yang sedang diproses, cetak struk dapur, tandai selesai. */
import { timeLabel } from '@/lib/core/format';
import { itemDetails } from '@/lib/domain/cart';
import { kitchenItems } from '@/lib/domain/kitchen';
import { invoiceNo } from '@/lib/ui/selectors';
import { dapur } from '@/lib/actions/dapur';
import { orderLabel } from '../Receipt';
import { icon } from '../icons';
import { Modal, Btn, Badge, Card, EmptyText } from '../ui';

function KitchenOrder({ sale, channels }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-navy text-lg font-extrabold text-white">{sale.queue}</div>
        <div className="flex-1">
          <div className="font-bold">{sale.customer || 'Tanpa nama'} <span className="text-xs font-normal text-muted">· {orderLabel(sale, channels)}</span></div>
          <div className="text-xs text-muted">{timeLabel(sale.ts)} · {invoiceNo(sale)}</div>
        </div>
        <Badge tone="warn">Diproses</Badge>
      </div>

      <ul className="flex flex-col gap-2 rounded-xl bg-head px-3.5 py-3">
        {kitchenItems(sale).map((it, idx) => (
          <li key={idx}>
            <div className="font-bold">{it.qty}x {it.name}</div>
            {itemDetails(it).map((d, k) => <div key={k} className="text-[13px] text-muted">{d}</div>)}
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-end gap-2">
        <Btn size="sm" onClick={() => dapur.print(sale.id)}>{icon.print(16)}Struk Dapur</Btn>
        <Btn size="sm" variant="primary" onClick={() => dapur.finish(sale.id)}>{icon.check(16)}Selesai</Btn>
      </div>
    </Card>
  );
}

export default function DapurModal({ s }) {
  const { list, loading } = s.dapur;
  const channels = s.data.settings.channels;

  return (
    <Modal size="lg" lead={icon.kitchen(26)} title="Pesanan Dapur" sub={`${list.length} pesanan seblak sedang diproses · urut dari yang paling lama`}>
      {loading && !list.length && <EmptyText>Memuat…</EmptyText>}
      {!loading && !list.length && <EmptyText>Tidak ada pesanan yang sedang diproses.</EmptyText>}
      <div className="flex flex-col gap-3">
        {list.map((sale) => <KitchenOrder key={sale.id} sale={sale} channels={channels} />)}
      </div>
    </Modal>
  );
}
