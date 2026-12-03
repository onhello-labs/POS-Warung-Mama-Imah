/** Template struk thermal (58/80 mm). */
import { esc, num, dateLabel, timeLabel, bizInitials, pad } from '../core/format.js';
import { itemUnit, itemDetails } from '../domain/cart.js';
import { orderTypeLabel, payLabel } from '../domain/defaults.js';

export const invoiceNo = (sale) => 'INV-' + pad(sale.no, 4);

export const channelLabel = (channels, id) => ((channels || []).find((c) => c.id === id) || { label: id }).label;

/**
 * @param biz      profil bisnis
 * @param sale     transaksi (snapshot)
 * @param opts     { channels, print: bool }
 */
export function receiptHTML(biz, sale, { channels = [], print = false } = {}) {
  const width = print ? (biz.paper === '80' ? '76mm' : '54mm') : (biz.paper === '80' ? '300px' : '232px');
  const font = biz.paper === '80' ? 12 : 11;
  const count = (sale.items || []).reduce((a, i) => a + Number(i.qty), 0);
  const logo = biz.showLogo
    ? (biz.logo ? `<img class="struk-logo" src="${esc(biz.logo)}" alt="Logo">` : `<div class="struk-ini">${esc(bizInitials(biz.name))}</div>`)
    : '';
  const isOjol = sale.channel && sale.channel !== 'warung';
  const row = (l, r, cls = '') => `<div class="struk-row ${cls}"><span>${l}</span><span>${r}</span></div>`;

  return `<div class="struk ${print ? 'struk-print' : ''}" style="width:${width};font-size:${font}px">
${sale.status === 'refund' ? '<div class="struk-stamp">REFUND</div>' : ''}
<div class="struk-head">${logo}
  <div class="struk-name">${esc(biz.name || 'Nama Bisnis')}</div>
  ${biz.address ? `<div class="pre">${esc(biz.address)}</div>` : ''}
  ${biz.phone ? `<div>Telp ${esc(biz.phone)}</div>` : ''}
</div>
<div class="struk-hr"></div>
${row(esc(invoiceNo(sale)), 'Antrian ' + esc(sale.queue))}
<div>${esc(dateLabel(sale.ts))} ${esc(timeLabel(sale.ts))}</div>
${row(esc(isOjol ? channelLabel(channels, sale.channel) : orderTypeLabel(sale.order_type)), esc(sale.customer || ''))}
${sale.kasir ? `<div>Kasir: ${esc(sale.kasir)}</div>` : ''}
<div class="struk-hr"></div>
${(sale.items || []).map((i) => `<div class="struk-item">
  <div class="b">${esc(i.name)}</div>
  ${itemDetails(i).map((d) => `<div class="struk-sub">${esc(d)}</div>`).join('')}
  ${row(`${i.qty} x ${num(itemUnit(i))}`, num(itemUnit(i) * i.qty))}
</div>`).join('')}
<div class="struk-hr"></div>
${row('Total item', count)}
${sale.discount || sale.ongkir ? row('Subtotal', num(sale.subtotal)) : ''}
${sale.discount ? row('Diskon' + (sale.disc_label ? ' ' + esc(sale.disc_label) : ''), '-' + num(sale.discount)) : ''}
${sale.ongkir ? row('Ongkir', num(sale.ongkir)) : ''}
${row('TOTAL', num(sale.total), 'struk-total')}
${row(esc(payLabel(sale.method)), num(sale.paid))}
${sale.method === 'cash' ? row('Kembali', num(sale.change)) : ''}
<div class="struk-hr"></div>
<div class="struk-foot pre">${esc(biz.footer || '')}</div>
</div>`;
}
