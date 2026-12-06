"use client";
/** Layar KASIR: katalog produk + keranjang. */
import { useEffect } from "react";
import { useAppState } from "@/lib/core/store";
import { rp, num, dateLabel, initials } from "@/lib/core/format";
import { ORDER_TYPES } from "@/lib/domain/defaults";
import { qtyInCart, priceOf, itemDetails } from "@/lib/domain/cart";
import { remainingStock, stockStatus } from "@/lib/domain/inventory";
import { onTableChange } from "@/lib/data/repo";
import { totalsOf, activeChannels, allCategories } from "@/lib/ui/selectors";
import { kasir } from "@/lib/actions/kasir";
import { pay, held } from "@/lib/actions/pay";
import { dapur, loadKitchen } from "@/lib/actions/dapur";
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
  EmptyText,
  PTile,
  Warn,
  cn,
} from "../ui";

/* ================= KATALOG ================= */

/** Label kecil di pojok gambar produk: "Habis", "Sisa 3", "± 2 porsi", … (null = tidak perlu label) */
function stockTagText(status) {
  if (status.key === "inactive") return "Tidak dijual";
  if (status.key === "out")
    return status.source === "recipe" ? "Bahan habis" : "Habis";
  if (status.key === "low")
    return status.source === "recipe"
      ? `± ${num(status.left)} porsi`
      : `Sisa ${num(status.left)}`;
  return null;
}

function StockTag({ status }) {
  const text = stockTagText(status);
  if (!text) return null;
  const danger = status.key === "out" || status.key === "inactive";
  return (
    <span
      className={cn(
        "absolute bottom-2 left-2 rounded-md bg-white px-[7px] py-[3px] text-[11px] font-bold text-warn",
        danger && "bg-danger text-white",
      )}
    >
      {text}
    </span>
  );
}

const CartBadge = ({ qty }) => (
  <span className="absolute right-2 top-2 flex h-[26px] min-w-[26px] items-center justify-center rounded-full bg-navy px-1.5 text-[13px] font-bold text-white">
    {qty}
  </span>
);

function ProductCard({ product: p, cart, ingById }) {
  const inCart = qtyInCart(cart, p.id);
  const disabled = !p.active || remainingStock(p, inCart) <= 0;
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
        {inCart > 0 && <CartBadge qty={inCart} />}
        <StockTag status={stockStatus(p, ingById)} />
      </PTile>
      <div className="min-h-9 text-sm font-bold leading-[1.25]">{p.name}</div>
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-sm font-bold text-navy">
          {p.custom ? "mulai " : ""}
          {rp(priceOf(p, cart.channel))}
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

function CategorySection({ category, products, cart, ingById }) {
  const hasVariant = products.some((p) => p.kind === "variant");
  return (
    <div>
      <div className="mb-2.5 mt-0.5 flex items-baseline gap-2.5">
        <h2>{category}</h2>
        <span className="text-[13px] text-muted">
          {hasVariant
            ? "Pilih level pedas & tipe"
            : "Ketuk untuk langsung tambah"}
        </span>
      </div>
      <div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 max-sm:grid-cols-[repeat(auto-fill,minmax(130px,1fr))]">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} cart={cart} ingById={ingById} />
        ))}
      </div>
    </div>
  );
}

const matchesQuery = (p, query) =>
  !query ||
  p.name.toLowerCase().includes(query) ||
  p.category.toLowerCase().includes(query) ||
  (p.barcode || "") === query;

function CatalogHeader({ s }) {
  const heldCount = s.data.held.length;
  const kitchenCount = s.dapur.list.length;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-[200px] flex-1">
        <h1>Kasir</h1>
        <div className="text-[13px] text-muted">
          Outlet: {s.data.settings.biz.name} · {dateLabel(new Date())}
        </div>
      </div>
      <Btn onClick={dapur.open} title="Pesanan seblak yang sedang diproses">
        {icon.kitchen()}Dapur{kitchenCount > 0 && <Pill>{kitchenCount}</Pill>}
      </Btn>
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
        value={s.kasir.q}
        placeholder="Cari menu / barcode…"
        onChange={(e) => kasir.search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") kasir.searchEnter(e.currentTarget.value);
        }}
      />
    </div>
  );
}

function Catalog({ s }) {
  const { cat, q } = s.kasir;
  const query = q.trim().toLowerCase();
  const products = s.data.products;
  const ingById = new Map(s.data.ingredients.map((i) => [i.id, i]));
  const categories = allCategories(s).filter((c) =>
    products.some((p) => p.category === c),
  );

  const chipItems = [
    { id: "all", label: "Semua", count: products.length },
    ...categories.map((c) => ({
      id: c,
      label: c,
      count: products.filter((p) => p.category === c).length,
    })),
  ];

  const sections = categories
    .filter((c) => cat === "all" || cat === c)
    .map((c) => ({
      category: c,
      list: products.filter((p) => p.category === c && matchesQuery(p, query)),
    }))
    .filter((sec) => sec.list.length);

  return (
    <section className="flex min-w-0 flex-1 flex-col gap-3.5 px-6 pt-5 max-md:px-3.5 max-md:pt-3.5">
      <CatalogHeader s={s} />
      <Chips>
        {chipItems.map((it) => (
          <Chip key={it.id} on={it.id === cat} onClick={() => kasir.cat(it.id)}>
            {it.label} <span className="text-xs opacity-75">{it.count}</span>
          </Chip>
        ))}
      </Chips>
      <div className="scroll-area min-h-0 flex-1 pb-6 max-md:pb-[90px]">
        {sections.length ? (
          sections.map((sec) => (
            <CategorySection
              key={sec.category}
              category={sec.category}
              products={sec.list}
              cart={s.cart}
              ingById={ingById}
            />
          ))
        ) : (
          <EmptyText>
            {query
              ? `Menu “${q}” tidak ditemukan.`
              : "Belum ada menu. Tambahkan di halaman Menu."}
          </EmptyText>
        )}
      </div>
    </section>
  );
}

/* ================= KERANJANG ================= */

function CartLine({ line: l, cart }) {
  const p = l.product;
  const atMax = p && remainingStock(p, qtyInCart(cart, p.id)) <= 0;
  return (
    <div
      className={cn(
        "flex flex-col gap-2 border-b border-line-2 px-5 py-3",
        !l.valid && "bg-danger-soft",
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

/** Label & placeholder kolom pelanggan sesuai saluran / tipe pesanan. */
function customerField(cart) {
  if (cart.channel !== "warung")
    return { label: "Pesanan", placeholder: "Nama / no. pesanan ojol" };
  if (cart.orderType === "dine")
    return { label: "Meja", placeholder: "No. meja / nama pelanggan" };
  return { label: "Nama", placeholder: "Nama pelanggan" };
}

function OrderOptions({ cart, channels }) {
  const isWarung = cart.channel === "warung";
  const field = customerField(cart);
  const channelName =
    (channels.find((x) => x.id === cart.channel) || {}).label || cart.channel;
  return (
    <div className="flex flex-col gap-2 px-5 pb-3">
      {channels.length > 1 && (
        <>
          <Lbl className="mb-0">Saluran jualan</Lbl>
          <Segmented
            small
            items={channels}
            value={cart.channel}
            onChange={kasir.channel}
          />
        </>
      )}
      {isWarung ? (
        <Segmented
          items={ORDER_TYPES}
          value={cart.orderType}
          onChange={kasir.orderType}
        />
      ) : (
        <div className="rounded-[10px] bg-sel px-3 py-2 text-xs font-semibold text-navy">
          Harga {channelName} dipakai. Pembayaran lewat aplikasi.
        </div>
      )}
      <label className="flex h-11 items-center gap-2.5 rounded-xl border border-chip px-3 text-[13px] font-semibold text-muted">
        <span>{field.label}</span>
        <input
          className="flex-1 border-0 bg-transparent text-[15px] text-ink outline-none"
          value={cart.customer}
          placeholder={field.placeholder}
          onChange={(e) => kasir.customer(e.target.value)}
        />
      </label>
    </div>
  );
}

const miniSegClass = (on) =>
  cn(
    "h-[30px] rounded-md px-2.5 text-xs font-bold text-muted",
    on && "bg-white text-navy shadow-[0_1px_2px_rgba(15,23,42,.12)]",
  );
const DISC_TYPES = [
  { id: "rp", label: "Rp" },
  { id: "pct", label: "%" },
];
const SumRow = ({ className, children }) => (
  <div
    className={cn(
      "flex items-center justify-between gap-2 text-sm text-muted",
      className,
    )}
  >
    {children}
  </div>
);

function DiscountRow({ cart, discount }) {
  const shown = cart.discVal
    ? cart.discType === "pct"
      ? cart.discVal
      : num(cart.discVal)
    : "";
  return (
    <SumRow>
      <span className="flex items-center gap-2">
        Diskon
        <span className="inline-flex rounded-lg bg-soft p-0.5">
          {DISC_TYPES.map((d) => (
            <button
              key={d.id}
              type="button"
              className={miniSegClass(cart.discType === d.id)}
              onClick={() => kasir.discType(d.id)}
            >
              {d.label}
            </button>
          ))}
        </span>
      </span>
      <span className="flex items-center gap-2">
        {discount > 0 && (
          <span className="font-bold text-danger">-{num(discount)}</span>
        )}
        <input
          className="h-9 w-[110px] rounded-lg border border-field px-2.5 text-right text-[15px]"
          inputMode="numeric"
          aria-label="Nilai diskon"
          placeholder="0"
          value={shown}
          onChange={(e) => kasir.discVal(e.target.value)}
        />
      </span>
    </SumRow>
  );
}

function CartFooter({ cart, totals: t, isEmpty, cloudOffline }) {
  return (
    <div className="flex flex-col gap-[9px] border-t border-line px-5 pb-[18px] pt-3.5">
      <SumRow>
        <span>Subtotal</span>
        <span>{rp(t.subtotal)}</span>
      </SumRow>
      <DiscountRow cart={cart} discount={t.discount} />
      <SumRow className="text-[19px] font-extrabold text-ink">
        <span>Total</span>
        <span>{rp(t.total)}</span>
      </SumRow>
      {cloudOffline && (
        <Warn className="text-[13px]">
          {icon.wifiOff(16)} Tidak ada internet. Transaksi belum bisa disimpan.
        </Warn>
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
  );
}

function Cart({ s }) {
  const cart = s.cart;
  const t = totalsOf(s);
  const isEmpty = !cart.lines.length;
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
        <OrderOptions cart={cart} channels={activeChannels(s)} />
        <div className="scroll-area min-h-0 flex-1 border-t border-line-2">
          {isEmpty ? (
            <Empty
              title="Belum ada pesanan"
              text="Pilih menu atau scan barcode untuk mulai."
            />
          ) : (
            t.lines.map((l) => <CartLine key={l.key} line={l} cart={cart} />)
          )}
        </div>
        <CartFooter
          cart={cart}
          totals={t}
          isEmpty={isEmpty}
          cloudOffline={cloudOffline}
        />
      </aside>

      {/* HP: tombol bawah untuk membuka panel pesanan */}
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

/* ================= LAYAR ================= */

export default function KasirScreen() {
  const s = useAppState();
  const ready = s.boot === "ready";

  // Jumlah pesanan dapur di tombol "Dapur": muat saat layar dibuka & setiap ada transaksi baru
  useEffect(() => {
    if (!ready) return undefined;
    loadKitchen();
    return onTableChange("sales", loadKitchen);
  }, [ready]);

  return (
    <>
      <Catalog s={s} />
      <Cart s={s} />
    </>
  );
}
