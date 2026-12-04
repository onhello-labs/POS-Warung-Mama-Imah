/*
 * PERUBAHAN:
 * - FILE BARU: struk dapur (nomor antrian besar, hanya item seblak, tanpa harga).
 */
/** Struk DAPUR: hanya item seblak yang perlu dimasak, tanpa harga, keterangan dibuat besar. */
import { dateLabel, timeLabel } from '@/lib/core/format';
import { itemDetails } from '@/lib/domain/cart';
import { kitchenItems } from '@/lib/domain/kitchen';
import { invoiceNo } from '@/lib/ui/selectors';
import { Paper, Hr, orderLabel } from './Receipt';

export default function KitchenTicket({ biz, sale, channels = [], print = false }) {
  const items = kitchenItems(sale);
  const portions = items.reduce((a, i) => a + Number(i.qty), 0);

  return (
    <Paper biz={biz} print={print}>
      <div className="text-center">
        <div className="font-semibold tracking-[2px]">STRUK DAPUR</div>
        <div className="mt-1 text-[2.4em] font-bold leading-none">{sale.queue}</div>
        <div className="mt-1 font-semibold uppercase">{orderLabel(sale, channels)}</div>
        {sale.customer && <div className="text-[1.15em] font-bold">{sale.customer}</div>}
      </div>
      <Hr />
      <div>{invoiceNo(sale)}</div>
      <div>{dateLabel(sale.ts)} {timeLabel(sale.ts)}</div>
      <Hr />
      {items.map((it, idx) => (
        <div key={idx} className="mb-2.5">
          <div className="text-[1.2em] font-bold">{it.qty}x {it.name}</div>
          {itemDetails(it).map((d, k) => (
            <div key={k} className={d.startsWith('Catatan') ? 'pl-2 font-bold' : 'pl-2'}>{d}</div>
          ))}
        </div>
      ))}
      <Hr />
      <div className="flex justify-between font-semibold"><span>Total porsi</span><span>{portions}</span></div>
      <div className="mt-1 text-center font-semibold">STATUS: SEDANG DIPROSES</div>
    </Paper>
  );
}
