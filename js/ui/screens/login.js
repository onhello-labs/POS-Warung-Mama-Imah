/** Layar LOGIN (hanya mode online/Supabase). */
import { getState, patch } from '../../core/store.js';
import { register } from '../../core/events.js';
import { esc, errMsg } from '../../core/format.js';
import { api } from '../../data/repo.js';

register({
  'login.field': (v, el) => patch('login', { [el.dataset.f]: v, error: '' }),
  'login.submit': async () => {
    const { email, password } = getState().login;
    if (!email.trim() || !password) return patch('login', { error: 'Isi email dan password' });
    patch('login', { busy: true, error: '' });
    try {
      await api().signIn(email.trim(), password);
      patch('login', { busy: false, password: '' });
      // onAuthChange di main.js yang melanjutkan ke aplikasi
    } catch (e) {
      patch('login', { busy: false, error: errMsg(e) });
    }
  },
});

export function viewLogin(s) {
  const l = s.login;
  return `<div class="login-wrap"><form class="card login-card" data-submit="login.submit">
    <div class="login-logo">POS</div>
    <h1>Masuk Kasir</h1>
    <div class="muted small">Pakai akun yang dibuat di Supabase. Tablet kasir dan HP owner boleh memakai akun yang sama.</div>
    <label class="fblock"><span class="lbl">Email</span><input class="field" type="email" autocomplete="username" data-k="login-email" data-in="login.field" data-f="email" value="${esc(l.email)}" data-autofocus></label>
    <label class="fblock"><span class="lbl">Password</span><input class="field" type="password" autocomplete="current-password" data-k="login-pw" data-in="login.field" data-f="password" value="${esc(l.password)}"></label>
    ${l.error ? `<div class="text-danger small b">${esc(l.error)}</div>` : ''}
    <button class="btn btn-primary btn-lg" type="submit" ${l.busy ? 'disabled' : ''}>${l.busy ? 'Masuk…' : 'Masuk'}</button>
    ${s.online ? '' : '<div class="warn small">Tidak ada koneksi internet.</div>'}
  </form></div>`;
}
