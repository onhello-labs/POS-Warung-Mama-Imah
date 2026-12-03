'use client';
/** Modal pilih varian seblak (level pedas, tipe, topping/isian, catatan, porsi). */
import { rp, num, initials } from '@/lib/core/format';
import { LEVELS } from '@/lib/domain/defaults';
import { priceOf } from '@/lib/domain/cart';
import { variant, evaluateVariant } from '@/lib/actions/variant';
import { icon } from '../icons';
import { Modal, Stepper, Btn, LinkBtn, Area, PTile, cn } from '../ui';

const optClass = (on, tone = 'orange') => cn(
  'flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-chip bg-white px-2.5 py-2 text-sm font-semibold hover:border-slate-400',
  on && tone === 'orange' && 'border-orange bg-[#FFF4ED] text-warn hover:border-orange',
  on && tone === 'blue' && 'border-navy bg-sel text-navy hover:border-navy',
);
const topClass = (on) => cn(
  'flex min-h-[52px] items-center gap-2.5 rounded-xl border-[1.5px] border-chip bg-white px-3 py-1.5 text-left text-sm font-semibold',
  on && 'border-navy bg-sel',
);
const optGrid = 'grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5';

const Section = ({ title, note, required = true, children }) => (
  <div className="mb-5 flex flex-col gap-2.5">
    <div className="flex items-baseline justify-between">
      <b>{title}</b>
      {required ? <span className="text-xs font-bold text-warn">{note}</span> : <span className="text-xs text-muted">{note}</span>}
    </div>
    {children}
  </div>
);

export default function VariantModal({ s }) {
  const dr = s.variant;
  if (!dr) return null;
  const { product, unit, topsSum, hint, ok } = evaluateVariant(s);
  if (!product) return null;
  const ch = s.cart.channel;
  const allTops = s.data.toppings;

  let toppings = null;
  if (product.custom) {
    toppings = (
      <Section title="Pilih Isian Sendiri" note="Wajib · min. 1 isian">
        <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[#FFF4ED] px-3.5 py-2 text-[13px] font-semibold text-warn">
          <span>{dr.tops.length
            ? `${dr.tops.length} isian · +${rp(topsSum)} (dasar ${rp(priceOf(product, ch))})`
            : `Belum ada isian · harga dasar ${rp(priceOf(product, ch))}`}</span>
          <LinkBtn onClick={variant.clearIsi}>Reset isian</LinkBtn>
        </div>
        <div className={optGrid}>
          {allTops.map((t) => {
            const c = dr.tops.filter((x) => x === t.id).length;
            return (
              <div key={t.id} className={cn(topClass(c > 0), 'flex-col items-stretch gap-2 p-2.5')}>
                <div><div className="font-bold">{t.name}</div><div className="text-xs text-muted">{rp(priceOf(t, ch))} / porsi</div></div>
                <Stepper className="justify-between" value={c} label={t.name} decDisabled={!c}
                  onDec={() => variant.isiDec(t.id)} onInc={() => variant.isiInc(t.id)} />
              </div>
            );
          })}
        </div>
      </Section>
    );
  } else {
    const list = allTops.filter((t) => t.popular || dr.tops.includes(t.id));
    if (list.length) {
      toppings = (
        <Section title="Topping Tambahan" note="Opsional · boleh lebih dari 1" required={false}>
          <div className={optGrid}>
            {list.map((t) => {
              const on = dr.tops.includes(t.id);
              return (
                <button key={t.id} type="button" className={topClass(on)} onClick={() => variant.toggleTop(t.id)}>
                  <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px] border-slate-400 bg-white', on && 'border-navy bg-navy text-white')}>
                    {on && icon.check(14)}
                  </span>
                  <span className="flex-1">{t.name}<br /><span className="text-xs text-muted">+{num(priceOf(t, ch))}</span></span>
                </button>
              );
            })}
          </div>
        </Section>
      );
    }
  }

  return (
    <Modal
      size="lg"
      title={product.name}
      sub={`${rp(priceOf(product, ch))}${product.description ? ' · ' + product.description : ''}`}
      lead={<PTile variant size="sm" src={product.image}>{!product.image && initials(product.name)}</PTile>}
      foot={(
        <>
          <Stepper value={dr.qty} label="porsi" onDec={variant.qtyDec} onInc={variant.qtyInc} />
          <div className="flex-1 text-[13px] font-semibold text-warn">{hint}</div>
          <Btn size="lg" variant="primary" className="w-[320px] max-w-full" disabled={!ok} onClick={variant.commit}>
            {dr.editKey ? 'Simpan' : 'Tambah'} · {rp(unit * dr.qty)}
          </Btn>
        </>
      )}
    >
      <Section title="Tingkat Kepedasan" note="Wajib · pilih 1">
        <div className="grid grid-cols-4 gap-2.5 max-sm:grid-cols-2">
          {LEVELS.map((l) => (
            <button key={l.id} type="button" className={optClass(dr.level === l.id)} onClick={() => variant.level(l.id)}>
              <span className="flex h-4 gap-0.5 text-red-600">
                {l.chili ? Array.from({ length: l.chili }, (_, i) => icon.chili(i)) : <span className="text-xs text-muted">tanpa cabai</span>}
              </span>
              {l.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Tipe Seblak" note="Wajib · pilih 1">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2.5">
          {s.data.settings.tipes.map((t) => (
            <button key={t} type="button" className={optClass(dr.tipe === t, 'blue')} onClick={() => variant.tipe(t)}>{t}</button>
          ))}
        </div>
      </Section>
      {toppings}
      <label className="mb-5 flex flex-col gap-2.5">
        <b>Catatan <span className="text-xs font-normal text-muted">(opsional)</span></b>
        <Area rows={2} value={dr.note} placeholder="Contoh: kuahnya dikit, tanpa daun bawang" onChange={(e) => variant.note(e.target.value)} />
      </label>
    </Modal>
  );
}
