'use client';
/*
 * PERUBAHAN:
 * - Tab baru "Per Kategori" (KategoriTab): status stok tiap produk, dikelompokkan per kategori.
 * - Bahan yang menipis sekarang berwarna kuning, yang habis merah.
 */
/** Layar STOK: bahan baku, produk jadi, dan riwayat pergerakan stok (+ modalnya). */
import { useEffect } from 'react';
import { useAppState, getState } from '@/lib/core/store';
import { qtyFmt, decimal, dateLabel, timeLabel } from '@/lib/core/format';
import { UNITS } from '@/lib/domain/defaults';
import { lowIngredients, stockByCategory, STOCK_STATUS, LOW_STOCK } from '@/lib/domain/inventory';
import { allCategories } from '@/lib/ui/selectors';
import { onTableChange } from '@/lib/data/repo';
import { stok, stockMove, ing, loadMoves, findStockTarget } from '@/lib/actions/stok';
import { icon } from '../icons';
import {
  Btn, Field, Select, Card, Modal, FieldBlock, Form, Grid2, ListHead, Badge, EmptyText, PageHead, Segmented,
  Table, THead, Th, Tr, Td, cn, headSegClass,
} from '../ui';

const TABS = [
  { id: 'kategori', label: 'Per Kategori' }, { id: 'bahan', label: 'Bahan Baku' },
  { id: 'produk', label: 'Produk Jadi' }, { id: 'riwayat', label: 'Riwayat' },
];
const REASON = { sale: 'Terjual', refund: 'Refund', restock: 'Barang masuk', adjust: 'Koreksi' };
const tabCard = 'scroll-area flex-1';

const Actions = ({ kind, id }) => (
  <div className="flex items-center justify-end gap-2">
    <Btn size="sm" onClick={() => stok.move(kind, id, 'restock')}>{icon.plus(16)}Masuk</Btn>
    <Btn size="sm" onClick={() => stok.move(kind, id, 'adjust')}>Koreksi</Btn>
    {kind === 'ingredient' && <Btn size="sm" square aria-label="Ubah" onClick={() => ing.edit(id)}>{icon.edit(16)}</Btn>}
  </div>
);

/* ---------- status stok per kategori ---------- */
const SOURCE_LABEL = { product: 'Stok produk', recipe: 'Bahan resep' };
const STATUS_ORDER = ['out', 'low', 'ok', 'none', 'inactive'];

const StatusBadge = ({ status }) => <Badge tone={status.tone}>{status.label}</Badge>;

function remainingText(status) {
  if (status.left == null) return '—';
  return (status.source === 'recipe' ? '± ' : '') + qtyFmt(status.left) + ' ' + status.unit;
}

/** Ringkasan di kepala kartu: "2 Habis · 1 Menipis · 5 Aman" */
function CategorySummary({ counts }) {
  const keys = STATUS_ORDER.filter((k) => counts[k]);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {keys.map((k) => <Badge key={k} tone={STOCK_STATUS[k].tone}>{counts[k]} {STOCK_STATUS[k].label}</Badge>)}
    </div>
  );
}

/** Status keseluruhan kategori: ikut status terburuk produknya. */
function overallStatus(counts) {
  if (counts.out) return { tone: 'bad', label: 'Perlu restok' };
  if (counts.low) return { tone: 'warn', label: 'Sebagian menipis' };
  if (counts.ok) return { tone: 'ok', label: 'Stok aman' };
  return { tone: 'muted', label: 'Tidak dilacak' };
}

function KategoriTab({ s }) {
  const groups = stockByCategory(s.data.products, s.data.ingredients, allCategories(s));
  if (!groups.length) return <Card className={tabCard}><EmptyText>Belum ada produk.</EmptyText></Card>;
  return (
    <div className="scroll-area flex flex-1 flex-col gap-4">
      {groups.map(({ category, rows, counts }) => {
        const overall = overallStatus(counts);
        return (
          <Card key={category} className="shrink-0 overflow-hidden">
            <ListHead className="static flex-wrap">
              <div className="flex items-center gap-2.5">
                <h2>{category}</h2>
                <span className="text-xs text-muted">{rows.length} produk</span>
                <Badge tone={overall.tone}>{overall.label}</Badge>
              </div>
              <CategorySummary counts={counts} />
            </ListHead>
            <Table>
              <THead><Th>Produk</Th><Th>Sumber stok</Th><Th right>Sisa</Th><Th>Status</Th></THead>
              <tbody>
                {rows.map(({ product: p, status }) => (
                  <Tr key={p.id}>
                    <Td className="font-bold">{p.name}</Td>
                    <Td className="text-muted">{SOURCE_LABEL[status.source] || '—'}</Td>
                    <Td right className={cn('whitespace-nowrap', status.key === 'out' && 'font-bold text-danger', status.key === 'low' && 'font-bold text-warn')}>{remainingText(status)}</Td>
                    <Td><StatusBadge status={status} /></Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        );
      })}
      <div className="pb-2 text-xs text-muted">
        Menipis = sisa ≤ {LOW_STOCK} pcs / porsi. Produk berresep dihitung dari stok bahan baku (perkiraan porsi yang masih bisa dibuat).
      </div>
    </div>
  );
}

function BahanTab({ s }) {
  const list = s.data.ingredients;
  const low = new Set(lowIngredients(list).map((i) => i.id));
  return (
    <Card className={tabCard}>
      <ListHead>
        <b>{list.length} bahan{low.size > 0 && <> · <span className="text-danger">{low.size} menipis</span></>}</b>
        <Btn size="sm" onClick={ing.create}>{icon.plus(16)}Bahan Baru</Btn>
      </ListHead>
      {list.length ? (
        <Table>
          <THead><Th>Bahan</Th><Th right>Stok</Th><Th right>Batas minimum</Th><Th>Status</Th><Th /></THead>
          <tbody>
            {list.map((i) => (
              <Tr key={i.id}>
                <Td className="font-bold">{i.name}</Td>
                <Td right className="whitespace-nowrap">{qtyFmt(i.stock)} {i.unit}</Td>
                <Td right className="whitespace-nowrap text-muted">{qtyFmt(i.min_stock)} {i.unit}</Td>
                <Td>{!low.has(i.id) ? <Badge>Aman</Badge> : Number(i.stock) <= 0 ? <Badge tone="bad">Habis</Badge> : <Badge tone="warn">Menipis</Badge>}</Td>
                <Td><Actions kind="ingredient" id={i.id} /></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : <EmptyText>Belum ada bahan baku. Tambahkan bahan, lalu isi resep di halaman Menu.</EmptyText>}
    </Card>
  );
}

function ProdukTab({ s }) {
  const list = s.data.products.filter((p) => p.track_stock);
  return (
    <Card className={tabCard}>
      <ListHead><b>{list.length} produk jadi</b><Btn size="sm" onClick={stok.scanProduct}>{icon.scan(16)}Scan barang masuk</Btn></ListHead>
      {list.length ? (
        <Table>
          <THead><Th>Produk</Th><Th>Barcode</Th><Th right>Stok</Th><Th /></THead>
          <tbody>
            {list.map((p) => (
              <Tr key={p.id}>
                <Td className="font-bold">{p.name}</Td>
                <Td className="text-muted">{p.barcode || '-'}</Td>
                <Td right className={cn('whitespace-nowrap', Number(p.stock) <= 0 ? 'font-bold text-danger' : Number(p.stock) <= 5 && 'font-bold text-warn')}>{qtyFmt(p.stock)} pcs</Td>
                <Td><Actions kind="product" id={p.id} /></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : <EmptyText>Belum ada produk yang dilacak stoknya. Centang “lacak stok” di form produk (halaman Menu).</EmptyText>}
    </Card>
  );
}

function RiwayatTab({ s }) {
  const ingById = new Map(s.data.ingredients.map((i) => [i.id, i]));
  const prodById = new Map(s.data.products.map((p) => [p.id, p]));
  return (
    <Card className={tabCard}>
      {s.stok.moves.length ? (
        <Table>
          <THead><Th>Waktu</Th><Th>Barang</Th><Th right>Jumlah</Th><Th>Jenis</Th><Th>Catatan</Th></THead>
          <tbody>
            {s.stok.moves.map((m, idx) => {
              const target = m.ingredient_id ? ingById.get(m.ingredient_id) : prodById.get(m.product_id);
              const unit = m.ingredient_id ? (target ? target.unit : '') : 'pcs';
              return (
                <Tr key={m.id || idx}>
                  <Td className="whitespace-nowrap text-muted">{dateLabel(m.ts).split(', ')[1]} {timeLabel(m.ts)}</Td>
                  <Td className="font-bold">{target ? target.name : '(dihapus)'}</Td>
                  <Td right className={cn('whitespace-nowrap', Number(m.qty) < 0 ? 'text-danger' : 'text-ok')}>{Number(m.qty) > 0 ? '+' : ''}{qtyFmt(m.qty)} {unit}</Td>
                  <Td>{REASON[m.reason] || m.reason}</Td>
                  <Td className="text-muted">{m.note || ''}</Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      ) : <EmptyText>Belum ada pergerakan stok.</EmptyText>}
    </Card>
  );
}

export default function StokScreen() {
  const s = useAppState();

  useEffect(() => {
    if (getState().stok.tab === 'riwayat') loadMoves();
    return onTableChange('stock_moves', () => { if (getState().stok.tab === 'riwayat') loadMoves(); });
  }, []);

  const tab = s.stok.tab;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-6 pb-7 pt-5 max-md:overflow-y-auto max-md:p-4">
      <PageHead title="Stok" sub="Bahan baku berkurang otomatis sesuai resep. Produk jadi berkurang per pcs terjual.">
        <Segmented items={TABS} value={tab} onChange={stok.tab} className={headSegClass} />
      </PageHead>
      {tab === 'kategori' && <KategoriTab s={s} />}
      {tab === 'bahan' && <BahanTab s={s} />}
      {tab === 'produk' && <ProdukTab s={s} />}
      {tab === 'riwayat' && <RiwayatTab s={s} />}
    </div>
  );
}

export function StockMoveModal({ s }) {
  const m = s.stockMove;
  const target = m && findStockTarget(s, m.kind, m.id);
  if (!target) return null;
  const unit = m.kind === 'ingredient' ? target.unit : 'pcs';
  const restock = m.mode === 'restock';
  const value = decimal(m.qty);
  const after = m.qty === '' ? null : restock ? Number(target.stock) + value : value;
  return (
    <Modal
      size="sm"
      title={`${restock ? 'Barang Masuk' : 'Koreksi Stok'} · ${target.name}`}
      sub={<>Stok sekarang: <b>{qtyFmt(target.stock)} {unit}</b></>}
      foot={<><div className="flex-1" /><Btn variant="primary" onClick={stockMove.save} disabled={m.qty === ''}>Simpan</Btn></>}
    >
      <Form>
        <FieldBlock label={restock ? `Jumlah masuk (${unit})` : `Stok sebenarnya setelah dihitung (${unit})`}>
          <Field autoFocus inputMode="decimal" value={m.qty} onChange={(e) => stockMove.qty(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') stockMove.save(); }} />
        </FieldBlock>
        <FieldBlock label="Catatan">
          <Field value={m.note} placeholder={restock ? 'mis. belanja pasar' : 'mis. hitung ulang, rusak'} onChange={(e) => stockMove.note(e.target.value)} />
        </FieldBlock>
        {after != null && <div className="text-[13px] text-muted">Stok setelah disimpan: <b>{qtyFmt(after)} {unit}</b></div>}
        {restock && <div className="text-xs text-muted">Biaya belanjanya catat di halaman Pengeluaran supaya laba bersih akurat.</div>}
      </Form>
    </Modal>
  );
}

export function IngFormModal({ s }) {
  const f = s.ingForm;
  if (!f) return null;
  return (
    <Modal
      size="sm"
      title={f.id ? 'Ubah Bahan' : 'Bahan Baru'}
      foot={(
        <>
          {f.id && <Btn variant="danger" onClick={ing.remove}>Hapus</Btn>}
          <div className="flex-1" />
          <Btn variant="primary" onClick={ing.save} disabled={!f.name.trim()}>Simpan</Btn>
        </>
      )}
    >
      <Form>
        <FieldBlock label="Nama bahan *"><Field autoFocus value={f.name} onChange={(e) => ing.field('name', e.target.value)} /></FieldBlock>
        <Grid2>
          <FieldBlock label="Satuan">
            <Select value={f.unit} onChange={(e) => ing.field('unit', e.target.value)}>
              {UNITS.map((u) => <option key={u}>{u}</option>)}
            </Select>
          </FieldBlock>
          <FieldBlock label="Batas minimum">
            <Field inputMode="decimal" placeholder="0" value={f.min_stock} onChange={(e) => ing.field('min_stock', e.target.value)} />
          </FieldBlock>
        </Grid2>
        {!f.id && (
          <FieldBlock label="Stok awal">
            <Field inputMode="decimal" placeholder="0" value={f.stock} onChange={(e) => ing.field('stock', e.target.value)} />
          </FieldBlock>
        )}
        <div className="text-xs text-muted">Kalau stok ≤ batas minimum, bahan ditandai “menipis” dan ikut di laporan WhatsApp.</div>
      </Form>
    </Modal>
  );
}
