/**
 * Toast & dialog konfirmasi (pengganti alert/confirm bawaan browser).
 * Tampilannya ada di components/Feedback.jsx.
 */
import { patch, getState } from '../core/store';

let toastTimer = null;
export function toast(message, ms = 2800) {
  patch('ui', { toast: message });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => patch('ui', { toast: '' }), ms);
}

let resolver = null;
/**
 * Tampilkan dialog konfirmasi.
 * @returns Promise<{ ok: boolean, text: string }>
 */
export function confirmDialog({ title, text = '', ok = 'Ya', danger = false, input = null, cancel = 'Batal', focusCancel = false }) {
  if (resolver) resolver({ ok: false, text: '' });
  return new Promise((resolve) => {
    resolver = resolve;
    patch('ui', { confirm: { title, text, ok, danger, input, cancel, focusCancel, value: (input && input.value) || '' } });
  });
}

function close(ok) {
  const c = getState().ui.confirm;
  patch('ui', { confirm: null });
  const r = resolver;
  resolver = null;
  if (r) r({ ok, text: c ? c.value : '' });
}

export const isConfirmOpen = () => !!getState().ui.confirm;
export const confirmYes = () => close(true);
export const confirmNo = () => close(false);
export const confirmInput = (v) => patch('ui', (ui) => ({ confirm: { ...ui.confirm, value: v } }));
