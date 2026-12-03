/**
 * Store state aplikasi yang sederhana.
 * - Satu objek state, dibagi per "slice" (cart, kasir, trx, lap, …).
 * - Komponen React membaca state lewat useAppState() (useSyncExternalStore).
 * - Aksi di lib/actions/* mengubah state lewat setState()/patch().
 */
import { useSyncExternalStore } from 'react';

let state = {};
let initial = {};
const listeners = new Set();

/* Sinkron (bukan microtask) supaya input terkontrol React tidak lompat kursornya;
   React sudah menggabungkan render dalam satu event. */
function notify() {
  listeners.forEach((fn) => fn());
}

export const getState = () => state;

export function initStore(init) {
  state = init;
  initial = init;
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

/** Hook React: seluruh state; komponen render ulang setiap state berubah. */
export const useAppState = () => useSyncExternalStore(subscribe, getState, () => initial);
