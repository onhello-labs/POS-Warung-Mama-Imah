/*
 * PERUBAHAN:
 * - State baru "dapur" (daftar pesanan diproses).
 * - Tab awal halaman Stok jadi "kategori".
 */
/** State awal aplikasi (sama untuk server & klien; data perangkat dimuat saat boot). */
import { initStore } from './core/store';
import { isoDay, isoMonth } from './core/format';
import { DEFAULT_SETTINGS, EXPENSE_CATEGORIES } from './domain/defaults';
import { emptyCart } from './domain/cart';

export const blankExpense = () => ({ date: isoDay(), category: EXPENSE_CATEGORIES[0], amount: '', note: '' });

initStore({
  boot: 'loading', bootError: '', mode: null, user: null, online: true,
  screen: 'kasir',
  data: { settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), products: [], toppings: [], ingredients: [], held: [] },
  ui: { modal: null, toast: '', confirm: null },
  cart: emptyCart(),
  kasir: { cat: 'all', q: '', cartOpen: false },
  variant: null,
  pay: { method: 'cash', cash: '', busy: false },
  done: null,
  trx: { date: isoDay(), q: '', list: [], sel: null, loading: false },
  lap: { mode: 'day', date: isoDay(), sales: [], expenses: [], loading: false, sending: false },
  menu: { tab: 'produk', productForm: null, toppingForm: null, newTipe: '' },
  stok: { tab: 'kategori', moves: [] },
  dapur: { list: [], loading: false },
  stockMove: null, ingForm: null,
  biaya: { month: isoMonth(), list: [], form: blankExpense(), saving: false },
  setelan: { biz: null, report: null, newTarget: '', sending: false },
  login: { email: '', password: '', busy: false, error: '' },
  print: null,
});
