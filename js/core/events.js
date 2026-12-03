/**
 * Event delegation terpusat.
 *
 * Di HTML:
 *   <button data-a="kasir.tapProduct" data-id="…">   → klik
 *   <input  data-in="kasir.search">                   → setiap ketikan
 *   <input  data-ch="menu.toggleStock" type=checkbox> → change
 *   <div    data-backdrop="ui.closeModal">            → klik area gelap modal
 *
 * Tiap modul mendaftarkan handler-nya lewat register({ 'nama.aksi': fn }).
 * Handler async yang gagal otomatis ditampilkan sebagai toast.
 */
const handlers = Object.create(null);
let onError = (e) => console.error(e);

export function register(map) {
  for (const [name, fn] of Object.entries(map)) {
    if (handlers[name]) console.warn('Handler ditimpa:', name);
    handlers[name] = fn;
  }
}

export function setErrorHandler(fn) {
  onError = fn;
}

export function dispatch(name, ...args) {
  const fn = handlers[name];
  if (!fn) {
    console.warn('Handler tidak ditemukan:', name);
    return;
  }
  try {
    const r = fn(...args);
    if (r && typeof r.catch === 'function') r.catch(onError);
  } catch (e) {
    onError(e);
  }
}

export function bindEvents(root) {
  root.addEventListener('click', (e) => {
    const backdrop = e.target.closest('[data-backdrop]');
    if (backdrop && backdrop === e.target) {
      dispatch(backdrop.dataset.backdrop);
      return;
    }
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled || !root.contains(el)) return;
    e.preventDefault();
    dispatch(el.dataset.a, el.dataset, el, e);
  });
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.in) dispatch(el.dataset.in, el.value, el, e);
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.ch) dispatch(el.dataset.ch, el, e);
  });
  root.addEventListener('submit', (e) => {
    const form = e.target;
    e.preventDefault();
    if (form.dataset && form.dataset.submit) dispatch(form.dataset.submit, form, e);
  });
}
