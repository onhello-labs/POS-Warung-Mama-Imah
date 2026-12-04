/*
 * PERUBAHAN:
 * - Kertas struk dipisah jadi komponen Paper, dipakai juga oleh struk dapur.
 * - Row, Hr, dan orderLabel di-export supaya bisa dipakai file lain.
 */
/** Struk thermal (58/80 mm) — dipakai untuk pratinjau dan cetak. */
import { num, dateLabel, timeLabel } from '@/lib/core/format';
import { itemUnit, itemDetails } from '@/lib/domain/cart';
import { orderTypeLabel, payLabel } from '@/lib/domain/defaults';
import { invoiceNo, channelLabel } from '@/lib/ui/selectors';
import { DEFAULT_LOGO } from '@/lib/ui/logo';
import { cn } from './ui';

export const Row = ({ l, r, className }) => (
  <div className={cn('flex justify-between gap-2', className)}><span>{l}</span><span className="text-right">{r}</span></div>
);
export const Hr = () => <div className="my-2.5 border-t border-dashed border-[#111]" />;

/** Kertas thermal 58/80 mm: lebar layar (pratinjau) atau mm (cetak). */
export function Paper({ biz, print = false, children }) {
  const wide = biz.paper === '80';
  const width = print ? (wide ? '76mm' : '54mm') : (wide ? '300px' : '232px');
  return (
    <div
      className={cn(
        'relative shrink-0 bg-white px-3.5 pb-[22px] pt-[18px] font-mono leading-[1.45] text-[#111] shadow-[0_1px_3px_rgba(15,23,42,.12)]',
        print && 'px-[1mm] py-0 shadow-none',
      )}
      style={{ width, fontSize: wide ? 12 : 11 }}
    >{children}</div>
  );
}

/** Baris "Makan di tempat" / nama saluran */
export const orderLabel = (sale, channels) =>
  (sale.channel && sale.channel !== 'warung' ? channelLabel(channels, sale.channel) : orderTypeLabel(sale.order_type));

export default function Receipt({ biz, sale, channels = [], print = false }) {
  const count = (sale.items || []).reduce((a, i) => a + Number(i.qty), 0);

  return (
    <Paper biz={biz} print={print}>
      {sale.status === 'refund' && (
        <div className="absolute left-1/2 top-[120px] -translate-x-1/2 -rotate-[14deg] border-2 border-danger px-3 py-0.5 text-lg font-semibold tracking-[2px] text-danger">REFUND</div>
      )}
      <div className="flex flex-col items-center gap-0.5 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {biz.showLogo && <img className="mb-1.5 size-14 object-cover contrast-[1.2] grayscale" src={biz.logo || DEFAULT_LOGO} alt="Logo" />}
        <div className="text-[1.25em] font-semibold uppercase">{biz.name || 'Nama Bisnis'}</div>
        {biz.address && <div className="whitespace-pre-line">{biz.address}</div>}
        {biz.phone && <div>Telp {biz.phone}</div>}
      </div>
      <Hr />
      <Row l={invoiceNo(sale)} r={'Antrian ' + sale.queue} />
      <div>{dateLabel(sale.ts)} {timeLabel(sale.ts)}</div>
      <div>{orderLabel(sale, channels)}</div>
      {sale.kasir && <div>Kasir: {sale.kasir}</div>}
      {sale.customer && <div>Pemesan: {sale.customer}</div>}
      <Hr />
      {(sale.items || []).map((i, idx) => (
        <div key={idx} className="mb-2">
          <div className="font-bold">{i.name}</div>
          {itemDetails(i).map((d, k) => <div key={k} className="pl-2">{d}</div>)}
          <Row l={`${i.qty} x ${num(itemUnit(i))}`} r={num(itemUnit(i) * i.qty)} />
        </div>
      ))}
      <Hr />
      <Row l="Total item" r={count} />
      {(sale.discount || sale.ongkir) ? <Row l="Subtotal" r={num(sale.subtotal)} /> : null}
      {sale.discount ? <Row l={'Diskon' + (sale.disc_label ? ' ' + sale.disc_label : '')} r={'-' + num(sale.discount)} /> : null}
      {sale.ongkir ? <Row l="Ongkir" r={num(sale.ongkir)} /> : null}
      <Row l="TOTAL" r={num(sale.total)} className="mt-0.5 text-[1.2em] font-semibold" />
      <Row l={payLabel(sale.method)} r={num(sale.paid)} />
      {sale.method === 'cash' && <Row l="Kembali" r={num(sale.change)} />}
      <Hr />
      <div className="whitespace-pre-line text-center">{biz.footer || ''}</div>
      {/* Kredit pembuat: sengaja ditulis tetap, tidak ikut pengaturan */}
      <Hr />
      <div className="text-center">
        <div>Created by :</div>
        <div>@onhello.labs on ig</div>
        <div>onhello.labs@gmail.com</div>
        <div>Contact For Business</div>
      </div>
    </Paper>
  );
}
