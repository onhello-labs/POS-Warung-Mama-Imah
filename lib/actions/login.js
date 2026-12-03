/** Aksi layar LOGIN (hanya mode online/Supabase). */
import { getState, patch } from '../core/store';
import { defineActions } from '../core/actions';
import { errMsg } from '../core/format';
import { api } from '../data/repo';

export const login = defineActions({
  field: (f, v) => patch('login', { [f]: v, error: '' }),
  submit: async () => {
    const { email, password } = getState().login;
    if (!email.trim() || !password) return patch('login', { error: 'Isi email dan password' });
    patch('login', { busy: true, error: '' });
    try {
      await api().signIn(email.trim(), password);
      patch('login', { busy: false, password: '' });
      // onAuthChange di lib/boot.js yang melanjutkan ke aplikasi
    } catch (e) {
      patch('login', { busy: false, error: errMsg(e) });
    }
  },
});
