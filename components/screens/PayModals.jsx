'use client';
/*
 * PERUBAHAN:
 * - Keypad: tombol angka lebih besar, lebar maksimal 340px (tidak melebar ke samping).
 * - CashButton / CashPanel: uang cepat Uang pas, 10rb, 50rb, 100rb (tiap klik menambah) dengan animasi,
 * - plus "Ulangi dari nol".
 * - Tombol silang dipindah ke pojok kanan atas modal.
 * - DoneModal: ceklis di tengah dan lebih besar; ada info dapur dan tombol "Cetak Struk Dapur".
 * - Dipecah jadi komponen kecil: BillSummary, QrisInfo, TransferInfo, OjolInfo, SummaryRow, HeldRow.
 */
/** Modal pembayaran, "pembayaran berhasil", dan pesanan tersimpan. */
import { useEffect, useState } from 'react';
import { rp, num, timeLabel } from '@/lib/core/format';
import { PAY_METHODS, CASH_NOTES, orderTypeLabel, payLabel } from '@/lib/domain/defaults';
import { emptyCart, cartTotals } from '@/lib/domain/cart';
import { needsKitchen } from '@/lib/domain/kitchen';
import { catalogOf, totalsOf, invoiceNo, channelLabel } from '@/lib/ui/selectors';
import { pay, done, held, isOjol, canConfirm } from '@/lib/actions/pay';
import { closeModal } from '@/lib/actions/ui';
import Receipt from '../Receipt';
import { icon } from '../icons';
import { Backdrop, Modal, CloseBtn, Btn, Chip, Card, Lbl, ListRow, EmptyText, cn, dialogClass } from '../ui';

/* ---------- tata letak bersama (bayar & berhasil) ---------- */
const payDialog = cn(dialogClass, 'relative h-[min(660px,100%)] w-[900px] flex-row max-md:h-auto max-md:flex-col max-md:overflow-y-auto max-sm:h-full');
const payLeft = 'flex w-[400px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-line-2 p-6 max-md:w-full max-md:overflow-visible max-md:border-r-0';
const payRight = 'flex min-w-0 flex-1 flex-col gap-3.5 bg-head p-6';

/** "100000" → "100rb", "12500" → "12.500" */
const shortRp = (v) => (v % 1000 ? num(v) : num(v / 1000) + 'rb');

/* ================= MODAL BAYAR ================= */

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'];

/** Kalkulator: ukuran tombol tetap (tidak melebar ke samping) dan muat di panel. */
function Keypad() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3">
      <div className="grid w-full max-w-[340px] grid-cols-3 gap-3">
        {KEYPAD.map((k) => (
          <button
            key={k}
            type="button"
            aria-label={k === 'del' ? 'Hapus angka' : k}
            onClick={() => pay.key(k)}
            className={cn(
              'flex aspect-[4/3] items-center justify-center rounded-2xl border border-line bg-white text-[28px] font-bold text-ink',
              'shadow-[0_1px_0_rgba(15,23,42,.06)] transition-transform hover:bg-soft active:scale-95 motion-reduce:transition-none',
              k === 'del' && 'text-danger',
            )}
          >{k === 'del' ? '⌫' : k}</button>
        ))}
      </div>
      <div className="text-center text-xs text-muted">Bisa ketik angka di keyboard · Enter untuk konfirmasi</div>
    </div>
  );
}

/** Tombol uang cepat dengan animasi "pop" + label melayang (+10rb) setiap diklik. */
function CashButton({ label, burst, onClick }) {
  const [bursts, setBursts] = useState([]);
  const handleClick = () => {
    onClick();
    const id = Date.now() + Math.random();
    setBursts((b) => [...b, id]);
    // hapus label melayang setelah animasinya selesai
    setTimeout(() => setBursts((b) => b.filter((x) => x !== id)), 800);
  };
  return (
    <Chip className="relative justify-center overflow-visible font-bold active:scale-95" onClick={handleClick}>
      <span key={bursts.at(-1)} className="animate-pop motion-reduce:animate-none">{label}</span>
      {burst && bursts.map((id) => (
        <span key={id} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 animate-float-up rounded-full bg-ok px-2 py-0.5 text-xs font-bold text-white motion-reduce:hidden">
          {burst}
        </span>
      ))}
    </Chip>
  );
}

function CashPanel({ cash, total }) {
  const enough = cash >= total;
  return (
    <>
      <div className="rounded-[14px] border-[1.5px] border-navy px-4 py-2.5">
        <div className="text-xs font-bold text-muted">Uang diterima</div>
        {/* key = nilai uang → animasi "bump" setiap nominal berubah */}
        <div key={cash} className="origin-left animate-bump text-[28px] font-extrabold motion-reduce:animate-none">{rp(cash)}</div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <CashButton label="Uang pas" onClick={pay.exact} />
        {CASH_NOTES.map((v) => (
          <CashButton key={v} label={shortRp(v)} burst={'+' + shortRp(v)} onClick={() => pay.addCash(v)} />
        ))}
      </div>
      <div className={cn('flex items-center justify-between rounded-xl px-4 py-3 font-bold', enough ? 'bg-ok-bg text-ok-ink' : 'bg-danger-bg text-danger')}>
        <span>{enough ? 'Kembalian' : 'Kurang'}</span><b className="text-xl">{rp(Math.abs(cash - total))}</b>
      </div>
      {cash > 0 && (
        <button type="button" className="self-start text-xs font-bold text-muted underline" onClick={() => pay.key('clear')}>Ulangi dari nol</button>
      )}
    </>
  );
}

const infoBox = 'flex flex-1 flex-col items-center justify-center gap-3 text-center';

function QrisInfo({ biz, total }) {
  return (
    <div className={infoBox}>
      <div className="flex size-60 items-center justify-center overflow-hidden rounded-2xl border border-chip bg-white p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {biz.qris ? <img src={biz.qris} alt="QRIS toko" className="size-full object-contain" /> : <span className="text-[13px] text-muted">Gambar QRIS belum diunggah.<br />Atur di Pengaturan.</span>}
      </div>
      <b>Minta pelanggan scan QRIS</b>
      <div className="text-[13px] text-muted">Konfirmasi setelah notifikasi pembayaran <b>{rp(total)}</b> masuk.</div>
    </div>
  );
}

function TransferInfo({ biz, total }) {
  return (
    <div className={infoBox}>
      <b>Transfer Bank</b>
      <div className="whitespace-pre-line rounded-[14px] border border-chip bg-white px-6 py-4 text-base leading-[1.7]">{biz.bank || 'Rekening belum diisi.\nAtur di Pengaturan.'}</div>
      <div className="text-[13px] text-muted">Cek mutasi masuk <b>{rp(total)}</b> sebelum konfirmasi.</div>
    </div>
  );
}

function OjolInfo({ chName }) {
  return (
    <div className={infoBox}>
      <b>Pesanan {chName}</b>
      <div className="text-[13px] text-muted">Pastikan pesanan sudah diterima di aplikasi {chName}. Pembayaran tercatat sebagai “{payLabel('ojol')}”.</div>
    </div>
  );
}

function BillSummary({ t, cart, ojol, chName }) {
  const cust = cart.customer.trim();
  const parts = [
    ojol ? chName : orderTypeLabel(cart.orderType),
    cust,
    t.discount && 'diskon ' + rp(t.discount),
    t.ongkir && 'ongkir ' + rp(t.ongkir),
  ].filter(Boolean);
  return (
    <div className="rounded-2xl bg-navy px-5 py-4 text-white">
      <div className="text-[13px] text-[#F0CFCF]">Total tagihan · {t.count} item</div>
      <div className="my-0.5 text-[34px] font-extrabold">{rp(t.total)}</div>
      <div className="text-xs text-[#F0CFCF]">{parts.join(' · ')}</div>
    </div>
  );
}

export function PayModal({ s }) {
  useEffect(() => {
    document.addEventListener('keydown', pay.keydown);
    return () => document.removeEventListener('keydown', pay.keydown);
  }, []);

  const t = totalsOf(s);
  const ojol = isOjol(s);
  const method = ojol ? 'ojol' : s.pay.method;
  const cash = Number(s.pay.cash || 0);
  const biz = s.data.settings.biz;
  const chName = channelLabel(s.data.settings.channels, s.cart.channel);

  const RIGHT_PANEL = {
    cash: <Keypad />,
    qris: <QrisInfo biz={biz} total={t.total} />,
    tf: <TransferInfo biz={biz} total={t.total} />,
    ojol: <OjolInfo chName={chName} />,
  };

  return (
    <Backdrop onClose={closeModal}>
      <div className={payDialog} role="dialog" aria-label="Pembayaran">
        {/* Tombol tutup: pojok kanan atas, di atas kalkulator */}
        <CloseBtn onClick={closeModal} className="absolute right-4 top-4 z-10" />

        <div className={payLeft}>
          <div className="text-xl font-extrabold max-md:pr-14">Pembayaran</div>
          <BillSummary t={t} cart={s.cart} ojol={ojol} chName={chName} />
          {!ojol && (
            <div>
              <Lbl>Metode Pembayaran</Lbl>
              <div className="flex items-center gap-2">
                {PAY_METHODS.map((m) => <Chip key={m.id} on={method === m.id} className="flex-1 justify-center" onClick={() => pay.method(m.id)}>{m.label}</Chip>)}
              </div>
            </div>
          )}
          {method === 'cash' && <CashPanel cash={cash} total={t.total} />}
        </div>

        <div className={cn(payRight, 'pt-[76px] max-md:pt-6')}>
          {RIGHT_PANEL[method] || RIGHT_PANEL.ojol}
          <Btn size="lg" variant="primary" onClick={pay.confirm} disabled={!canConfirm(s)}>
            {s.pay.busy ? 'Menyimpan…' : <>{icon.check()}Konfirmasi Pembayaran</>}
          </Btn>
        </div>
      </div>
    </Backdrop>
  );
}

/* ================= PEMBAYARAN BERHASIL ================= */

const SummaryRow = ({ label, children, className }) => (
  <div className={cn('flex items-center justify-between gap-2 text-[13px]', className)}><span className="text-muted">{label}</span><b>{children}</b></div>
);

export function DoneModal({ s }) {
  const sale = s.done;
  if (!sale) return null;
  const st = s.data.settings;
  const forKitchen = needsKitchen(sale);

  return (
    <Backdrop>
      <div className={payDialog} role="dialog" aria-label="Pembayaran berhasil">
        <div className={payLeft}>
          <div className="flex flex-col items-center gap-2 pt-2 text-center">
            <div className="flex size-24 animate-check-in items-center justify-center rounded-full bg-ok-bg text-ok ring-8 ring-ok-bg/50 motion-reduce:animate-none">
              {icon.check(52)}
            </div>
            <div className="mt-1 text-2xl font-extrabold">Pembayaran berhasil</div>
            <div className="text-[13px] text-muted">{invoiceNo(sale)} · Antrian {sale.queue} · {payLabel(sale.method)}</div>
          </div>
          <Card pad>
            <SummaryRow label="Total">{rp(sale.total)}</SummaryRow>
            {sale.method === 'cash' && (
              <>
                <SummaryRow label="Diterima" className="mt-1.5">{rp(sale.paid)}</SummaryRow>
                <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-dashed border-chip pt-2.5 text-xl font-extrabold text-ok"><span>Kembalian</span><span>{rp(sale.change)}</span></div>
              </>
            )}
          </Card>
          {forKitchen && (
            <div className="flex items-center gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-[13px] font-semibold text-warn">
              {icon.kitchen(18)} Seblak masuk dapur · status: sedang diproses
            </div>
          )}
          <div className="flex-1" />
          {forKitchen && <Btn size="lg" onClick={done.printKitchen}>{icon.kitchen()}Cetak Struk Dapur</Btn>}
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

/* ================= PESANAN DISIMPAN ================= */

function HeldRow({ h, catalog, channels }) {
  const t = cartTotals({ ...emptyCart(), ...h.cart }, catalog);
  const where = h.cart.channel !== 'warung' ? channelLabel(channels, h.cart.channel) : orderTypeLabel(h.cart.orderType);
  return (
    <ListRow>
      <div className="flex-1">
        <div className="font-bold">{h.cart.customer || 'Tanpa nama'} <span className="text-xs font-normal text-muted">· {where}</span></div>
        <div className="text-xs text-muted">{timeLabel(h.created_at)} · {t.count} item · {t.lines.map((l) => l.name).join(', ').slice(0, 60)}</div>
      </div>
      <b>{rp(t.total)}</b>
      <Btn square aria-label="Hapus" onClick={() => held.remove(h.id)}>{icon.trash()}</Btn>
      <Btn onClick={() => held.resume(h.id)}>Lanjutkan</Btn>
    </ListRow>
  );
}

export function HeldModal({ s }) {
  const catalog = catalogOf(s);
  const list = s.data.held;
  return (
    <Modal size="md" title="Pesanan Disimpan" sub="Belum dibayar · lanjutkan untuk menambah item atau membayar">
      {list.length
        ? list.map((h) => <HeldRow key={h.id} h={h} catalog={catalog} channels={s.data.settings.channels} />)
        : <EmptyText>Tidak ada pesanan tersimpan.</EmptyText>}
    </Modal>
  );
}
