'use client';
/** Modal pembayaran, "pembayaran berhasil", dan pesanan tersimpan. */
import { useEffect } from 'react';
import { rp, num, timeLabel } from '@/lib/core/format';
import { PAY_METHODS, orderTypeLabel, payLabel } from '@/lib/domain/defaults';
import { emptyCart, cartTotals } from '@/lib/domain/cart';
import { catalogOf, totalsOf, invoiceNo, channelLabel } from '@/lib/ui/selectors';
import { pay, done, held, quickCash, isOjol, canConfirm } from '@/lib/actions/pay';
import { closeModal } from '@/lib/actions/ui';
import Receipt from '../Receipt';
import { icon } from '../icons';
import { Backdrop, Modal, CloseBtn, Btn, Chip, Card, Lbl, ListRow, EmptyText, cn, dialogClass } from '../ui';

const payDialog = cn(dialogClass, 'h-[min(660px,100%)] w-[900px] flex-row max-md:h-auto max-md:flex-col max-md:overflow-y-auto max-sm:h-full');
const payLeft = 'flex w-[400px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-line-2 p-6 max-md:w-full max-md:overflow-visible max-md:border-r-0';
const payRight = 'flex min-w-0 flex-1 flex-col gap-3.5 bg-head p-6';

export function PayModal({ s }) {
  useEffect(() => {
    document.addEventListener('keydown', pay.keydown);
    return () => document.removeEventListener('keydown', pay.keydown);
  }, []);

  const t = totalsOf(s);
  const c = s.cart;
  const ojol = isOjol(s);
  const method = ojol ? 'ojol' : s.pay.method;
  const cash = Number(s.pay.cash || 0);
  const enough = cash >= t.total;
  const biz = s.data.settings.biz;
  const chName = channelLabel(s.data.settings.channels, c.channel);
  const cust = c.customer.trim();

  let right;
  if (method === 'cash') {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'];
    right = (
      <>
        <div className="grid flex-1 grid-cols-3 content-start gap-2.5">
          {keys.map((k) => (
            <button key={k} type="button" aria-label={k === 'del' ? 'Hapus angka' : k} onClick={() => pay.key(k)}
              className="h-16 rounded-xl border border-line bg-white text-[22px] font-bold hover:bg-soft">{k === 'del' ? '⌫' : k}</button>
          ))}
        </div>
        <div className="text-center text-xs text-muted">Bisa ketik angka di keyboard · Enter untuk konfirmasi</div>
      </>
    );
  } else {
    const info = 'flex flex-1 flex-col items-center justify-center gap-3 text-center';
    if (method === 'qris') {
      right = (
        <div className={info}>
          <div className="flex size-60 items-center justify-center overflow-hidden rounded-2xl border border-chip bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {biz.qris ? <img src={biz.qris} alt="QRIS toko" className="size-full object-contain" /> : <span className="text-[13px] text-muted">Gambar QRIS belum diunggah.<br />Atur di Pengaturan.</span>}
          </div>
          <b>Minta pelanggan scan QRIS</b>
          <div className="text-[13px] text-muted">Konfirmasi setelah notifikasi pembayaran <b>{rp(t.total)}</b> masuk.</div>
        </div>
      );
    } else if (method === 'tf') {
      right = (
        <div className={info}>
          <b>Transfer Bank</b>
          <div className="whitespace-pre-line rounded-[14px] border border-chip bg-white px-6 py-4 text-base leading-[1.7]">{biz.bank || 'Rekening belum diisi.\nAtur di Pengaturan.'}</div>
          <div className="text-[13px] text-muted">Cek mutasi masuk <b>{rp(t.total)}</b> sebelum konfirmasi.</div>
        </div>
      );
    } else {
      right = (
        <div className={info}>
          <b>Pesanan {chName}</b>
          <div className="text-[13px] text-muted">Pastikan pesanan sudah diterima di aplikasi {chName}. Pembayaran tercatat sebagai “{payLabel('ojol')}”.</div>
        </div>
      );
    }
  }

  return (
    <Backdrop onClose={closeModal}>
      <div className={payDialog} role="dialog" aria-label="Pembayaran">
        <div className={payLeft}>
          <div className="flex items-center justify-between gap-2"><div className="text-xl font-extrabold">Pembayaran</div><CloseBtn onClick={closeModal} /></div>
          <div className="rounded-2xl bg-navy px-5 py-4 text-white">
            <div className="text-[13px] text-[#B9C6D6]">Total tagihan · {t.count} item</div>
            <div className="my-0.5 text-[34px] font-extrabold">{rp(t.total)}</div>
            <div className="text-xs text-[#B9C6D6]">
              {ojol ? chName : orderTypeLabel(c.orderType)}{cust ? ' · ' + cust : ''}{t.discount ? ' · diskon ' + rp(t.discount) : ''}{t.ongkir ? ' · ongkir ' + rp(t.ongkir) : ''}
            </div>
          </div>
          {!ojol && (
            <div>
              <Lbl>Metode Pembayaran</Lbl>
              <div className="flex items-center gap-2">
                {PAY_METHODS.map((m) => <Chip key={m.id} on={method === m.id} className="flex-1 justify-center" onClick={() => pay.method(m.id)}>{m.label}</Chip>)}
              </div>
            </div>
          )}
          {method === 'cash' && (
            <>
              <div className="rounded-[14px] border-[1.5px] border-navy px-4 py-2.5">
                <div className="text-xs font-bold text-muted">Uang diterima</div>
                <div className="text-[28px] font-extrabold">{rp(cash)}</div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {quickCash(t.total).map((v, i) => (
                  <Chip key={v} className="justify-center" onClick={() => pay.quick(v)}>{i === 0 ? 'Uang pas' : v % 1000 ? num(v) : num(v / 1000) + 'rb'}</Chip>
                ))}
              </div>
              <div className={cn('flex items-center justify-between rounded-xl px-4 py-3 font-bold', enough ? 'bg-ok-bg text-[#166534]' : 'bg-[#FEF2F2] text-danger')}>
                <span>{enough ? 'Kembalian' : 'Kurang'}</span><b className="text-xl">{rp(Math.abs(cash - t.total))}</b>
              </div>
            </>
          )}
        </div>
        <div className={payRight}>
          {right}
          <Btn size="lg" variant="primary" onClick={pay.confirm} disabled={!canConfirm(s)}>
            {s.pay.busy ? 'Menyimpan…' : <>{icon.check()}Konfirmasi Pembayaran</>}
          </Btn>
        </div>
      </div>
    </Backdrop>
  );
}

export function DoneModal({ s }) {
  const sale = s.done;
  if (!sale) return null;
  const st = s.data.settings;
  return (
    <Backdrop>
      <div className={payDialog} role="dialog" aria-label="Pembayaran berhasil">
        <div className={payLeft}>
          <div className="flex size-16 items-center justify-center rounded-full bg-ok-bg text-ok">{icon.check(32)}</div>
          <div className="text-2xl font-extrabold">Pembayaran berhasil</div>
          <div className="text-[13px] text-muted">{invoiceNo(sale)} · Antrian {sale.queue} · {payLabel(sale.method)}</div>
          <Card pad>
            <div className="flex items-center justify-between gap-2 text-[13px]"><span className="text-muted">Total</span><b>{rp(sale.total)}</b></div>
            {sale.method === 'cash' && (
              <>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px]"><span className="text-muted">Diterima</span><b>{rp(sale.paid)}</b></div>
                <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-dashed border-chip pt-2.5 text-xl font-extrabold text-ok"><span>Kembalian</span><span>{rp(sale.change)}</span></div>
              </>
            )}
          </Card>
          <div className="flex-1" />
          <Btn size="lg" onClick={done.print}>{icon.print()}Cetak Struk</Btn>
          <Btn size="lg" variant="primary" onClick={done.newOrder} autoFocus>Pesanan Baru</Btn>
        </div>
        <div className="scroll-area flex min-w-0 flex-1 flex-col items-center bg-receipt p-6">
          <Receipt biz={st.biz} sale={sale} channels={st.channels} />
        </div>
      </div>
    </Backdrop>
  );
}

export function HeldModal({ s }) {
  const catalog = catalogOf(s);
  const rows = s.data.held.map((h) => {
    const t = cartTotals({ ...emptyCart(), ...h.cart }, catalog);
    return (
      <ListRow key={h.id}>
        <div className="flex-1">
          <div className="font-bold">{h.cart.customer || 'Tanpa nama'} <span className="text-xs font-normal text-muted">· {h.cart.channel !== 'warung' ? channelLabel(s.data.settings.channels, h.cart.channel) : orderTypeLabel(h.cart.orderType)}</span></div>
          <div className="text-xs text-muted">{timeLabel(h.created_at)} · {t.count} item · {t.lines.map((l) => l.name).join(', ').slice(0, 60)}</div>
        </div>
        <b>{rp(t.total)}</b>
        <Btn square aria-label="Hapus" onClick={() => held.remove(h.id)}>{icon.trash()}</Btn>
        <Btn onClick={() => held.resume(h.id)}>Lanjutkan</Btn>
      </ListRow>
    );
  });
  return (
    <Modal size="md" title="Pesanan Disimpan" sub="Belum dibayar · lanjutkan untuk menambah item atau membayar">
      {rows.length ? rows : <EmptyText>Tidak ada pesanan tersimpan.</EmptyText>}
    </Modal>
  );
}
