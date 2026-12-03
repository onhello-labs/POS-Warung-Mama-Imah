/** Ikon SVG inline (stroke mengikuti warna teks). */
const svg = (body, size = 20, extra = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const icon = {
  kasir: (s = 24) => svg('<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>', s),
  trx: (s = 24) => svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>', s),
  lap: (s = 24) => svg('<path d="M3 21h18"/><path d="M6 17v-6M11 17V5M16 17v-9M20 17v-4"/>', s),
  menu: (s = 24) => svg('<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/>', s),
  stok: (s = 24) => svg('<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>', s),
  biaya: (s = 24) => svg('<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 15h2"/><path d="M6 6V5a2 2 0 0 1 2-2h8"/>', s),
  setelan: (s = 24) => svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', s),
  search: (s = 18) => svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', s, 'stroke-width="2"'),
  trash: (s = 20) => svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', s),
  close: (s = 20) => svg('<path d="M6 6l12 12M18 6L6 18"/>', s, 'stroke-width="2"'),
  print: (s = 18) => svg('<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>', s),
  check: (s = 20) => svg('<path d="M5 12l5 5 9-10"/>', s, 'stroke-width="2.4"'),
  pause: (s = 18) => svg('<path d="M9 5v14M15 5v14"/>', s, 'stroke-width="2"'),
  plus: (s = 18) => svg('<path d="M12 5v14M5 12h14"/>', s, 'stroke-width="2"'),
  minus: (s = 18) => svg('<path d="M5 12h14"/>', s, 'stroke-width="2"'),
  edit: (s = 18) => svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', s),
  dl: (s = 18) => svg('<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>', s, 'stroke-width="2"'),
  scan: (s = 20) => svg('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M7 9v6M10 9v6M13 9v6M17 9v6"/>', s),
  wa: (s = 18) => svg('<path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.3a8.5 8.5 0 1 1 15.4-4.6z"/><path d="M9 8.5c.3 2.6 2.4 5 5.5 5.9l1-1.4-2-1-.8.8c-1-.4-2-1.4-2.4-2.4l.8-.8-1-2z"/>', s),
  left: (s = 18) => svg('<path d="M15 5l-7 7 7 7"/>', s, 'stroke-width="2"'),
  right: (s = 18) => svg('<path d="M9 5l7 7-7 7"/>', s, 'stroke-width="2"'),
  logout: (s = 18) => svg('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>', s),
  wifiOff: (s = 18) => svg('<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5"/><circle cx="12" cy="20" r="1"/>', s),
  alert: (s = 18) => svg('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>', s),
  chili: () => '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 15.5c3.2 4.6 10.6 5.8 15.5 1.4-4.6-.2-7.6-3.7-8.3-8.2-1.5 3.2-4.9 4.6-7.2 6.8z"/><path d="M12.2 8.7c-.2-2.3 1-3.9 3.3-4.9" fill="none" stroke="#15803D" stroke-width="2" stroke-linecap="round"/></svg>',
  emptyReceipt: () => svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', 48, 'stroke="#B9C3CF" stroke-width="1.4"'),
};
