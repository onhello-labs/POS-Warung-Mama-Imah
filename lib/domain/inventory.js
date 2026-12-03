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
