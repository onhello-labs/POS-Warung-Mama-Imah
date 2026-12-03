/**
 * Aksi editor resep bahan baku (dipakai form Produk & Topping).
 * Resep = [{ ingredient_id, qty }] → takaran per 1 porsi.
 * `scope` membedakan form mana yang diedit ('pf' produk, 'tf' topping).
 */
import { setState } from '../core/store';
import { defineActions } from '../core/actions';
import { decimal } from '../core/format';

const FORM_KEY = { pf: 'productForm', tf: 'toppingForm' };

function updateRecipe(scope, fn) {
  setState((s) => {
    const key = FORM_KEY[scope];
    const form = s.menu[key];
    return { menu: { ...s.menu, [key]: { ...form, recipe: fn(form.recipe || []) } } };
  });
}

export const recipe = defineActions({
  add: (scope) => updateRecipe(scope, (r) => [...r, { ingredient_id: '', qty: 0 }]),
  remove: (scope, i) => updateRecipe(scope, (r) => r.filter((_, idx) => idx !== i)),
  ingredient: (scope, i, value) => updateRecipe(scope, (r) => r.map((x, idx) => (idx === i ? { ...x, ingredient_id: value } : x))),
  qty: (scope, i, v) => updateRecipe(scope, (r) => r.map((x, idx) => (idx === i ? { ...x, qty: v } : x))),
});

/** Bersihkan resep sebelum disimpan (buang baris kosong, ubah qty ke angka). */
export const cleanRecipe = (rows) =>
  (rows || []).map((r) => ({ ingredient_id: r.ingredient_id, qty: decimal(r.qty) }))
    .filter((r) => r.ingredient_id && r.qty > 0);
