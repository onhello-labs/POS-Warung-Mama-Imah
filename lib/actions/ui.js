/** Aksi umum kerangka aplikasi. */
import { getState, setState, patch } from '../core/store';

export function closeModal() {
  const m = getState().ui.modal;
  if (m === 'done') setState({ done: null });
  patch('ui', { modal: null });
}
