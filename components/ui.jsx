/*
 * PERUBAHAN:
 * - Badge punya tone tambahan: warn, info, muted (daftarnya di BADGE_TONE) dan menerima className.
 * - CloseBtn menerima className supaya posisinya bisa diatur.
 * - Warn memakai token warna tema.
 */
/** Komponen UI dasar (tombol, chip, field, kartu, modal, …) dalam Tailwind. */
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { icon } from './icons';
import { closeModal } from '@/lib/actions/ui';

export const cn = (...args) => twMerge(clsx(args));

/* ---------- tombol ---------- */
const BTN_BASE = 'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-field bg-white px-4 text-sm font-bold text-navy hover:bg-soft disabled:bg-white disabled:text-[#A0AAB8]';
const BTN_VARIANT = {
  default: '',
  primary: 'border-navy bg-navy text-white hover:bg-navy-2 disabled:border-[#C5CDD8] disabled:bg-[#C5CDD8] disabled:text-white',
  soft: 'border-0 bg-soft text-ink',
  danger: 'border-[#F3C4C4] text-danger',
  dangerSolid: 'border-danger bg-danger text-white hover:bg-[#991B1B]',
  wa: 'border-[#A7DCD3] text-wa',
};
const BTN_SIZE = {
  md: '',
  sm: 'h-9 rounded-[10px] px-3 text-[13px]',
  lg: 'h-14 rounded-[14px] px-5 text-base',
};

export function Btn({ variant = 'default', size = 'md', square = false, className, type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={cn(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], square && (size === 'sm' ? 'w-9 shrink-0 px-0' : 'w-11 shrink-0 px-0'), className)}
      {...props}
    />
  );
}

export const LinkBtn = ({ className, ...props }) => (
  <button type="button" className={cn('bg-transparent py-1 font-bold underline', className)} {...props} />
);

/** Tombol pilih file yang tampil seperti Btn kecil */
export const FileBtn = ({ children, onFile, accept = 'image/*' }) => (
  <label className={cn(BTN_BASE, BTN_SIZE.sm, 'relative cursor-pointer')}>
    {children}
    <input type="file" accept={accept} className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => onFile(e.currentTarget)} />
  </label>
);

/* ---------- chip, segmented, pill ---------- */
export const Chips = ({ wrap = false, className, ...props }) => (
  <div className={cn('no-scrollbar flex gap-2 overflow-x-auto pb-0.5', wrap && 'flex-wrap overflow-visible', className)} {...props} />
);

export const chipClass = (on, small = false) => cn(
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-chip bg-white px-4 text-sm font-semibold text-slate-700',
  small && 'h-[34px] px-3 text-[13px]',
  on && 'border-navy bg-navy text-white',
);

export const Chip = ({ on = false, small = false, className, ...props }) => (
  <button type="button" className={cn(chipClass(on, small), className)} {...props} />
);

export const Pill = ({ children }) => <span className="rounded-full bg-sel px-2 py-0.5 text-xs text-navy">{children}</span>;

export function Segmented({ items, value, onChange, small = false, className }) {
  return (
    <div className={cn('flex gap-1 rounded-xl bg-soft p-1', className)}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onChange(it.id)}
          className={cn(
            'h-10 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-[10px] px-2.5 text-[13px] font-semibold text-slate-600',
            small && 'h-[34px] px-1.5 text-xs',
            it.id === value && 'bg-white text-navy shadow-[0_1px_2px_rgba(15,23,42,.12)]',
          )}
        >{it.label}</button>
      ))}
    </div>
  );
}

/* ---------- stepper ---------- */
export function Stepper({ value, onDec, onInc, decDisabled = false, incDisabled = false, label = '', className }) {
  const btn = 'h-10 w-10 bg-white text-xl font-semibold text-navy hover:bg-soft disabled:bg-white disabled:text-[#C5CDD8]';
  return (
    <div className={cn('inline-flex shrink-0 items-center overflow-hidden rounded-[10px] border border-chip bg-white', className)}>
      <button type="button" aria-label={`Kurangi ${label}`} className={btn} onClick={onDec} disabled={decDisabled}>−</button>
      <span className="min-w-[30px] text-center font-bold">{value}</span>
      <button type="button" aria-label={`Tambah ${label}`} className={btn} onClick={onInc} disabled={incDisabled}>+</button>
    </div>
  );
}

/* ---------- field ---------- */
export const fieldClass = (small = false) => cn(
  'h-12 w-full rounded-xl border border-field bg-white px-3.5 text-base focus:outline-2 focus:outline-offset-1 focus:outline-navy',
  small && 'h-10 rounded-[10px] px-2.5 text-sm',
);

export const Field = ({ small = false, className, ...props }) => <input className={cn(fieldClass(small), className)} {...props} />;

export const Select = ({ small = false, className, ...props }) => <select className={cn(fieldClass(small), 'pr-2', className)} {...props} />;

export const Area = ({ className, ...props }) => (
  <textarea className={cn('w-full resize-y rounded-xl border border-field bg-white px-3.5 py-3 text-[15px] focus:outline-2 focus:outline-offset-1 focus:outline-navy', className)} {...props} />
);

export const Lbl = ({ className, children }) => (
  <span className={cn('mb-1.5 block text-xs font-bold uppercase tracking-[.5px] text-muted', className)}>{children}</span>
);

export const FieldBlock = ({ label, children, className }) => (
  <label className={cn('flex flex-col', className)}><Lbl>{label}</Lbl>{children}</label>
);

export const Check = ({ checked, onChange, disabled, className, children }) => (
  <label className={cn('flex min-h-8 cursor-pointer items-center gap-2.5 text-sm font-semibold', className)}>
    <input type="checkbox" className="size-5 shrink-0 accent-navy" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    {children}
  </label>
);

export const SearchBox = ({ className, label, ...props }) => (
  <label className={cn('flex h-11 w-[280px] max-w-full items-center gap-2 rounded-xl border border-chip bg-white px-3 text-muted max-sm:w-full', className)}>
    {label && <span className="sr-only">{label}</span>}
    {icon.search()}
    <input className="flex-1 border-0 bg-transparent text-[15px] text-ink outline-none" {...props} />
  </label>
);

export const Form = ({ className, ...props }) => <div className={cn('flex flex-col gap-3.5', className)} {...props} />;
export const Grid2 = ({ className, ...props }) => <div className={cn('grid grid-cols-2 gap-3 max-sm:grid-cols-1', className)} {...props} />;

/* ---------- kartu, badge, daftar ---------- */
export const Card = ({ pad = false, className, as: Tag = 'div', ...props }) => (
  <Tag className={cn('rounded-2xl border border-line bg-white', pad && 'px-5 py-[18px]', className)} {...props} />
);

export const CardHead = ({ className, ...props }) => <div className={cn('mb-3 flex items-baseline justify-between gap-2', className)} {...props} />;

const BADGE_TONE = {
  ok: 'bg-ok-bg text-ok-ink',
  bad: 'bg-danger-bg text-danger',
  warn: 'bg-warn-bg text-warn',
  info: 'bg-sel text-navy',
  muted: 'bg-soft text-muted',
};
export const Badge = ({ tone = 'ok', className, children }) => (
  <span className={cn('whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-bold', BADGE_TONE[tone] || BADGE_TONE.ok, className)}>{children}</span>
);

export const Warn = ({ className, children }) => (
  <div className={cn('flex items-start gap-2 rounded-[10px] bg-warn-soft px-3 py-2.5 font-semibold text-warn', className)}>{children}</div>
);

export const ListHead = ({ className, ...props }) => (
  <div className={cn('sticky top-0 z-[1] flex items-center justify-between gap-2 border-b border-line-2 bg-white px-4 py-3', className)} {...props} />
);
export const ListRow = ({ tight = false, className, ...props }) => (
  <div className={cn('flex items-center gap-3 border-b border-line-2 px-4 py-3', tight && 'px-0 py-1.5', className)} {...props} />
);
export const GroupHead = ({ className, ...props }) => (
  <div className={cn('flex justify-between border-b border-line-2 bg-head px-4 pb-2 pt-2.5 text-[13px] font-bold', className)} {...props} />
);
export const TRow = ({ on = false, className, ...props }) => (
  <button type="button" className={cn('flex w-full items-center gap-3 border-b border-line-2 bg-white px-4 py-3 text-left hover:bg-head', on && 'bg-sel hover:bg-sel', className)} {...props} />
);

export const Empty = ({ title, text }) => (
  <div className="flex flex-col items-center gap-1.5 px-6 py-14 text-center">
    <div>{icon.emptyReceipt()}</div>
    <div className="font-bold">{title}</div>
    {text && <div className="text-[13px] text-muted">{text}</div>}
  </div>
);
export const EmptyText = ({ children }) => <div className="px-5 py-12 text-center text-sm text-muted">{children}</div>;
export const CenterBox = ({ className, ...props }) => (
  <div className={cn('flex min-h-[200px] items-center justify-center text-center', className)} {...props} />
);

export const PageHead = ({ title, sub, children }) => (
  <div className="flex flex-wrap items-center gap-3">
    <div className="min-w-[200px] flex-1"><h1>{title}</h1>{sub && <div className="text-[13px] text-muted">{sub}</div>}</div>
    {children}
  </div>
);
/** Segmented di kanan judul halaman */
export const headSegClass = 'min-w-[min(380px,100%)] max-sm:flex-[1_1_100%]';

/* ---------- tabel (bertumpuk di HP) ---------- */
export const Table = ({ children }) => <table className="w-full border-collapse">{children}</table>;
export const THead = ({ children }) => <thead className="max-sm:hidden"><tr>{children}</tr></thead>;
export const Th = ({ right = false, children }) => (
  <th className={cn('border-b border-line-2 bg-head px-4 py-2.5 text-left align-middle text-xs uppercase tracking-[.5px] text-muted', right && 'text-right')}>{children}</th>
);
export const Tr = ({ children }) => (
  <tr className="max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:border-b max-sm:border-line-2 max-sm:px-3 max-sm:py-2">{children}</tr>
);
export const Td = ({ right = false, className, children }) => (
  <td className={cn('border-b border-line-2 px-4 py-2.5 text-left align-middle text-sm max-sm:border-0 max-sm:px-1 max-sm:py-[3px]', right && 'text-right max-sm:text-left', className)}>{children}</td>
);

/* ---------- produk tile ---------- */
export const PTile = ({ variant, size = 'md', src, className, children }) => (
  <div className={cn(
    'relative flex shrink-0 items-center justify-center rounded-xl font-extrabold tracking-[.5px]',
    variant ? 'bg-orange-bg text-orange' : 'bg-blue-bg text-blue',
    size === 'md' && 'h-[88px] text-[26px] max-sm:h-[72px] max-sm:text-[22px]',
    size === 'sm' && 'size-14 rounded-[14px] text-lg',
    size === 'xs' && 'size-10 rounded-[10px] text-[13px]',
    className,
  )}>
    {src && <img src={src} alt="" className="absolute inset-0 size-full rounded-[inherit] object-cover" />}
    {children}
  </div>
);

/* ---------- modal ---------- */
export function Backdrop({ onClose, top = false, children }) {
  return (
    <div
      className={cn('fixed inset-0 z-20 flex items-center justify-center bg-[rgba(9,20,34,.55)] p-4 max-sm:p-0', top && 'z-40')}
      onClick={onClose ? (e) => { if (e.target === e.currentTarget) onClose(); } : undefined}
    >{children}</div>
  );
}

export const dialogClass = 'flex max-h-full w-[560px] max-w-full flex-col overflow-hidden rounded-[22px] bg-white max-sm:h-full max-sm:w-full max-sm:rounded-none';
const DIALOG_SIZE = {
  sm: 'w-[460px]',
  md: 'w-[600px]',
  lg: 'h-[min(760px,100%)] w-[780px]',
};

export const CloseBtn = ({ onClick, className }) => (
  <Btn variant="soft" square aria-label="Tutup" className={className} onClick={onClick}>{icon.close()}</Btn>
);

export function Modal({ title, sub, lead, foot, size, onClose = closeModal, children }) {
  return (
    <Backdrop onClose={onClose}>
      <div className={cn(dialogClass, DIALOG_SIZE[size])} role="dialog" aria-label={title}>
        <div className="flex items-center gap-3.5 border-b border-line-2 px-[22px] py-[18px]">
          {lead}
          <div className="flex-1">
            <div className="text-xl font-extrabold">{title}</div>
            {sub && <div className="text-[13px] text-muted">{sub}</div>}
          </div>
          <CloseBtn onClick={onClose} />
        </div>
        <div className="scroll-area min-h-0 flex-1 px-[22px] py-[18px]">{children}</div>
        {foot && <div className="flex flex-wrap items-center gap-3.5 border-t border-line-2 px-[22px] py-3.5">{foot}</div>}
      </div>
    </Backdrop>
  );
}

export const Spinner = () => <div className="size-9 animate-spin rounded-full border-4 border-line border-t-navy" />;
