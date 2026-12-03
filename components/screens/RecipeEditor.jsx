"use client";
/** Editor resep bahan baku (dipakai form Produk & Topping). */
import { recipe } from "@/lib/actions/recipe";
import { icon } from "../icons";
import { Btn, Field, Select, Lbl } from "../ui";

export default function RecipeEditor({ scope, rows, ingredients }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-head p-3">
      <Lbl>
        Resep bahan baku{" "}
        <span className="font-medium normal-case tracking-normal text-muted">
          (takaran per 1 porsi, otomatis memotong stok bahan)
        </span>
      </Lbl>
      {(rows || []).length ? (
        rows.map((r, i) => {
          const ing = ingredients.find((x) => x.id === r.ingredient_id);
          return (
            <div key={i} className="flex items-center gap-2">
              <Select
                small
                className="flex-1"
                aria-label="Bahan"
                value={r.ingredient_id}
                onChange={(e) => recipe.ingredient(scope, i, e.target.value)}
              >
                <option value="">— pilih bahan —</option>
                {ingredients.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
              <Field
                small
                className="w-[90px] text-right"
                inputMode="decimal"
                aria-label="Takaran"
                placeholder="0"
                value={r.qty || ""}
                onChange={(e) => recipe.qty(scope, i, e.target.value)}
              />
              <span className="w-[50px] text-[13px] text-muted">
                {ing ? ing.unit : ""}
              </span>
              <Btn
                square
                aria-label="Hapus baris"
                onClick={() => recipe.remove(scope, i)}
              >
                {icon.trash(18)}
              </Btn>
            </div>
          );
        })
      ) : (
        <div className="text-[13px] text-muted">Belum ada resep.</div>
      )}
      {ingredients.length ? (
        <Btn size="sm" className="self-start" onClick={() => recipe.add(scope)}>
          {icon.plus(16)}Tambah bahan
        </Btn>
      ) : (
        <div className="text-xs text-muted">
          Tambahkan bahan baku dulu di halaman Stok.
        </div>
      )}
    </div>
  );
}
