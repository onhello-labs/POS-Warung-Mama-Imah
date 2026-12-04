/*
 * PERUBAHAN:
 * - Menambah printKitchenTicket() untuk mencetak struk dapur.
 */
/**
 * Cetak lewat dialog print browser.
 * Konten dirender oleh komponen <PrintRoot> dari state `print`
 * (disembunyikan di layar, hanya tampil saat print).
 * Untuk printer thermal Bluetooth di Android: pasang aplikasi RawBT, lalu pilih
 * RawBT sebagai printer di dialog cetak Chrome.
 */
import { setState } from '../core/store';
import { isValidEan13 } from '../domain/barcode';

function setPageSize(widthMm) {
  let style = document.getElementById('print-page-size');
  if (!style) {
    style = document.createElement('style');
    style.id = 'print-page-size';
    document.head.appendChild(style);
  }
  style.textContent = `@media print { @page { size: ${widthMm}mm auto; margin: 2mm 0; } }`;
}

function doPrint() {
  return new Promise((resolve) => {
    // beri waktu React merender & gambar (logo/barcode) termuat
    setTimeout(() => {
      try { window.print(); } catch { /* diblokir di beberapa lingkungan */ }
      resolve();
    }, 200);
  });
}

export async function printReceipt(biz, sale, channels) {
  setPageSize(biz.paper === '80' ? 80 : 58);
  setState({ print: { kind: 'receipt', biz, sale, channels } });
  await doPrint();
}

/** Struk dapur: hanya item yang dimasak, huruf besar, tanpa harga. */
export async function printKitchenTicket(biz, sale, channels) {
  setPageSize(biz.paper === '80' ? 80 : 58);
  setState({ print: { kind: 'kitchen', biz, sale, channels } });
  await doPrint();
}

/** Cetak label barcode untuk produk (beberapa salinan). */
export async function printBarcodeLabels(product, price, copies = 1) {
  const { default: JsBarcode } = await import('jsbarcode');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  JsBarcode(svg, product.barcode, {
    format: isValidEan13(product.barcode) ? 'EAN13' : 'CODE128', height: 40, width: 1.6, fontSize: 12, margin: 0,
  });
  setPageSize(58);
  setState({ print: { kind: 'labels', name: product.name, price, copies, svg: svg.outerHTML } });
  await doPrint();
}
