/**
 * Store state aplikasi yang sederhana.
 * - Satu objek state, dibagi per "slice" (cart, kasir, trx, lap, …).
 * - Setiap perubahan memicu render ulang (digabung dalam 1 microtask).
 */
let state = {};
const listeners = new Set();
let queued = false;

function notify() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    listeners.forEach((fn) => fn(state));
  });
}

export const getState = () => state;

export function initStore(initial) {
  state = initial;
  notify();
}

/** Ganti field level atas: setState({ screen: 'kasir' }) */
export function setState(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  notify();
}

/** Ubah sebagian slice: patch('kasir', { q: 'seblak' }) */
export function patch(slice, values) {
  const cur = state[slice];
  const next = typeof values === 'function' ? values(cur) : values;
  state = { ...state, [slice]: cur && typeof cur === 'object' && !Array.isArray(cur) ? { ...cur, ...next } : next };
  notify();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
