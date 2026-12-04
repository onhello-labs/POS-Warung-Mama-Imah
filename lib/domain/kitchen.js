/*
 * PERUBAHAN:
 * - FILE BARU: aturan pesanan dapur (item mana yang dimasak, status "proses" / "selesai").
 */
/**
 * Pesanan dapur (murni): item kategori Seblak dimasak dulu, jadi transaksinya
 * punya status `kitchen`: 'proses' → 'selesai'.
 */
import { KITCHEN_CATEGORY } from './defaults';

export const KITCHEN_STATUS = { process: 'proses', done: 'selesai' };

const sameText = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Item transaksi yang perlu dimasak. Transaksi lama (tanpa kategori) dikenali dari level pedasnya. */
export const isKitchenItem = (item) => (item.category ? sameText(item.category, KITCHEN_CATEGORY) : !!item.level);

export const kitchenItems = (sale) => (sale.items || []).filter(isKitchenItem);

export const needsKitchen = (sale) => kitchenItems(sale).length > 0;

export const isInProcess = (sale) => sale.status === 'ok' && sale.kitchen === KITCHEN_STATUS.process;
