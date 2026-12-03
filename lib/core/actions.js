/**
 * Pembungkus aksi: error (sinkron maupun async) otomatis diteruskan ke
 * penangan error global (ditampilkan sebagai toast), menggantikan
 * event delegation `data-a` versi lama.
 */
let onError = (e) => console.error(e);

export function setErrorHandler(fn) {
  onError = fn;
}

export function defineActions(map) {
  const out = {};
  for (const [name, fn] of Object.entries(map)) {
    out[name] = (...args) => {
      try {
        const r = fn(...args);
        return r && typeof r.catch === 'function' ? r.catch((e) => onError(e)) : r;
      } catch (e) {
        onError(e);
        return undefined;
      }
    };
  }
  return out;
}
