'use client';
/** Dialog konfirmasi & toast. */
import { confirmYes, confirmNo, confirmInput } from '@/lib/ui/feedback';
import { Backdrop, Btn, Field, cn, dialogClass } from './ui';

export default function Feedback({ ui }) {
  const c = ui.confirm;
  return (
    <>
      {c && (
        <Backdrop top onClose={confirmNo}>
          <div
            role="alertdialog"
            aria-label={c.title}
            className={cn(dialogClass, 'w-[460px] gap-3.5 p-6 max-sm:h-auto max-sm:w-[calc(100%-24px)] max-sm:rounded-[18px]')}
          >
            <div className="text-xl font-extrabold">{c.title}</div>
            {c.text && <div className="whitespace-pre-line text-sm leading-normal text-muted">{c.text}</div>}
            {c.input && (
              <Field autoFocus value={c.value} placeholder={c.input.placeholder || ''} onChange={(e) => confirmInput(e.target.value)} />
            )}
            <div className="flex justify-end gap-2.5">
              <Btn onClick={confirmNo} autoFocus={c.focusCancel}>{c.cancel}</Btn>
              <Btn variant={c.danger ? 'dangerSolid' : 'primary'} onClick={confirmYes} autoFocus={!c.input && !c.focusCancel}>{c.ok}</Btn>
            </div>
          </div>
        </Backdrop>
      )}
      {ui.toast && (
        <div role="status" className="fixed bottom-7 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-xl bg-ink px-5 py-3.5 text-center text-sm font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,.2)]">
          {ui.toast}
        </div>
      )}
    </>
  );
}
