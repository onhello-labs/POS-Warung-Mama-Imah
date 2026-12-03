/**
 * Toast & dialog konfirmasi (pengganti alert/confirm bawaan browser).
 */
import { patch, getState } from '../core/store.js';
import { register } from '../core/events.js';
import { esc } from '../core/format.js';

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
export function confirmDialog({ title, text = '', ok = 'Ya', danger = false, input = null }) {
  if (resolver) resolver({ ok: false, text: '' });
  return new Promise((resolve) => {
    resolver = resolve;
    patch('ui', { confirm: { title, text, ok, danger, input, value: (input && input.value) || '' } });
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

register({
  'confirm.yes': () => close(true),
  'confirm.no': () => close(false),
  'confirm.input': (v) => patch('ui', (ui) => ({ confirm: { ...ui.confirm, value: v } })),
});

export function viewFeedback(ui) {
  let html = '';
  if (ui.confirm) {
    const c = ui.confirm;
    html += `<div class="backdrop top" data-backdrop="confirm.no">
<div class="dialog dialog-sm" role="alertdialog" aria-label="${esc(c.title)}">
  <div class="dialog-title">${esc(c.title)}</div>
  ${c.text ? `<div class="muted dialog-text">${esc(c.text)}</div>` : ''}
  ${c.input ? `<input class="field" data-k="confirm-input" data-in="confirm.input" value="${esc(c.value)}" placeholder="${esc(c.input.placeholder || '')}" data-autofocus>` : ''}
  <div class="row-end">
    <button class="btn" data-a="confirm.no">Batal</button>
    <button class="btn ${c.danger ? 'btn-danger-solid' : 'btn-primary'}" data-a="confirm.yes">${esc(c.ok)}</button>
  </div>
</div></div>`;
  }
  if (ui.toast) html += `<div class="toast" role="status">${esc(ui.toast)}</div>`;
  return html;
}
