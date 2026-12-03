/**
 * Render ulang root dari string HTML, sambil menjaga:
 *  - fokus & posisi kursor input (pakai atribut data-k unik)
 *  - posisi scroll area (pakai atribut data-sk unik)
 */
export function createRenderer(root, view) {
  return function render(state) {
    const active = document.activeElement;
    const focusKey = active && root.contains(active) && active.dataset ? active.dataset.k : null;
    let selection = null;
    if (focusKey) {
      try { selection = [active.selectionStart, active.selectionEnd]; } catch { /* input tanpa selection */ }
    }
    const scrolls = {};
    root.querySelectorAll('[data-sk]').forEach((el) => { scrolls[el.dataset.sk] = el.scrollTop; });

    root.innerHTML = view(state);

    root.querySelectorAll('[data-sk]').forEach((el) => {
      if (scrolls[el.dataset.sk] != null) el.scrollTop = scrolls[el.dataset.sk];
    });
    const autofocus = root.querySelector('[data-autofocus]');
    const target = focusKey ? root.querySelector(`[data-k="${CSS.escape(focusKey)}"]`) : null;
    if (target) {
      target.focus({ preventScroll: true });
      if (selection && selection[0] != null) {
        try { target.setSelectionRange(selection[0], selection[1]); } catch { /* type=number dll */ }
      }
    } else if (autofocus && !root.contains(document.activeElement)) {
      autofocus.focus({ preventScroll: true });
    }
  };
}
