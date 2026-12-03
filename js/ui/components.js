/** Potongan markup yang dipakai berulang. Semua teks dinamis wajib lewat esc(). */
import { esc } from '../core/format.js';
import { icon } from './icons.js';

/** Tombol +/- jumlah */
export const stepper = ({ value, dec, inc, data = '', decDisabled = false, incDisabled = false, label = '' }) =>
  `<div class="step">
    <button aria-label="Kurangi ${esc(label)}" data-a="${dec}" ${data} ${decDisabled ? 'disabled' : ''}>−</button>
    <span>${esc(value)}</span>
    <button aria-label="Tambah ${esc(label)}" data-a="${inc}" ${data} ${incDisabled ? 'disabled' : ''}>+</button>
  </div>`;

/** Kerangka modal standar. */
export const modal = ({ title, sub = '', body, foot = '', close = 'ui.closeModal', cls = '', lead = '' }) =>
  `<div class="backdrop" data-backdrop="${close}">
  <div class="dialog ${cls}" role="dialog" aria-label="${esc(title)}">
    <div class="dialog-head">${lead}
      <div class="grow"><div class="dialog-title">${esc(title)}</div>${sub ? `<div class="muted small">${sub}</div>` : ''}</div>
      <button class="btn btn-icon btn-soft" aria-label="Tutup" data-a="${close}">${icon.close()}</button>
    </div>
    <div class="dialog-body scroll" data-sk="modal-body">${body}</div>
    ${foot ? `<div class="dialog-foot">${foot}</div>` : ''}
  </div></div>`;

/** Segmented control */
export const segmented = (items, current, action, extra = '') =>
  `<div class="seg-wrap" ${extra}>${items.map((it) =>
    `<button class="seg ${it.id === current ? 'on' : ''}" data-a="${action}" data-v="${esc(it.id)}">${esc(it.label)}</button>`).join('')}</div>`;

/** Chip filter */
export const chips = (items, current, action) =>
  `<div class="chips">${items.map((it) =>
    `<button class="chip ${it.id === current ? 'on' : ''}" data-a="${action}" data-v="${esc(it.id)}">${esc(it.label)}${it.count != null ? ` <span class="cnt">${it.count}</span>` : ''}</button>`).join('')}</div>`;

export const empty = (title, text = '') =>
  `<div class="empty"><div class="empty-ico">${icon.emptyReceipt()}</div><div class="b">${esc(title)}</div>${text ? `<div class="muted small">${esc(text)}</div>` : ''}</div>`;

/** Label + input dalam satu blok */
export const fieldBlock = (label, control, cls = '') =>
  `<label class="fblock ${cls}"><span class="lbl">${label}</span>${control}</label>`;

export const pageHead = (title, sub = '', right = '') =>
  `<div class="page-head"><div class="grow"><h1>${esc(title)}</h1>${sub ? `<div class="muted small">${sub}</div>` : ''}</div>${right}</div>`;
