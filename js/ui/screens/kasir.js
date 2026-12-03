/**
 * Layar KASIR: katalog produk + keranjang.
 * Modal varian, pembayaran, dan pesanan tersimpan ada di file kasir-*.js.
 */
import { getState, patch, setState } from '../../core/store.js';
import { register, dispatch } from '../../core/events.js';
import { esc, rp, num, digits, dateLabel, initials } from '../../core/format.js';
import { ORDER_TYPES } from '../../domain/defaults.js';
import { emptyCart, addSimple, changeQty, qtyInCart, priceOf, itemDetails } from '../../domain/cart.js';
import { remainingStock, portionsLeft } from '../../domain/inventory.js';
import { catalogOf, totalsOf, activeChannels, categoriesOf } from '../selectors.js';
import { stepper, segmented, empty } from '../components.js';
import { icon } from '../icons.js';
import { toast, confirmDialog } from '../feedback.js';
import { openCameraScanner } from '../../features/scanner.js';
import { openVariant } from './kasir-variant.js';

/* ---------- keranjang tersimpan per perangkat ---------- */
const CART_KEY = 'pos-mmi-cart';
export function loadCart() {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY));
    if (c && Array.isArray(c.lines)) return { ...emptyCart(), ...c };
  } catch { /* abaikan */ }
  return emptyCart();
}
export function setCart(next) {
  const cart = typeof next === 'function' ? next(getState().cart) : next;
  setState({ cart });
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* penuh */ }
}

/* ---------- aksi ---------- */
function addProduct(product) {
  const s = getState();
  if (!product.active) return `${product.name} sedang tidak dijual`;
  if (product.kind === 'variant') { openVariant(product); return `${product.name}: pilih varian`; }
  const left = remainingStock(product, qtyInCart(s.cart, product.id));
  if (left <= 0) { toast(`Stok ${product.name} habis`); return `Stok ${product.name} habis`; }
  setCart((c) => addSimple(c, product.id));
  return `✓ ${product.name} ditambahkan`;
}

/** Dipanggil dari kamera / scanner fisik. Mengembalikan pesan status. */
export async function handleScannedCode(code, { fromCamera = false } = {}) {
  const s = getState();
  const product = s.data.products.find((p) => p.barcode && p.barcode === code);
  if (product) {
    const msg = addProduct(product);
    if (!fromCamera) toast(msg);
    return msg;
  }
  if (fromCamera) return `Barcode ${code} belum terdaftar. Daftarkan lewat menu Menu.`;
  const { ok } = await confirmDialog({
    title: 'Barcode belum terdaftar',
    text: `Kode ${code} belum dimiliki produk mana pun. Daftarkan sebagai produk baru?`,
    ok: 'Daftarkan',
  });
  if (ok) dispatch('menu.newWithBarcode', code);
  return '';
}

register({
  'kasir.cat': (d) => patch('kasir', { cat: d.v }),
  'kasir.search': (v) => patch('kasir', { q: v }),
  'kasir.searchKey': () => {},
  'kasir.tap': (d) => {
    const p = getState().data.products.find((x) => x.id === d.id);
    if (p) addProduct(p);
  },
  'kasir.editLine': (d) => {
    const s = getState();
    const line = s.cart.lines.find((l) => l.key === d.key);
    const p = line && catalogOf(s).products.get(line.pid);
    if (p && p.kind === 'variant') openVariant(p, line);
  },
  'kasir.inc': (d) => {
    const s = getState();
    const line = s.cart.lines.find((l) => l.key === d.key);
    const p = catalogOf(s).products.get(line.pid);
    if (p && remainingStock(p, qtyInCart(s.cart, p.id)) <= 0) return toast(`Stok ${p.name} habis`);
    setCart((c) => changeQty(c, d.key, 1));
  },
  'kasir.dec': (d) => setCart((c) => changeQty(c, d.key, -1)),
  'kasir.clear': async () => {
    const { ok } = await confirmDialog({ title: 'Kosongkan pesanan?', text: 'Semua item di pesanan ini akan dihapus.', ok: 'Kosongkan', danger: true });
    if (ok) setCart((c) => ({ ...emptyCart(c.channel) }));
  },
  'kasir.channel': (d) => setCart((c) => ({ ...c, channel: d.v, ongkir: d.v === 'warung' ? c.ongkir : 0 })),
  'kasir.orderType': (d) => setCart((c) => ({ ...c, orderType: d.v })),
  'kasir.customer': (v) => setCart((c) => ({ ...c, customer: v })),
  'kasir.discType': (d) => setCart((c) => ({ ...c, discType: d.v, discVal: 0 })),
  'kasir.discVal': (v) => setCart((c) => ({ ...c, discVal: c.discType === 'pct' ? Math.min(100, digits(v)) : digits(v) })),
  'kasir.ongkir': (v) => setCart((c) => ({ ...c, ongkir: digits(v) })),
  'kasir.openCart': () => patch('kasir', { cartOpen: true }),
  'kasir.closeCart': () => patch('kasir', { cartOpen: false }),
  'kasir.scan': () => {
    openCameraScanner({ title: 'Scan produk', onCode: (code) => handleScannedCode(code, { fromCamera: true }) });
  },
});

/* Enter di kolom cari: kalau isinya barcode yang cocok → langsung masuk keranjang */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('[data-in="kasir.search"]')) return;
  const code = e.target.value.trim();
  if (!code) return;
  const s = getState();
  const product = s.data.products.find((p) => p.barcode === code);
  if (product) {
    e.preventDefault();
    patch('kasir', { q: '' });
    toast(addProduct(product));
  } else {
    const visible = s.data.products.filter((p) => p.active && p.name.toLowerCase().includes(code.toLowerCase()));
    if (visible.length === 1) { e.preventDefault(); patch('kasir', { q: '' }); toast(addProduct(visible[0])); }
  }
});

/* ---------- tampilan ---------- */
function productCard(p, s, cat, ingById) {
  const inCart = qtyInCart(s.cart, p.id);
  const left = remainingStock(p, inCart);
  const disabled = !p.active || left <= 0;
  let tag = '';
  if (!p.active) tag = '<span class="pstock out">Tidak dijual</span>';
  else if (p.track_stock && Number(p.stock) <= 0) tag = '<span class="pstock out">Habis</span>';
  else if (p.track_stock && Number(p.stock) <= 5) tag = `<span class="pstock">Sisa ${num(p.stock)}</span>`;
  else if (p.kind === 'variant') {
    const portions = portionsLeft(p, ingById);
    if (portions <= 5) tag = `<span class="pstock ${portions <= 0 ? 'out' : ''}">${portions <= 0 ? 'Bahan habis' : '± ' + portions + ' porsi'}</span>`;
  }
  const price = priceOf(p, s.cart.channel);
  return `<button class="pcard" data-a="kasir.tap" data-id="${esc(p.id)}" ${disabled ? 'disabled' : ''}>
    <div class="ptile ${p.kind === 'variant' ? 'v' : 's'}">${esc(initials(p.name))}${inCart ? `<span class="pbadge">${inCart}</span>` : ''}${tag}</div>
    <div class="pname">${esc(p.name)}</div>
    <div class="pfoot"><span class="pprice">${p.custom ? 'mulai ' : ''}${rp(price)}</span>${p.kind === 'variant' ? `<span class="ptag ${p.custom ? 'dark' : ''}">${p.custom ? 'Racik' : 'Varian'}</span>` : ''}</div>
  </button>`;
}

function catalogView(s) {
  const { cat, q } = s.kasir;
  const query = q.trim().toLowerCase();
  const products = s.data.products;
  const cats = categoriesOf(products);
  const ingById = new Map(s.data.ingredients.map((i) => [i.id, i]));
  const match = (p) => !query || p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query) || (p.barcode || '') === query;
  const chipItems = [{ id: 'all', label: 'Semua', count: products.length }, ...cats.map((c) => ({ id: c, label: c, count: products.filter((p) => p.category === c).length }))];

  const sections = cats.filter((c) => cat === 'all' || cat === c).map((c) => {
    const list = products.filter((p) => p.category === c && match(p));
    if (!list.length) return '';
    const variant = list.some((p) => p.kind === 'variant');
    return `<div class="sec-head"><h2>${esc(c)}</h2><span class="muted small">${variant ? 'Pilih level pedas &amp; tipe' : 'Ketuk untuk langsung tambah'}</span></div>
      <div class="pgrid">${list.map((p) => productCard(p, s, c, ingById)).join('')}</div>`;
  }).join('');

  const held = s.data.held.length;
  return `<section class="catalog">
    <div class="page-head">
      <div class="grow"><h1>Kasir</h1><div class="muted small">Outlet: ${esc(s.data.settings.biz.name)} · ${dateLabel(new Date())}</div></div>
      ${held ? `<button class="btn" data-a="held.open">${icon.pause()}Disimpan <span class="pill">${held}</span></button>` : ''}
      <button class="btn" data-a="kasir.scan" title="Scan barcode pakai kamera">${icon.scan()}Scan</button>
      <label class="search"><span class="sr">Cari menu</span>${icon.search()}<input data-k="kasir-q" data-in="kasir.search" value="${esc(q)}" placeholder="Cari menu / barcode…"></label>
    </div>
    ${chipsRow(chipItems, cat)}
    <div class="scroll grow pad-bottom" data-sk="catalog">${sections || `<div class="empty-text muted">${query ? `Menu “${esc(q)}” tidak ditemukan.` : 'Belum ada menu. Tambahkan di halaman Menu.'}</div>`}</div>
  </section>`;
}
const chipsRow = (items, current) =>
  `<div class="chips">${items.map((it) => `<button class="chip ${it.id === current ? 'on' : ''}" data-a="kasir.cat" data-v="${esc(it.id)}">${esc(it.label)} <span class="cnt">${it.count}</span></button>`).join('')}</div>`;

function cartLine(l, s) {
  const p = l.product;
  const atMax = p && remainingStock(p, qtyInCart(s.cart, p.id)) <= 0;
  return `<div class="citem ${l.valid ? '' : 'invalid'}">
    <button class="citem-main" data-a="kasir.editLine" data-key="${esc(l.key)}">
      <div class="grow"><div class="b">${esc(l.name)}</div>
        ${itemDetails(l).map((d) => `<div class="muted xsmall">${esc(d)}</div>`).join('')}
        ${!l.valid ? '<div class="text-danger xsmall b">Produk tidak tersedia, hapus dari pesanan</div>' : ''}
        ${l.level ? '<div class="link xsmall">Ubah varian</div>' : ''}</div>
      <div class="b nowrap">${rp(l.total)}</div>
    </button>
    <div class="row-between"><span class="muted xsmall">@ ${rp(l.unit)}</span>
      ${stepper({ value: l.qty, dec: 'kasir.dec', inc: 'kasir.inc', data: `data-key="${esc(l.key)}"`, incDisabled: atMax, label: l.name })}</div>
  </div>`;
}

function cartView(s) {
  const c = s.cart;
  const t = totalsOf(s);
  const isWarung = c.channel === 'warung';
  const channels = activeChannels(s);
  const emptyCartView = !c.lines.length;
  const custLabel = !isWarung ? 'Pesanan' : c.orderType === 'dine' ? 'Meja' : 'Nama';
  const custPh = !isWarung ? 'Nama / no. pesanan ojol' : c.orderType === 'dine' ? 'No. meja / nama pelanggan' : c.orderType === 'deliv' ? 'Nama & alamat singkat' : 'Nama pelanggan';
  const cloudOffline = s.mode === 'cloud' && !s.online;

  return `<aside class="cart ${s.kasir.cartOpen ? 'open' : ''}" aria-label="Pesanan">
    <div class="cart-head">
      <div class="grow"><h2>Pesanan</h2><div class="muted xsmall">${t.count} item</div></div>
      <button class="btn btn-icon" aria-label="Kosongkan pesanan" data-a="kasir.clear" ${emptyCartView ? 'disabled' : ''}>${icon.trash()}</button>
      <button class="btn btn-icon btn-soft only-mobile" aria-label="Tutup" data-a="kasir.closeCart">${icon.close()}</button>
    </div>
    <div class="cart-opts">
      ${channels.length > 1 ? `<div class="lbl">Saluran jualan</div>${segmented(channels, c.channel, 'kasir.channel', 'class="seg-wrap seg-sm"')}` : ''}
      ${isWarung ? segmented(ORDER_TYPES, c.orderType, 'kasir.orderType') : `<div class="note-ojol">Harga ${esc((channels.find((x) => x.id === c.channel) || {}).label || c.channel)} dipakai. Pembayaran lewat aplikasi.</div>`}
      <label class="inline-field"><span>${custLabel}</span><input data-k="cart-cust" data-in="kasir.customer" value="${esc(c.customer)}" placeholder="${custPh}"></label>
    </div>
    <div class="scroll grow cart-lines" data-sk="cart">
      ${emptyCartView ? empty('Belum ada pesanan', 'Pilih menu atau scan barcode untuk mulai.') : t.lines.map((l) => cartLine(l, s)).join('')}
    </div>
    <div class="cart-foot">
      <div class="sumrow"><span>Subtotal</span><span>${rp(t.subtotal)}</span></div>
      <div class="sumrow"><span class="row-gap">Diskon
          <span class="mini-seg"><button class="${c.discType === 'rp' ? 'on' : ''}" data-a="kasir.discType" data-v="rp">Rp</button><button class="${c.discType === 'pct' ? 'on' : ''}" data-a="kasir.discType" data-v="pct">%</button></span></span>
        <span class="row-gap">${t.discount ? `<span class="text-danger b">-${num(t.discount)}</span>` : ''}<input class="numin" inputmode="numeric" aria-label="Nilai diskon" data-k="cart-disc" data-in="kasir.discVal" value="${c.discVal ? (c.discType === 'pct' ? c.discVal : num(c.discVal)) : ''}" placeholder="0"></span></div>
      ${isWarung && c.orderType === 'deliv' ? `<div class="sumrow"><span>Ongkir</span><input class="numin" inputmode="numeric" aria-label="Ongkos kirim" data-k="cart-ongkir" data-in="kasir.ongkir" value="${c.ongkir ? num(c.ongkir) : ''}" placeholder="0"></div>` : ''}
      <div class="sumrow total"><span>Total</span><span>${rp(t.total)}</span></div>
      ${cloudOffline ? `<div class="warn small">${icon.wifiOff(16)} Tidak ada internet. Transaksi belum bisa disimpan.</div>` : ''}
      <div class="row-gap">
        <button class="btn btn-lg" data-a="held.save" ${emptyCartView || cloudOffline ? 'disabled' : ''} title="Simpan, bayar nanti">${icon.pause()}Simpan</button>
        <button class="btn btn-primary btn-lg grow" data-a="pay.open" ${emptyCartView || t.hasInvalid || cloudOffline ? 'disabled' : ''}>Bayar ${rp(t.total)}</button>
      </div>
    </div>
  </aside>
  <div class="mbar"><button class="btn btn-primary btn-lg grow" data-a="kasir.openCart">Lihat Pesanan · ${t.count} item · ${rp(t.total)}</button></div>`;
}

export function viewKasir(s) {
  return catalogView(s) + cartView(s);
}
