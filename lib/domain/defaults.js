/*
 * PERUBAHAN:
 * - Konstanta baru: CASH_NOTES (pecahan tombol uang cepat) dan KITCHEN_CATEGORY (kategori yang dimasak).
 */
/** Konstanta bisnis & data awal. */
import { uid } from '../core/format';

export const LEVELS = [
  { id: 'tp', label: 'Tidak Pedas', chili: 0, bg: '#F1F5F9', fg: '#334155' },
  { id: 'sd', label: 'Sedang', chili: 1, bg: '#FFF7ED', fg: '#9A3412' },
  { id: 'pd', label: 'Pedas', chili: 2, bg: '#FFEDD5', fg: '#9A3412' },
  { id: 'ps', label: 'Pedas Sekali', chili: 3, bg: '#FEE2E2', fg: '#991B1B' },
];
export const levelLabel = (id) => (LEVELS.find((l) => l.id === id) || {}).label || id;

export const ORDER_TYPES = [
  { id: 'dine', label: 'Makan di tempat' },
  { id: 'take', label: 'Bawa pulang' },
];
export const orderTypeLabel = (id) => (ORDER_TYPES.find((o) => o.id === id) || { label: id === 'deliv' ? 'Pesan antar' : id }).label;

export const PAY_METHODS = [
  { id: 'cash', label: 'Tunai' },
  { id: 'qris', label: 'QRIS' },
  { id: 'tf', label: 'Transfer' },
];
/** Penjualan lewat aplikasi ojol dibayar di aplikasinya */
export const OJOL_METHOD = { id: 'ojol', label: 'Dibayar via aplikasi' };
export const payLabel = (id) => ([...PAY_METHODS, OJOL_METHOD].find((p) => p.id === id) || { label: id }).label;

/** Pecahan uang untuk tombol cepat di layar bayar (tiap klik menambah nominalnya). */
export const CASH_NOTES = [10000, 50000, 100000];

/** Kategori yang dimasak di dapur: pesanannya punya status "diproses" & struk dapur. */
export const KITCHEN_CATEGORY = 'Seblak';

export const UNITS = ['gr', 'ml', 'pcs', 'butir', 'bungkus', 'porsi', 'kg', 'liter'];
export const EXPENSE_CATEGORIES = ['Belanja bahan', 'Gas', 'Gaji', 'Listrik & air', 'Sewa', 'Kemasan', 'Transport', 'Lainnya'];

export const DEFAULT_SETTINGS = {
  biz: {
    name: 'Warung Mama Imah', address: '', phone: '',
    footer: 'Terima kasih sudah jajan!\nSampai ketemu lagi.',
    paper: '58', showLogo: true, logo: null, kasir: 'Mama Imah', bank: '', qris: null,
  },
  channels: [
    { id: 'warung', label: 'Warung', active: true },
  ],
  categories: ['Seblak', 'Minuman', 'Cemilan'],
  tipes: ['Nyemek', 'Kuah', 'Gurih', 'Asin', 'Manis'],
  report: { enabled: true, hour: 22, weekly: true, monthly: true, targets: [] },
};

/** Gabungkan pengaturan tersimpan dengan default (supaya field baru selalu ada) */
export function withDefaults(saved = {}) {
  return {
    biz: { ...DEFAULT_SETTINGS.biz, ...(saved.biz || {}) },
    // ojek online sudah dihapus: saluran lama yang tersimpan diabaikan
    channels: DEFAULT_SETTINGS.channels,
    // daftar kosong yang disimpan pengguna tetap dihormati
    categories: Array.isArray(saved.categories) ? saved.categories : DEFAULT_SETTINGS.categories,
    tipes: Array.isArray(saved.tipes) && saved.tipes.length ? saved.tipes : DEFAULT_SETTINGS.tipes,
    report: { ...DEFAULT_SETTINGS.report, ...(saved.report || {}) },
  };
}

const prices = (p) => ({ warung: p });

/** Menu, topping, dan bahan baku contoh (untuk mode demo / tombol "isi contoh"). */
export function sampleCatalog() {
  const ing = {};
  const ingredients = [
    ['bumbu', 'Bumbu Seblak', 'gr', 2000, 300], ['kerupuk', 'Kerupuk Mentah', 'gr', 3000, 500],
    ['ceker', 'Ceker Ayam', 'pcs', 60, 15], ['bakso', 'Bakso', 'pcs', 120, 30], ['sosis', 'Sosis', 'pcs', 80, 20],
    ['telur', 'Telur', 'butir', 45, 10], ['mie', 'Mie Kuning', 'gr', 2000, 400], ['makaroni', 'Makaroni', 'gr', 1500, 300],
    ['sawi', 'Sawi', 'gr', 1000, 200], ['seafood', 'Seafood Mix', 'gr', 800, 200], ['keju', 'Dumpling Keju', 'pcs', 40, 10],
    ['cikua', 'Cikua', 'pcs', 50, 10], ['siomay', 'Siomay', 'pcs', 50, 10], ['fishball', 'Fish Ball', 'pcs', 60, 15],
  ].map(([key, name, unit, stock, min]) => {
    const row = { id: uid(), name, unit, stock, min_stock: min };
    ing[key] = row.id;
    return row;
  });
  const r = (...pairs) => pairs.map(([k, q]) => ({ ingredient_id: ing[k], qty: q }));
  const base = [['bumbu', 25], ['kerupuk', 30]];

  let sort = 0;
  const P = (category, name, price, opt = {}) => ({
    id: uid(), name, category, description: opt.desc || '', kind: opt.variant ? 'variant' : 'simple',
    custom: !!opt.custom, prices: prices(price), barcode: opt.barcode || null,
    track_stock: opt.stock != null, stock: opt.stock ?? 0, recipe: opt.recipe || [], active: true, sort: sort++,
  });
  const products = [
    P('Seblak', 'Seblak Pilih Sendiri', 5000, { variant: true, custom: true, desc: 'Bumbu, kuah & kerupuk dasar · isian pilih sendiri', recipe: r(...base) }),
    P('Seblak', 'Seblak Original', 15000, { variant: true, desc: 'Kerupuk, telur, sawi', recipe: r(...base, ['telur', 1], ['sawi', 20]) }),
    P('Seblak', 'Seblak Ceker', 20000, { variant: true, desc: 'Ceker ayam empuk', recipe: r(...base, ['ceker', 3]) }),
    P('Seblak', 'Seblak Bakso Sosis', 20000, { variant: true, desc: 'Bakso & sosis', recipe: r(...base, ['bakso', 3], ['sosis', 2]) }),
    P('Seblak', 'Seblak Makaroni', 16000, { variant: true, desc: 'Makaroni & kerupuk', recipe: r(...base, ['makaroni', 60]) }),
    P('Seblak', 'Seblak Seafood', 25000, { variant: true, desc: 'Cumi, udang, fish ball', recipe: r(...base, ['seafood', 80], ['fishball', 2]) }),
    P('Seblak', 'Seblak Komplit', 28000, { variant: true, desc: 'Semua isian', recipe: r(...base, ['ceker', 2], ['bakso', 2], ['sosis', 1], ['telur', 1], ['mie', 40]) }),
    P('Seblak', 'Seblak Mie', 17000, { variant: true, desc: 'Mie kuning & kerupuk', recipe: r(...base, ['mie', 80]) }),
    P('Minuman', 'Es Teh Manis', 5000), P('Minuman', 'Es Jeruk', 7000), P('Minuman', 'Teh Tarik', 10000),
    P('Minuman', 'Thai Tea', 12000), P('Minuman', 'Es Cincau', 8000), P('Minuman', 'Es Kopi Susu', 14000),
    P('Minuman', 'Air Mineral 600ml', 4000, { stock: 48, barcode: '8886008101053' }),
    P('Cemilan', 'Keripik Kaca', 5000, { stock: 20, barcode: '2000000000015' }),
    P('Cemilan', 'Makaroni Pedas', 6000, { stock: 15, barcode: '2000000000022' }),
  ];
  let ts = 0;
  const T = (name, price, key, qty, popular) => ({ id: uid(), name, prices: prices(price), popular, recipe: key ? r([key, qty]) : [], sort: ts++ });
  const toppings = [
    T('Ceker', 4000, 'ceker', 2, true), T('Bakso', 3000, 'bakso', 2, true), T('Sosis', 3000, 'sosis', 1, true),
    T('Telur', 3000, 'telur', 1, true), T('Mie', 3000, 'mie', 50, true), T('Makaroni', 2000, 'makaroni', 40, true),
    T('Dumpling Keju', 4000, 'keju', 2, true), T('Kerupuk Extra', 2000, 'kerupuk', 20, true),
    T('Cikua', 3000, 'cikua', 2, false), T('Siomay', 3000, 'siomay', 2, false), T('Sawi', 1000, 'sawi', 20, false),
    T('Fish Ball', 3000, 'fishball', 2, false),
  ];
  return { products, toppings, ingredients };
}
