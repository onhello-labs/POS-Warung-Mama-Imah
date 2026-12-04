'use client';
/** Layar KELOLA MENU: produk (harga per saluran, barcode, resep), topping, tipe seblak. */
import { useAppState } from '@/lib/core/store';
import { rp, num, initials } from '@/lib/core/format';
import { priceOf } from '@/lib/domain/cart';
import { allCategories } from '@/lib/ui/selectors';
import { menu, productForm as pf, toppingForm as tf } from '@/lib/actions/menu';
import RecipeEditor from './RecipeEditor';
import { icon } from '../icons';
import {
  Btn, FileBtn, Field, Card, Check, Chips, Lbl, FieldBlock, Form, Grid2, ListHead, Select, GroupHead, TRow, Badge,
  CenterBox, PageHead, PTile, Segmented, chipClass, headSegClass,
} from '../ui';

const TABS = [{ id: 'produk', label: 'Produk' }, { id: 'kategori', label: 'Kategori' }, { id: 'topping', label: 'Topping / Isian' }, { id: 'tipe', label: 'Tipe Seblak' }];

const twoPane = 'flex min-h-0 flex-1 gap-4 max-md:flex-col max-md:overflow-y-auto';
const listCard = 'scroll-area min-h-0 w-[420px] shrink-0 max-lg:w-[340px] max-md:max-h-[45vh] max-md:w-full';
const formCard = 'scroll-area min-h-0 flex-1 p-5 max-md:min-h-[60vh]';

function PriceInputs({ prices, channels, onChange }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2.5">
      {channels.map((c) => (
        <FieldBlock key={c.id} label="Harga jual *">
          <Field inputMode="numeric" placeholder={'0'}
            value={prices[c.id] === '' || prices[c.id] == null ? '' : num(prices[c.id])}
            onChange={(e) => onChange(c.id, e.target.value)} />
        </FieldBlock>
      ))}
    </div>
  );
}

const Placeholder = ({ children }) => (
  <Card className={formCard}><CenterBox className="h-full text-[13px] text-muted">{children}</CenterBox></Card>
);

function ProductList({ s }) {
  const cats = allCategories(s);
  const sel = s.menu.productForm && s.menu.productForm.id;
  return (
    <Card className={listCard}>
      <ListHead><b>{s.data.products.length} produk</b><Btn size="sm" onClick={() => menu.newProduct()}>{icon.plus(16)}Produk Baru</Btn></ListHead>
      {cats.map((c) => {
        const list = s.data.products.filter((p) => p.category === c);
        return (
        <div key={c}>
          <GroupHead className="flex items-center justify-between gap-2">
            <span>{c}</span>
            <button type="button" className="text-xs font-bold normal-case tracking-normal text-navy hover:underline" onClick={() => menu.newProduct(c)}>+ Tambah produk</button>
          </GroupHead>
          {!list.length && <div className="px-4 py-3 text-xs text-muted">Belum ada produk di kategori ini.</div>}
          {list.map((p) => (
            <TRow key={p.id} on={sel === p.id} onClick={() => menu.selectProduct(p.id)}>
              <PTile variant={p.kind === 'variant'} size="xs" src={p.image}>{!p.image && initials(p.name)}</PTile>
              <div className="flex-1">
                <div className="text-[13px] font-bold">{p.name}</div>
                <div className="text-xs text-muted">
                  {rp(priceOf(p, 'warung'))}{p.kind === 'variant' ? ' · varian' : ''}{p.track_stock ? ' · stok ' + num(p.stock) : ''}{p.barcode ? ' · ' + p.barcode : ''}
                </div>
              </div>
              {!p.active ? <Badge tone="bad">Nonaktif</Badge> : p.track_stock && Number(p.stock) <= 0 ? <Badge tone="bad">Habis</Badge> : null}
            </TRow>
          ))}
        </div>
        );
      })}
    </Card>
  );
}

function ProductForm({ s }) {
  const f = s.menu.productForm;
  if (!f) return <Placeholder>Pilih produk untuk diubah,<br />atau tekan “Produk Baru”.</Placeholder>;
  const cats = allCategories(s);
  const isVariant = f.kind === 'variant';
  return (
    <Card className={formCard}>
      <Form className="max-w-[620px]">
        <h2>{f.id ? 'Ubah Produk' : 'Produk Baru'}</h2>
        <div>
          <Lbl>Foto produk</Lbl>
          <div className="flex items-center gap-3">
            <PTile variant={isVariant} src={f.image} className="size-24 text-[26px] max-sm:size-24">{!f.image && initials(f.name)}</PTile>
            <div className="flex flex-col items-start gap-2">
              <div className="flex flex-wrap gap-2">
                <FileBtn onFile={pf.image}>{f.image ? 'Ganti Foto' : 'Pilih Foto'}</FileBtn>
                {f.image && <Btn size="sm" variant="danger" onClick={pf.clearImage}>Hapus Foto</Btn>}
              </div>
              <div className="text-xs text-muted">Opsional. Tekan “Simpan Produk” untuk menyimpan.</div>
            </div>
          </div>
        </div>
        <FieldBlock label="Nama Produk *"><Field value={f.name} onChange={(e) => pf.field('name', e.target.value)} /></FieldBlock>
        <Grid2>
          <FieldBlock label="Kategori *">
            <Select value={f.category} onChange={(e) => pf.field('category', e.target.value)}>
              {!cats.includes(f.category) && <option value={f.category}>{f.category || 'Pilih kategori'}</option>}
              {cats.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </FieldBlock>
          <FieldBlock label="Deskripsi"><Field value={f.description} placeholder="opsional" onChange={(e) => pf.field('description', e.target.value)} /></FieldBlock>
        </Grid2>
        <div><Lbl>Harga (Rp)</Lbl><PriceInputs prices={f.prices} channels={s.data.settings.channels} onChange={pf.price} /></div>
        <Check checked={isVariant} onChange={pf.variant}>Seblak / pakai varian (level pedas, tipe &amp; topping)</Check>
        {isVariant && <Check className="pl-[30px]" checked={f.custom} onChange={(v) => pf.check('custom', v)}>Isian pilih sendiri (harga = dasar + isian)</Check>}
        {!isVariant && (
          <>
            <FieldBlock label="Barcode">
              <div className="flex items-center gap-2">
                <Field className="flex-1" inputMode="numeric" value={f.barcode} placeholder="scan / ketik / buat" onChange={(e) => pf.field('barcode', e.target.value)} />
                <Btn onClick={pf.scanBarcode} title="Scan pakai kamera">{icon.scan()}</Btn>
                <Btn onClick={pf.genBarcode} title="Buat barcode untuk produk tanpa barcode">Buat</Btn>
                <Btn onClick={pf.printLabel} disabled={!f.barcode} title="Cetak stiker barcode">{icon.print()}</Btn>
              </div>
            </FieldBlock>
            <Check checked={f.track_stock} onChange={(v) => pf.check('track_stock', v)}>Produk jadi: lacak stok per pcs</Check>
            {f.track_stock && (f.id
              ? <div className="pl-[30px] text-[13px] text-muted">Stok sekarang: <b>{num(f.stock)}</b>. Tambah/koreksi stok di halaman Stok.</div>
              : <div className="pl-[30px]"><FieldBlock label="Stok awal"><Field className="w-40" inputMode="numeric" value={f.stock} onChange={(e) => pf.field('stock', e.target.value)} /></FieldBlock></div>)}
          </>
        )}
        <RecipeEditor scope="pf" rows={f.recipe} ingredients={s.data.ingredients} />
        <Check checked={f.active} onChange={(v) => pf.check('active', v)}>Tersedia untuk dijual</Check>
        <div className="flex flex-wrap items-center gap-2">
          <Btn size="lg" variant="primary" className="w-[200px]" onClick={menu.saveProduct} disabled={!f.name.trim() || !f.category.trim()}>Simpan Produk</Btn>
          {f.id && <Btn size="lg" variant="danger" onClick={menu.deleteProduct}>Hapus</Btn>}
          <Btn size="lg" onClick={menu.cancelProduct}>Batal</Btn>
        </div>
      </Form>
    </Card>
  );
}

function ToppingTab({ s }) {
  const f = s.menu.toppingForm;
  return (
    <div className={twoPane}>
      <Card className={listCard}>
        <ListHead><b>{s.data.toppings.length} topping</b><Btn size="sm" onClick={menu.newTopping}>{icon.plus(16)}Topping Baru</Btn></ListHead>
        {s.data.toppings.map((t) => (
          <TRow key={t.id} on={f && f.id === t.id} onClick={() => menu.selectTopping(t.id)}>
            <div className="flex-1">
              <div className="text-[13px] font-bold">{t.name}</div>
              <div className="text-xs text-muted">{rp(priceOf(t, 'warung'))}{t.recipe && t.recipe.length ? ' · ' + t.recipe.length + ' bahan' : ''}</div>
            </div>
            {t.popular && <Badge>Populer</Badge>}
          </TRow>
        ))}
      </Card>
      {f ? (
        <Card className={formCard}>
          <Form className="max-w-[620px]">
            <h2>{f.id ? 'Ubah Topping' : 'Topping Baru'}</h2>
            <FieldBlock label="Nama *"><Field value={f.name} onChange={(e) => tf.field('name', e.target.value)} /></FieldBlock>
            <div><Lbl>Harga (Rp)</Lbl><PriceInputs prices={f.prices} channels={s.data.settings.channels} onChange={tf.price} /></div>
            <Check checked={f.popular} onChange={tf.popular}>Populer (tampil juga di seblak biasa)</Check>
            <div className="text-xs text-muted">Seblak “Pilih Sendiri” selalu menampilkan semua topping.</div>
            <RecipeEditor scope="tf" rows={f.recipe} ingredients={s.data.ingredients} />
            <div className="flex flex-wrap items-center gap-2">
              <Btn size="lg" variant="primary" className="w-[200px]" onClick={menu.saveTopping} disabled={!f.name.trim()}>Simpan Topping</Btn>
              {f.id && <Btn size="lg" variant="danger" onClick={menu.deleteTopping}>Hapus</Btn>}
              <Btn size="lg" onClick={menu.cancelTopping}>Batal</Btn>
            </div>
          </Form>
        </Card>
      ) : <Placeholder>Pilih topping untuk diubah,<br />atau tekan “Topping Baru”.</Placeholder>}
    </div>
  );
}

function KategoriTab({ s }) {
  const value = s.menu.newCategory || '';
  return (
    <Card pad>
      <Form className="max-w-[640px]">
        <div className="text-[13px] text-muted">Kategori mengelompokkan menu di Kasir. Ketik di kolom nama untuk menggantinya.</div>
        <div className="flex items-center gap-2">
          <Field className="flex-1" value={value} placeholder="Nama kategori baru, mis. Makanan Berat"
            onChange={(e) => menu.newCategory(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') menu.addCategory(); }} />
          <Btn variant="primary" onClick={menu.addCategory} disabled={!value.trim()}>Tambah</Btn>
        </div>
        {allCategories(s).map((c) => {
          const count = s.data.products.filter((p) => p.category === c).length;
          return (
            <div key={c} className="flex items-center gap-2.5">
              <Field className="flex-1" aria-label={`Nama kategori ${c}`} defaultValue={c}
                onBlur={async (e) => {
                  const input = e.currentTarget;
                  await menu.renameCategory(c, input.value);
                  input.value = c; // bila berhasil, baris ini sudah diganti baris bernama baru
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
              <span className="w-20 text-right text-[13px] text-muted">{count} produk</span>
              <Btn onClick={() => menu.newProductIn(c)} title={`Tambah produk ke ${c}`}>{icon.plus(16)}Produk</Btn>
              <Btn variant="danger" onClick={() => menu.removeCategory(c)}>Hapus</Btn>
            </div>
          );
        })}
      </Form>
    </Card>
  );
}

function TipeTab({ s }) {
  return (
    <Card pad>
      <Form className="max-w-[640px]">
        <div className="text-[13px] text-muted">Tipe seblak jadi pilihan wajib saat memesan seblak.</div>
        <Chips wrap>
          {s.data.settings.tipes.map((t) => (
            <span key={t} className={chipClass(false)}>{t}
              <button type="button" aria-label={`Hapus ${t}`} className="bg-transparent pl-0.5 text-lg leading-none text-danger" onClick={() => menu.removeTipe(t)}>×</button>
            </span>
          ))}
        </Chips>
        <div className="flex items-center gap-2">
          <Field className="flex-1" value={s.menu.newTipe} placeholder="Nama tipe baru, mis. Kering"
            onChange={(e) => menu.newTipe(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') menu.addTipe(); }} />
          <Btn onClick={menu.addTipe} disabled={!s.menu.newTipe.trim()}>Tambah</Btn>
        </div>
      </Form>
    </Card>
  );
}

export default function MenuScreen() {
  const s = useAppState();
  const tab = s.menu.tab;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-6 pb-7 pt-5 max-md:overflow-y-auto max-md:p-4">
      <PageHead title="Kelola Menu" sub="Harga, barcode, resep bahan, topping, dan tipe seblak.">
        <Segmented items={TABS} value={tab} onChange={menu.tab} className={headSegClass} />
      </PageHead>
      {tab === 'produk' && <div className={twoPane}><ProductList s={s} /><ProductForm s={s} /></div>}
      {tab === 'kategori' && <KategoriTab s={s} />}
      {tab === 'topping' && <ToppingTab s={s} />}
      {tab === 'tipe' && <TipeTab s={s} />}
    </div>
  );
}
