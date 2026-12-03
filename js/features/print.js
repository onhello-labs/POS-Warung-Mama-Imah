/**
 * Cetak lewat dialog print browser.
 * Konten dimasukkan ke #print-root (disembunyikan di layar, hanya tampil saat print).
 * Untuk printer thermal Bluetooth di Android: pasang aplikasi RawBT, lalu pilih
 * RawBT sebagai printer di dialog cetak Chrome.
 */
import { receiptHTML } from '../ui/receipt.js';
import { loadScript } from './load-script.js';
import { esc } from '../core/format.js';
import { isValidEan13 } from '../domain/barcode.js';

const JSBARCODE = 'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js';

function printRoot() {
  let el = document.getElementById('print-root');
  if (!el) {
    el = document.createElement('div');
    el.id = 'print-root';
    document.body.appendChild(el);
  }
  return el;
}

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
    // beri waktu gambar (logo/barcode) ter-render
    setTimeout(() => {
      try { window.print(); } catch (e) { /* diblokir di beberapa lingkungan */ }
      resolve();
    }, 150);
  });
}

export async function printReceipt(biz, sale, channels) {
  setPageSize(biz.paper === '80' ? 80 : 58);
  printRoot().innerHTML = receiptHTML(biz, sale, { channels, print: true });
  await doPrint();
}

/** Cetak label barcode untuk produk (beberapa salinan). */
export async function printBarcodeLabels(product, price, copies = 1) {
  await loadScript(JSBARCODE, 'JsBarcode');
  const root = printRoot();
  setPageSize(58);
  root.innerHTML = Array.from({ length: copies }, () => `<div class="label">
    <div class="label-name">${esc(product.name)}</div><svg class="label-bc"></svg><div class="label-price">${esc(price)}</div></div>`).join('');
  root.querySelectorAll('.label-bc').forEach((svgEl) => {
    window.JsBarcode(svgEl, product.barcode, { format: isValidEan13(product.barcode) ? 'EAN13' : 'CODE128', height: 40, width: 1.6, fontSize: 12, margin: 0 });
  });
  await doPrint();
}
