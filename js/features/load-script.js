/** Muat script eksternal (UMD) sekali saja, saat dibutuhkan. */
const cache = new Map();

export function loadScript(src, globalName) {
  if (globalName && window[globalName]) return Promise.resolve(window[globalName]);
  if (!cache.has(src)) {
    cache.set(src, new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve(globalName ? window[globalName] : true);
      s.onerror = () => { cache.delete(src); reject(new Error('Gagal memuat ' + src.split('/').slice(-1)[0] + '. Cek internet.')); };
      document.head.appendChild(s);
    }));
  }
  return cache.get(src);
}
