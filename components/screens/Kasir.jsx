"use client";
/** Layar KASIR: katalog produk + keranjang. */
import { useAppState } from "@/lib/core/store";
import { rp, num, dateLabel, initials } from "@/lib/core/format";
import { ORDER_TYPES } from "@/lib/domain/defaults";
import { qtyInCart, priceOf, itemDetails } from "@/lib/domain/cart";
import { remainingStock, portionsLeft } from "@/lib/domain/inventory";
import { totalsOf, activeChannels, categoriesOf } from "@/lib/ui/selectors";
import { kasir } from "@/lib/actions/kasir";
import { pay, held } from "@/lib/actions/pay";
import { icon } from "../icons";
import {
  Btn,
  Chips,
  Chip,
  Pill,
  Segmented,
  Stepper,
  SearchBox,
  Lbl,
  Empty,
  PTile,
  cn,
} from "../ui";

const tagBase =
  "absolute bottom-2 left-2 rounded-md bg-white px-[7px] py-[3px] text-[11px] font-bold tracking-normal text-warn";
const tagOut = "bg-danger text-white";

function ProductCard({ p, s, ingById }) {
  const inCart = qtyInCart(s.cart, p.id);
  const left = remainingStock(p, inCart);
  const disabled = !p.active || left <= 0;
  let tag = null;
  if (!p.active)
    tag = <span className={cn(tagBase, tagOut)}>Tidak dijual</span>;
  else if (p.track_stock && Number(p.stock) <= 0)
    tag = <span className={cn(tagBase, tagOut)}>Habis</span>;
  else if (p.track_stock && Number(p.stock) <= 5)
    tag = <span className={tagBase}>Sisa {num(p.stock)}</span>;
  else if (p.kind === "variant") {
    const portions = portionsLeft(p, ingById);
    if (portions <= 5)
      tag = (
        <span className={cn(tagBase, portions <= 0 && tagOut)}>
          {portions <= 0 ? "Bahan habis" : "± " + portions + " porsi"}
        </span>
      );
  }
  const isVariant = p.kind === "variant";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => kasir.tap(p.id)}
      className="relative flex flex-col gap-2 rounded-2xl border border-line bg-white p-2.5 text-left hover:border-navy hover:shadow-[0_2px_0_rgba(128,9,9,.08)] disabled:border-line disabled:opacity-55 disabled:shadow-none"
    >
      <PTile variant={isVariant} src={p.image}>
        {!p.image && initials(p.name)}
        {inCart > 0 && (
          <span className="absolute right-2 top-2 flex h-[26px] min-w-[26px] items-center justify-center rounded-full bg-navy px-1.5 text-[13px] font-bold text-white">
            {inCart}
          </span>
        )}
        {tag}
      </PTile>
      <div className="min-h-9 text-sm font-bold leading-[1.25]">{p.name}</div>
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-sm font-bold text-navy">
          {p.custom ? "mulai " : ""}
          {rp(priceOf(p, s.cart.channel))}
        </span>
        {isVariant && (
          <span
            className={cn(
              "whitespace-nowrap rounded-md bg-warn-bg px-[7px] py-[3px] text-[11px] font-bold text-warn",
              p.custom && "bg-navy text-white",
            )}
          >
            {p.custom ? "Racik" : "Varian"}
          </span>
        )}
      </div>
    </button>
  );
}

function Catalog({ s }) {
  const { cat, q } = s.kasir;
  const query = q.trim().toLowerCase();
  const products = s.data.products;
  const cats = categoriesOf(products);
  const ingById = new Map(s.data.ingredients.map((i) => [i.id, i]));
  const match = (p) =>
    !query ||
    p.name.toLowerCase().includes(query) ||
    p.category.toLowerCase().includes(query) ||
    (p.barcode || "") === query;
  const chipItems = [
    { id: "all", label: "Semua", count: products.length },
    ...cats.map((c) => ({
      id: c,
      label: c,
      count: products.filter((p) => p.category === c).length,
    })),
  ];

  const sections = cats
    .filter((c) => cat === "all" || cat === c)
    .map((c) => {
      const list = products.filter((p) => p.category === c && match(p));
      if (!list.length) return null;
      const variant = list.some((p) => p.kind === "variant");
      return (
        <div key={c}>
          <div className="mb-2.5 mt-0.5 flex items-baseline gap-2.5">
            <h2>{c}</h2>
            <span className="text-[13px] text-muted">
              {variant
                ? "Pilih level pedas & tipe"
                : "Ketuk untuk langsung tambah"}
            </span>
          </div>
          <div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 max-sm:grid-cols-[repeat(auto-fill,minmax(130px,1fr))]">
            {list.map((p) => (
              <ProductCard key={p.id} p={p} s={s} ingById={ingById} />
            ))}
          </div>
        </div>
      );
    })
    .filter(Boolean);

  const heldCount = s.data.held.length;
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-3.5 px-6 pt-5 max-md:px-3.5 max-md:pt-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <h1>Kasir</h1>
          <div className="text-[13px] text-muted">
            Outlet: {s.data.settings.biz.name} · {dateLabel(new Date())}
          </div>
        </div>
        {heldCount > 0 && (
          <Btn onClick={held.open}>
            {icon.pause()}Disimpan <Pill>{heldCount}</Pill>
          </Btn>
        )}
        <Btn onClick={kasir.scan} title="Scan barcode pakai kamera">
          {icon.scan()}Scan
        </Btn>
        <SearchBox
          label="Cari menu"
          value={q}
          placeholder="Cari menu / barcode…"
          onChange={(e) => kasir.search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") kasir.searchEnter(e.currentTarget.value);
          }}
        />
      </div>
      <Chips>
        {chipItems.map((it) => (
          <Chip key={it.id} on={it.id === cat} onClick={() => kasir.cat(it.id)}>
            {it.label} <span className="text-xs opacity-75">{it.count}</span>
          </Chip>
        ))}
      </Chips>
      <div className="scroll-area min-h-0 flex-1 pb-6 max-md:pb-[90px]">
        {sections.length ? (
          sections
        ) : (
          <div className="px-5 py-12 text-center text-sm text-muted">
            {query
              ? `Menu “${q}” tidak ditemukan.`
              : "Belum ada menu. Tambahkan di halaman Menu."}
          </div>
        )}
      </div>
    </section>
  );
}

function CartLine({ l, s }) {
  const p = l.product;
  const atMax = p && remainingStock(p, qtyInCart(s.cart, p.id)) <= 0;
  return (
    <div
      className={cn(
        "flex flex-col gap-2 border-b border-line-2 px-5 py-3",
        !l.valid && "bg-[#FFF7F7]",
      )}
    >
      <button
        type="button"
        className="flex w-full items-start gap-2.5 text-left"
        onClick={() => kasir.editLine(l.key)}
      >
        <div className="flex-1">
          <div className="font-bold">{l.name}</div>
          {itemDetails(l).map((d, i) => (
            <div key={i} className="text-xs text-muted">
              {d}
            </div>
          ))}
          {!l.valid && (
            <div className="text-xs font-bold text-danger">
              Produk tidak tersedia, hapus dari pesanan
            </div>
          )}
          {l.level && (
            <div className="text-xs font-bold text-blue">Ubah varian</div>
          )}
        </div>
        <div className="whitespace-nowrap font-bold">{rp(l.total)}</div>
      </button>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">@ {rp(l.unit)}</span>
        <Stepper
          value={l.qty}
          label={l.name}
          onDec={() => kasir.dec(l.key)}
          onInc={() => kasir.inc(l.key)}
          incDisabled={atMax}
        />
      </div>
    </div>
  );
}

const numIn =
  "h-9 w-[110px] rounded-lg border border-field px-2.5 text-right text-[15px]";
const miniSeg = (on) =>
  cn(
    "h-[30px] rounded-md px-2.5 text-xs font-bold text-muted",
    on && "bg-white text-navy shadow-[0_1px_2px_rgba(15,23,42,.12)]",
  );

function Cart({ s }) {
  const c = s.cart;
  const t = totalsOf(s);
  const isWarung = c.channel === "warung";
  const channels = activeChannels(s);
  const isEmpty = !c.lines.length;
  const custLabel = !isWarung
    ? "Pesanan"
    : c.orderType === "dine"
      ? "Meja"
      : "Nama";
  const custPh = !isWarung
    ? "Nama"
    : c.orderType === "dine"
      ? "No. meja / nama pelanggan"
      : c.orderType === "deliv"
        ? "Nama & alamat si    ngkat"
        : "Nama pelanggan";
  const cloudOffline = s.mode === "cloud" && !s.online;

  return (
    <>
      <aside
        aria-label="Pesanan"
        className={cn(
          "flex min-h-0 w-[380px] shrink-0 flex-col border-l border-line bg-white max-lg:w-[340px]",
          "max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:z-[15] max-md:w-[min(420px,100%)] max-md:translate-x-[105%] max-md:shadow-[-8px_0_24px_rgba(0,0,0,.15)] max-md:transition-transform max-md:duration-200 motion-reduce:transition-none",
          s.kasir.cartOpen && "max-md:translate-x-0",
        )}
      >
        <div className="flex items-center gap-2 px-5 pb-2.5 pt-[18px]">
          <div className="flex-1">
            <h2>Pesanan</h2>
            <div className="text-xs text-muted">{t.count} item</div>
          </div>
          <Btn
            square
            aria-label="Kosongkan pesanan"
            onClick={kasir.clear}
            disabled={isEmpty}
          >
            {icon.trash()}
          </Btn>
          <Btn
            square
            variant="soft"
            aria-label="Tutup"
            className="hidden max-md:inline-flex"
            onClick={kasir.closeCart}
          >
            {icon.close()}
          </Btn>
        </div>
        <div className="flex flex-col gap-2 px-5 pb-3">
          {channels.length > 1 && (
            <>
              <Lbl className="mb-0">Saluran jualan</Lbl>
              <Segmented
                small
                items={channels}
                value={c.channel}
                onChange={kasir.channel}
              />
            </>
          )}
          {isWarung ? (
            <Segmented
              items={ORDER_TYPES}
              value={c.orderType}
              onChange={kasir.orderType}
            />
          ) : (
            <div className="rounded-[10px] bg-sel px-3 py-2 text-xs font-semibold text-navy">
              Harga{" "}
              {(channels.find((x) => x.id === c.channel) || {}).label ||
                c.channel}{" "}
              dipakai. Pembayaran lewat aplikasi.
            </div>
          )}
          <label className="flex h-11 items-center gap-2.5 rounded-xl border border-chip px-3 text-[13px] font-semibold text-muted">
            <span>{custLabel}</span>
            <input
              className="flex-1 border-0 bg-transparent text-[15px] text-ink outline-none"
              value={c.customer}
              placeholder={custPh}
              onChange={(e) => kasir.customer(e.target.value)}
            />
          </label>
        </div>
        <div className="scroll-area min-h-0 flex-1 border-t border-line-2">
          {isEmpty ? (
            <Empty
              title="Belum ada pesanan"
              text="Pilih menu atau scan barcode untuk mulai."
            />
          ) : (
            t.lines.map((l) => <CartLine key={l.key} l={l} s={s} />)
          )}
        </div>
        <div className="flex flex-col gap-[9px] border-t border-line px-5 pb-[18px] pt-3.5">
          <div className="flex items-center justify-between gap-2 text-sm text-muted">
            <span>Subtotal</span>
            <span>{rp(t.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-sm text-muted">
            <span className="flex items-center gap-2">
              Diskon
              <span className="inline-flex rounded-lg bg-soft p-0.5">
                <button
                  type="button"
                  className={miniSeg(c.discType === "rp")}
                  onClick={() => kasir.discType("rp")}
                >
                  Rp
                </button>
                <button
                  type="button"
                  className={miniSeg(c.discType === "pct")}
                  onClick={() => kasir.discType("pct")}
                >
                  %
                </button>
              </span>
            </span>
            <span className="flex items-center gap-2">
              {t.discount > 0 && (
                <span className="font-bold text-danger">
                  -{num(t.discount)}
                </span>
              )}
              <input
                className={numIn}
                inputMode="numeric"
                aria-label="Nilai diskon"
                placeholder="0"
                value={
                  c.discVal
                    ? c.discType === "pct"
                      ? c.discVal
                      : num(c.discVal)
                    : ""
                }
                onChange={(e) => kasir.discVal(e.target.value)}
              />
            </span>
          </div>
          {isWarung && c.orderType === "deliv" && (
            <div className="flex items-center justify-between gap-2 text-sm text-muted">
              <span>Ongkir</span>
              <input
                className={numIn}
                inputMode="numeric"
                aria-label="Ongkos kirim"
                placeholder="0"
                value={c.ongkir ? num(c.ongkir) : ""}
                onChange={(e) => kasir.ongkir(e.target.value)}
              />
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-[19px] font-extrabold text-ink">
            <span>Total</span>
            <span>{rp(t.total)}</span>
          </div>
          {cloudOffline && (
            <div className="flex items-start gap-2 rounded-[10px] bg-[#FFF7ED] px-3 py-2.5 text-[13px] font-semibold text-warn">
              {icon.wifiOff(16)} Tidak ada internet. Transaksi belum bisa
              disimpan.
            </div>
          )}
          <div className="flex items-center gap-2">
            <Btn
              size="lg"
              onClick={held.save}
              disabled={isEmpty || cloudOffline}
              title="Simpan, bayar nanti"
            >
              {icon.pause()}Simpan
            </Btn>
            <Btn
              size="lg"
              variant="primary"
              className="flex-1"
              onClick={pay.open}
              disabled={isEmpty || t.hasInvalid || cloudOffline}
            >
              Bayar {rp(t.total)}
            </Btn>
          </div>
        </div>
      </aside>
      <div className="absolute inset-x-3 bottom-3 z-[5] hidden max-md:flex">
        <Btn
          size="lg"
          variant="primary"
          className="flex-1"
          onClick={kasir.openCart}
        >
          Lihat Pesanan · {t.count} item · {rp(t.total)}
        </Btn>
      </div>
    </>
  );
}

export default function KasirScreen() {
  const s = useAppState();
  return (
    <>
      <Catalog s={s} />
      <Cart s={s} />
    </>
  );
}
