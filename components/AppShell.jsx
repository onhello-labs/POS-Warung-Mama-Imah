'use client';
/*
 * PERUBAHAN:
 * - Mendaftarkan modal "dapur" (DapurModal) di daftar MODALS.
 * - Warna banner mode demo memakai token bg-warn-soft.
 */
/**
 * Kerangka aplikasi: navigasi (rail), banner status, layar aktif (route), modal,
 * toast/konfirmasi, dan area cetak.
 */
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import '@/lib/state';
import { boot } from '@/lib/boot';
import { useAppState, getState, setState, patch } from '@/lib/core/store';
import { DEFAULT_LOGO } from '@/lib/ui/logo';
import { SCREENS, screenFromPath, setRouter, goTo } from '@/lib/ui/nav';
import { confirmYes, confirmNo } from '@/lib/ui/feedback';
import { closeModal } from '@/lib/actions/ui';
import { icon } from './icons';
import { Btn, LinkBtn, Spinner, cn } from './ui';
import Feedback from './Feedback';
import PrintRoot from './PrintRoot';
import LoginScreen from './screens/Login';
import VariantModal from './screens/VariantModal';
import { PayModal, DoneModal, HeldModal } from './screens/PayModals';
import { StockMoveModal, IngFormModal } from './screens/Stok';
import DapurModal from './screens/DapurModal';

const MODALS = {
  variant: VariantModal, pay: PayModal, done: DoneModal, held: HeldModal,
  stockMove: StockMoveModal, ingForm: IngFormModal, dapur: DapurModal,
};

function Rail({ s }) {
  const biz = s.data.settings.biz;
  return (
    <nav aria-label="Menu utama" className="no-scrollbar flex w-[88px] shrink-0 flex-col items-center gap-1 overflow-y-auto bg-navy py-3.5 max-sm:h-[62px] max-sm:w-full max-sm:flex-row max-sm:justify-between max-sm:gap-0.5 max-sm:overflow-x-auto max-sm:overflow-y-hidden max-sm:px-1.5 max-sm:py-1">
      <div className="mb-3 flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-white max-sm:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={biz.logo || DEFAULT_LOGO} alt="Logo" className="size-full object-cover" />
      </div>
      {SCREENS.map((sc) => {
        const on = s.screen === sc.id;
        return (
          <Link
            key={sc.id}
            href={sc.path}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'flex h-[60px] w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-[14px] text-[11px] font-semibold text-[#F0CFCF] hover:bg-white/8 hover:text-white',
              'max-sm:h-[54px] max-sm:w-auto max-sm:flex-[1_0_52px] max-sm:rounded-[10px] max-sm:text-[10px]',
              on && 'bg-white text-navy hover:bg-white hover:text-navy',
            )}
          >
            {icon[sc.icon]()}<span>{sc.label}</span>
          </Link>
        );
      })}
      <div className="mt-auto pt-2 text-center text-[10px] leading-[1.4] text-[#DDA9A9] max-sm:hidden">Kasir<br />{biz.kasir || '-'}</div>
    </nav>
  );
}

function Banners({ s }) {
  const base = 'flex shrink-0 items-center justify-center gap-2 px-4 py-2 text-[13px] font-semibold';
  return (
    <>
      {s.mode === 'cloud' && !s.online && (
        <div className={cn(base, 'bg-danger text-white')}>{icon.wifiOff(16)} Tidak ada koneksi internet. Kasir berhenti sampai internet kembali.</div>
      )}
      {s.mode === 'demo' && (
        <div className={cn(base, 'bg-warn-soft text-warn')}>Mode demo — data hanya di browser ini. <LinkBtn onClick={() => goTo('setelan')}>Lihat pengaturan</LinkBtn></div>
      )}
    </>
  );
}

const BootBox = ({ children }) => (
  <div className="flex h-full flex-1 flex-col items-center justify-center gap-3 p-6 text-center">{children}</div>
);

export default function AppShell({ children }) {
  const s = useAppState();
  const router = useRouter();
  const pathname = usePathname();
  const screen = screenFromPath(pathname);

  useEffect(() => { setRouter(router); }, [router]);
  useEffect(() => { boot(); }, []);

  // Pindah layar → tutup modal & panel keranjang
  useEffect(() => {
    setState({ screen });
    patch('ui', { modal: null });
    patch('kasir', { cartOpen: false });
  }, [screen]);

  // Enter/Escape untuk dialog konfirmasi & modal
  useEffect(() => {
    const onKey = (e) => {
      const st = getState();
      if (e.key === 'Enter' && st.ui.confirm && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); confirmYes(); return; }
      if (e.key !== 'Escape') return;
      if (st.ui.confirm) { e.preventDefault(); confirmNo(); return; }
      if (st.ui.modal) { e.preventDefault(); closeModal(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  let content;
  if (s.boot === 'loading') {
    content = <BootBox><Spinner /><div className="text-muted">Memuat data…</div></BootBox>;
  } else if (s.boot === 'error') {
    content = (
      <BootBox>
        <div className="font-bold">Gagal memuat aplikasi</div>
        <div className="text-[13px] text-muted">{s.bootError}</div>
        <Btn onClick={() => location.reload()}>Coba lagi</Btn>
      </BootBox>
    );
  } else if (s.boot === 'login') {
    content = <LoginScreen s={s} />;
  } else {
    const ModalView = s.ui.modal && MODALS[s.ui.modal];
    content = (
      <>
        <Rail s={s} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Banners s={s} />
          <main className="relative flex min-h-0 flex-1">{children}</main>
        </div>
        {ModalView && <ModalView s={s} />}
      </>
    );
  }

  return (
    <>
      <div id="app" className="relative flex h-dvh overflow-hidden max-sm:flex-col-reverse print:hidden">
        {content}
        <Feedback ui={s.ui} />
      </div>
      <PrintRoot job={s.print} />
    </>
  );
}
