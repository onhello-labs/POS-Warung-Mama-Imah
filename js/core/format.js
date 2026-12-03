/** Utilitas format angka, tanggal, dan teks. Murni (tanpa DOM). */

export const pad = (x, len = 2) => String(x).padStart(len, '0');

/** Escape teks sebelum disisipkan ke HTML. */
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 15000 → "15.000" */
export const num = (x) => String(Math.round(Math.abs(Number(x) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** 15000 → "Rp15.000" */
export const rp = (x) => ((Number(x) || 0) < 0 ? '-' : '') + 'Rp' + num(x);
/** Jumlah stok/takaran: 1.5 → "1,5" */
export const qtyFmt = (x) => {
  const v = Math.round((Number(x) || 0) * 100) / 100;
  return v.toLocaleString('id-ID', { maximumFractionDigits: 2 });
};
/** Ambil angka bulat dari input bebas ("15.000" → 15000) */
export const digits = (v) => Number(String(v ?? '').replace(/\D/g, '').slice(0, 12) || 0);
/** Ambil angka desimal ("1,5" → 1.5) */
export const decimal = (v) => {
  const s = String(v ?? '').replace(/[^\d,.-]/g, '').replace(',', '.');
  const x = parseFloat(s);
  return Number.isFinite(x) ? x : 0;
};

export const uid = () =>
  (globalThis.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

/* ---------- tanggal (waktu lokal perangkat, diasumsikan WIB) ---------- */
export const DAY = 86_400_000;
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = BULAN.map((b) => b.slice(0, 3));

const toDate = (v) => (v instanceof Date ? v : new Date(v));
/** "2026-12-02" (tanggal lokal) */
export const isoDay = (v = new Date()) => {
  const d = toDate(v);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** "2026-12" */
export const isoMonth = (v = new Date()) => isoDay(v).slice(0, 7);
/** "2026-12-02" → Date tengah malam lokal */
export const parseDay = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const dateLabel = (v) => {
  const d = toDate(v);
  return `${HARI[d.getDay()]}, ${pad(d.getDate())} ${BLN[d.getMonth()]} ${d.getFullYear()}`;
};
export const shortDate = (v) => {
  const d = toDate(v);
  return `${pad(d.getDate())} ${BLN[d.getMonth()]}`;
};
export const timeLabel = (v) => {
  const d = toDate(v);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const monthLabel = (v) => {
  const d = toDate(v);
  return `${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

/* ---------- teks ---------- */
export const initials = (s) =>
  (s || '?').replace(/^Seblak\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export const bizInitials = (s) =>
  (s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

/** Pesan error yang ramah dari objek error apa pun */
export const errMsg = (e) => {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e || 'Terjadi kesalahan');
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Tidak ada koneksi internet. Coba lagi.';
  if (/Invalid login credentials/i.test(m)) return 'Email atau password salah.';
  return m;
};

/** JSON dengan key terurut — untuk membandingkan objek (urutan key jsonb bisa berubah). */
export const stableJson = (v) => JSON.stringify(v, (_k, x) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, k) => { o[k] = x[k]; return o; }, {}) : x);
