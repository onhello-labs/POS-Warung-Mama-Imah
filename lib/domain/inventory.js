/*
 * PERUBAHAN:
 * - Menambah LOW_STOCK, STOCK_STATUS, stockStatus(), dan stockByCategory().
 */
/**
 * Logika stok (murni).
 * - Produk jadi (track_stock): stok per pcs.
 * - Bahan baku: dipakai sesuai resep produk & topping × jumlah porsi.
 * Hasilnya berupa daftar "moves" yang diterapkan atomik oleh backend.
 */

/** Hitung pergerakan stok dari baris keranjang yang sudah dihitung (cartTotals().lines). */
export function movesForSale(lines) {
  const products = new Map();
  const ingredients = new Map();
  const addIng = (recipe, factor) => {
    for (const r of recipe || []) {
      if (!r.ingredient_id || !(Number(r.qty) > 0)) continue;
      ingredients.set(r.ingredient_id, (ingredients.get(r.ingredient_id) || 0) + Number(r.qty) * factor);
    }
  };
  for (const l of lines) {
    if (!l.valid) continue;
    if (l.product.track_stock) products.set(l.pid, (products.get(l.pid) || 0) + l.qty);
    addIng(l.product.recipe, l.qty);
    for (const t of l.tops) addIng(t.recipe, l.qty);
  }
  return [
    ...[...products].map(([product_id, q]) => ({ product_id, qty: -q })),
    ...[...ingredients].map(([ingredient_id, q]) => ({ ingredient_id, qty: -Math.round(q * 1000) / 1000 })),
  ];
}

/** Sisa stok produk jadi setelah dikurangi isi keranjang (Infinity jika tidak dilacak). */
export function remainingStock(product, inCart) {
  if (!product || !product.track_stock) return Infinity;
  return Number(product.stock) - inCart;
}

/** Bahan yang stoknya ≤ batas minimum. */
export const lowIngredients = (ingredients) =>
  ingredients.filter((i) => Number(i.stock) <= Number(i.min_stock));

/** Perkiraan berapa porsi lagi yang bisa dibuat dari stok bahan untuk sebuah produk. */
export function portionsLeft(product, ingById) {
  const recipe = (product.recipe || []).filter((r) => Number(r.qty) > 0 && ingById.has(r.ingredient_id));
  if (!recipe.length) return Infinity;
  return Math.max(0, Math.floor(Math.min(...recipe.map((r) => Number(ingById.get(r.ingredient_id).stock) / Number(r.qty)))));
}

/* ---------- status stok (dipakai kartu Kasir & halaman Stok) ---------- */
/** Batas "menipis" untuk sisa pcs / porsi. */
export const LOW_STOCK = 5;

export const STOCK_STATUS = {
  ok: { label: 'Aman', tone: 'ok' },
  low: { label: 'Menipis', tone: 'warn' },
  out: { label: 'Habis', tone: 'bad' },
  none: { label: 'Tidak dilacak', tone: 'muted' },
  inactive: { label: 'Tidak dijual', tone: 'muted' },
};

const levelOf = (left) => (left <= 0 ? 'out' : left <= LOW_STOCK ? 'low' : 'ok');

/**
 * Status stok satu produk.
 * Hasil: { key, label, tone, source: 'product'|'recipe'|null, left, unit }
 *  - produk jadi (track_stock): sisa pcs
 *  - produk berresep: perkiraan porsi dari stok bahan
 */
export function stockStatus(product, ingById) {
  const make = (key, extra = {}) => ({ key, ...STOCK_STATUS[key], source: null, left: null, unit: '', ...extra });
  if (product.active === false) return make('inactive');
  if (product.track_stock) {
    const left = Number(product.stock) || 0;
    return make(levelOf(left), { source: 'product', left, unit: 'pcs' });
  }
  const portions = portionsLeft(product, ingById);
  if (Number.isFinite(portions)) return make(levelOf(portions), { source: 'recipe', left: portions, unit: 'porsi' });
  return make('none');
}

/** Kelompokkan status stok produk per kategori (urutan mengikuti `categories`). */
export function stockByCategory(products, ingredients, categories) {
  const ingById = new Map(ingredients.map((i) => [i.id, i]));
  return categories
    .map((category) => {
      const rows = products
        .filter((p) => p.category === category)
        .map((product) => ({ product, status: stockStatus(product, ingById) }));
      const counts = rows.reduce((acc, r) => ({ ...acc, [r.status.key]: (acc[r.status.key] || 0) + 1 }), {});
      return { category, rows, counts };
    })
    .filter((g) => g.rows.length);
}
