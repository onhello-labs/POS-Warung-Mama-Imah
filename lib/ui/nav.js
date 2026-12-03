/** Daftar layar (route Next.js) dan navigasi dari dalam aksi. */
export const SCREENS = [
  { id: 'kasir', path: '/kasir', label: 'Kasir', icon: 'kasir' },
  { id: 'trx', path: '/transaksi', label: 'Transaksi', icon: 'trx' },
  { id: 'lap', path: '/laporan', label: 'Laporan', icon: 'lap' },
  { id: 'menu', path: '/menu', label: 'Menu', icon: 'menu' },
  { id: 'stok', path: '/stok', label: 'Stok', icon: 'stok' },
  { id: 'biaya', path: '/biaya', label: 'Biaya', icon: 'biaya' },
  { id: 'setelan', path: '/setelan', label: 'Setelan', icon: 'setelan' },
];

export const screenFromPath = (pathname) =>
  (SCREENS.find((s) => pathname === s.path || pathname.startsWith(s.path + '/')) || SCREENS[0]).id;

let router = null;
export const setRouter = (r) => { router = r; };

export function goTo(id) {
  const sc = SCREENS.find((s) => s.id === id);
  if (sc && router) router.push(sc.path);
}
