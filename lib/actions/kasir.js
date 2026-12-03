/** Aksi layar KASIR: katalog & keranjang. */
import { getState, patch, setState } from '../core/store';
import { defineActions } from '../core/actions';
import { digits } from '../core/format';
import { emptyCart, addSimple, changeQty, qtyInCart } from '../domain/cart';
import { remainingStock } from '../domain/inventory';
import { catalogOf } from '../ui/selectors';
import { toast, confirmDialog } from '../ui/feedback';
import { openCameraScanner } from '../features/scanner';
import { openVariant } from './variant';
import { menu } from './menu';

/* ---------- keranjang tersimpan per perangkat ---------- */
export const CART_KEY = 'pos-mmi-cart';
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
  if (ok) menu.newWithBarcode(code);
  return '';
}

export const kasir = defineActions({
  cat: (v) => patch('kasir', { cat: v }),
  search: (v) => patch('kasir', { q: v }),
  /** Enter di kolom cari: kalau isinya barcode yang cocok → langsung masuk keranjang */
  searchEnter: (raw) => {
    const code = raw.trim();
    if (!code) return;
    const s = getState();
    const product = s.data.products.find((p) => p.barcode === code);
    if (product) {
      patch('kasir', { q: '' });
      toast(addProduct(product));
    } else {
      const visible = s.data.products.filter((p) => p.active && p.name.toLowerCase().includes(code.toLowerCase()));
      if (visible.length === 1) { patch('kasir', { q: '' }); toast(addProduct(visible[0])); }
    }
  },
  tap: (id) => {
    const p = getState().data.products.find((x) => x.id === id);
    if (p) addProduct(p);
  },
  editLine: (key) => {
    const s = getState();
    const line = s.cart.lines.find((l) => l.key === key);
    const p = line && catalogOf(s).products.get(line.pid);
    if (p && p.kind === 'variant') openVariant(p, line);
  },
  inc: (key) => {
    const s = getState();
    const line = s.cart.lines.find((l) => l.key === key);
    const p = line && catalogOf(s).products.get(line.pid);
    if (p && remainingStock(p, qtyInCart(s.cart, p.id)) <= 0) return toast(`Stok ${p.name} habis`);
    setCart((c) => changeQty(c, key, 1));
  },
  dec: (key) => setCart((c) => changeQty(c, key, -1)),
  clear: async () => {
    const { ok } = await confirmDialog({ title: 'Kosongkan pesanan?', text: 'Semua item di pesanan ini akan dihapus.', ok: 'Kosongkan', danger: true });
    if (ok) setCart((c) => ({ ...emptyCart(c.channel) }));
  },
  channel: (v) => setCart((c) => ({ ...c, channel: v, ongkir: v === 'warung' ? c.ongkir : 0 })),
  orderType: (v) => setCart((c) => ({ ...c, orderType: v })),
  customer: (v) => setCart((c) => ({ ...c, customer: v })),
  discType: (v) => setCart((c) => ({ ...c, discType: v, discVal: 0 })),
  discVal: (v) => setCart((c) => ({ ...c, discVal: c.discType === 'pct' ? Math.min(100, digits(v)) : digits(v) })),
  ongkir: (v) => setCart((c) => ({ ...c, ongkir: digits(v) })),
  openCart: () => patch('kasir', { cartOpen: true }),
  closeCart: () => patch('kasir', { cartOpen: false }),
  scan: () => {
    openCameraScanner({ title: 'Scan produk', onCode: (code) => handleScannedCode(code, { fromCamera: true }) });
  },
});
