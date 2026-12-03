/** Utilitas barcode EAN-13 (murni). */

/** Digit pemeriksa EAN-13 untuk 12 digit pertama. */
export function ean13CheckDigit(first12) {
  const d = String(first12).split('').map(Number);
  const sum = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

export const isValidEan13 = (code) =>
  /^\d{13}$/.test(code) && ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);

/**
 * Buat barcode internal untuk produk tanpa barcode pabrik.
 * Awalan "20"–"29" adalah rentang EAN untuk pemakaian internal toko,
 * jadi tidak akan bentrok dengan barcode produk pabrikan.
 */
export function generateInternalBarcode(existing = new Set()) {
  for (let i = 0; i < 50; i++) {
    const body = '20' + String(Math.floor(Math.random() * 1e10)).padStart(10, '0');
    const code = body + ean13CheckDigit(body);
    if (!existing.has(code)) return code;
  }
  throw new Error('Gagal membuat barcode unik');
}

/** Rapikan hasil scan (hapus spasi/karakter kontrol). */
export const normalizeCode = (raw) => String(raw || '').replace(/[\s\u0000-\u001f]/g, '').trim();
