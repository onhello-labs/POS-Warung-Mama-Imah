'use client';
/*
 * PERUBAHAN:
 * - Menambah jenis cetak "kitchen" untuk struk dapur (KitchenTicket).
 */
/** Isi yang dicetak (struk / label barcode). Tersembunyi di layar, tampil hanya saat print. */
import Receipt from './Receipt';
import KitchenTicket from './KitchenTicket';

export default function PrintRoot({ job }) {
  return (
    <div id="print-root" className="hidden print:block">
      {job && job.kind === 'receipt' && <Receipt biz={job.biz} sale={job.sale} channels={job.channels} print />}
      {job && job.kind === 'kitchen' && <KitchenTicket biz={job.biz} sale={job.sale} channels={job.channels} print />}
      {job && job.kind === 'labels' && Array.from({ length: job.copies }, (_, i) => (
        <div key={i} className="w-[54mm] break-after-page p-[2mm] text-center font-sans">
          <div className="text-[11px] font-bold">{job.name}</div>
          {/* SVG dibuat oleh JsBarcode dari kode barcode */}
          <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: job.svg }} />
          <div className="text-xs font-extrabold">{job.price}</div>
        </div>
      ))}
    </div>
  );
}
