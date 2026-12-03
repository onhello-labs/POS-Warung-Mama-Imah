/**
 * Editor resep bahan baku (dipakai form Produk & Topping).
 * Resep = [{ ingredient_id, qty }] → takaran per 1 porsi.
 * `scope` membedakan form mana yang diedit ('pf' produk, 'tf' topping).
 */
import { setState } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, decimal } from '../../core/format.js';
import { icon } from '../icons.js';

const FORM_KEY = { pf: 'productForm', tf: 'toppingForm' };

function updateRecipe(scope, fn) {
  setState((s) => {
    const key = FORM_KEY[scope];
    const form = s.menu[key];
    return { menu: { ...s.menu, [key]: { ...form, recipe: fn(form.recipe || []) } } };
  });
}

register({
  'recipe.add': (d) => updateRecipe(d.scope, (r) => [...r, { ingredient_id: '', qty: 0 }]),
  'recipe.remove': (d) => updateRecipe(d.scope, (r) => r.filter((_, i) => i !== Number(d.i))),
  'recipe.ingredient': (el) => updateRecipe(el.dataset.scope, (r) => r.map((x, i) => (i === Number(el.dataset.i) ? { ...x, ingredient_id: el.value } : x))),
  'recipe.qty': (v, el) => updateRecipe(el.dataset.scope, (r) => r.map((x, i) => (i === Number(el.dataset.i) ? { ...x, qty: v } : x))),
});

/** Bersihkan resep sebelum disimpan (buang baris kosong, ubah qty ke angka). */
export const cleanRecipe = (recipe) =>
  (recipe || []).map((r) => ({ ingredient_id: r.ingredient_id, qty: decimal(r.qty) }))
    .filter((r) => r.ingredient_id && r.qty > 0);

export function recipeEditor(scope, recipe, ingredients) {
  const rows = (recipe || []).map((r, i) => {
    const ing = ingredients.find((x) => x.id === r.ingredient_id);
    return `<div class="recipe-row">
      <select class="field sm grow" data-ch="recipe.ingredient" data-scope="${scope}" data-i="${i}" aria-label="Bahan">
        <option value="">— pilih bahan —</option>
        ${ingredients.map((x) => `<option value="${esc(x.id)}" ${x.id === r.ingredient_id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
      </select>
      <input class="field sm w-90 right" inputmode="decimal" data-k="rq-${scope}-${i}" data-in="recipe.qty" data-scope="${scope}" data-i="${i}" value="${esc(r.qty || '')}" placeholder="0" aria-label="Takaran">
      <span class="muted small w-50">${esc(ing ? ing.unit : '')}</span>
      <button class="btn btn-icon" aria-label="Hapus baris" data-a="recipe.remove" data-scope="${scope}" data-i="${i}">${icon.trash(18)}</button>
    </div>`;
  }).join('');
  return `<div class="recipe">
    <div class="lbl">Resep bahan baku <span class="muted normal">(takaran per 1 porsi, otomatis memotong stok bahan)</span></div>
    ${rows || '<div class="muted small">Belum ada resep.</div>'}
    ${ingredients.length
      ? `<button class="btn btn-sm" data-a="recipe.add" data-scope="${scope}">${icon.plus(16)}Tambah bahan</button>`
      : '<div class="muted xsmall">Tambahkan bahan baku dulu di halaman Stok.</div>'}
  </div>`;
}
