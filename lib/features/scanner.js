/**
 * Scan barcode:
 *  1. Kamera tablet/HP  → BarcodeDetector bawaan Chrome Android,
 *                         fallback ke library ZXing untuk browser lain.
 *  2. Scanner USB/Bluetooth (bertingkah seperti keyboard) → listenKeyboardScanner().
 *
 * Overlay kamera dibuat langsung di <body> (di luar pohon React)
 * supaya video tidak terputus ketika state berubah.
 */
import { normalizeCode } from '../domain/barcode';

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'];
const SAME_CODE_COOLDOWN = 1500;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 1500;
    g.gain.value = 0.08;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.09);
    o.onended = () => ctx.close();
  } catch { /* audio tidak tersedia */ }
}

async function nativeDetector() {
  if (!('BarcodeDetector' in window)) return null;
  try {
    const supported = await window.BarcodeDetector.getSupportedFormats();
    const formats = FORMATS.filter((f) => supported.includes(f));
    return formats.length ? new window.BarcodeDetector({ formats }) : null;
  } catch { return null; }
}

/**
 * Buka kamera untuk scan.
 * @param {object} o
 * @param {string} o.title
 * @param {(code:string)=>string|Promise<string>} o.onCode  kembalikan pesan status
 * @param {boolean} [o.continuous=true]  tetap terbuka setelah 1 scan
 * @returns {() => void} fungsi untuk menutup
 */
export function openCameraScanner({ title = 'Scan barcode', onCode, continuous = true }) {
  const overlay = document.createElement('div');
  overlay.className = 'fixed inset-0 z-50 flex items-center justify-center bg-[rgba(9,20,34,.75)] p-4';
  overlay.innerHTML = `
    <div class="flex w-[480px] max-w-full flex-col gap-3 rounded-[20px] bg-white p-4" role="dialog" aria-label="${esc(title)}">
      <div class="flex items-center justify-between"><b>${esc(title)}</b>
        <button class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-field bg-white text-sm font-bold text-navy hover:bg-soft" data-close aria-label="Tutup">✕</button></div>
      <div class="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-black"><video class="size-full object-cover" playsinline muted></video>
        <div class="absolute inset-x-[12%] inset-y-[22%] rounded-xl border-[3px] border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,.25)]"></div></div>
      <div data-status class="min-h-[22px] text-center text-sm font-semibold text-muted">Menyalakan kamera…</div>
      <form class="flex gap-2"><input class="h-12 w-full rounded-xl border border-field bg-white px-3.5 text-base focus:outline-2 focus:outline-offset-1 focus:outline-navy" inputmode="numeric" placeholder="Atau ketik kode barcode lalu Enter">
        <button class="inline-flex h-12 items-center justify-center rounded-xl border border-field bg-white px-4 text-sm font-bold text-navy hover:bg-soft">OK</button></form>
    </div>`;
  document.body.appendChild(overlay);

  const video = overlay.querySelector('video');
  const status = overlay.querySelector('[data-status]');
  let stream = null, timer = null, zxingReader = null, closed = false;
  let last = { code: '', at: 0 };

  const setStatus = (text, ok = false) => {
    status.textContent = text;
    status.classList.toggle('text-ok', ok);
    status.classList.toggle('text-muted', !ok);
  };

  async function handle(raw) {
    const code = normalizeCode(raw);
    if (!code || closed) return;
    const now = Date.now();
    if (code === last.code && now - last.at < SAME_CODE_COOLDOWN) return;
    last = { code, at: now };
    beep();
    try {
      const msg = await onCode(code);
      setStatus(msg || `Terbaca: ${code}`, true);
    } catch (e) {
      setStatus(e.message || String(e));
    }
    if (!continuous) close();
  }

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    if (zxingReader) { try { zxingReader.reset(); } catch { /* sudah berhenti */ } }
    if (stream) stream.getTracks().forEach((t) => t.stop());
    overlay.remove();
    document.removeEventListener('keydown', onKey, true);
  }
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  overlay.querySelector('[data-close]').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    handle(input.value);
    input.value = '';
  });

  (async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('Kamera tidak tersedia di sini. Buka aplikasi lewat https di Chrome, atau ketik kodenya.');
      return;
    }
    try {
      const detector = await nativeDetector();
      if (detector) {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (closed) return close();
        video.srcObject = stream;
        await video.play();
        setStatus('Arahkan barcode ke dalam kotak');
        let busy = false;
        timer = setInterval(async () => {
          if (busy || video.readyState < 2) return;
          busy = true;
          try {
            const found = await detector.detect(video);
            if (found.length) await handle(found[0].rawValue);
          } catch { /* frame gagal dibaca, coba lagi */ }
          busy = false;
        }, 200);
      } else {
        setStatus('Memuat pembaca barcode…');
        const ZX = await import('@zxing/library');
        if (closed) return;
        zxingReader = new ZX.BrowserMultiFormatReader();
        await zxingReader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video, (result) => {
          if (result) handle(result.getText());
        });
        setStatus('Arahkan barcode ke dalam kotak');
      }
    } catch (e) {
      const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      setStatus(denied
        ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau ketik kodenya.'
        : 'Kamera gagal dibuka: ' + (e.message || e) + '. Kamu tetap bisa ketik kodenya.');
    }
  })();

  return close;
}

/**
 * Scanner fisik (USB/Bluetooth) mengetik sangat cepat lalu Enter.
 * Hanya aktif ketika fokus TIDAK di kolom input (kolom input ditangani sendiri).
 * @param {(code:string)=>void} onCode
 * @param {() => boolean} isEnabled
 */
export function listenKeyboardScanner(onCode, isEnabled) {
  let buffer = '';
  let lastAt = 0;
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (!isEnabled()) { buffer = ''; return; }
    const now = Date.now();
    if (now - lastAt > 60) buffer = '';
    lastAt = now;
    if (e.key === 'Enter') {
      if (buffer.length >= 6) {
        e.preventDefault();
        const code = buffer;
        buffer = '';
        onCode(normalizeCode(code));
      }
      buffer = '';
      return;
    }
    if (e.key.length === 1) buffer += e.key;
  });
}
