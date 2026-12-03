'use client';
/** Layar LOGIN (hanya mode online/Supabase). */
import { login } from '@/lib/actions/login';
import { Btn, Card, Field, FieldBlock, Warn } from '../ui';

export default function LoginScreen({ s }) {
  const l = s.login;
  return (
    <div className="flex flex-1 items-center justify-center bg-navy p-4">
      <Card
        as="form"
        className="flex w-[400px] max-w-full flex-col gap-3.5 p-7"
        onSubmit={(e) => { e.preventDefault(); login.submit(); }}
      >
        <div className="flex size-14 items-center justify-center rounded-2xl bg-orange-bg font-extrabold text-orange">POS</div>
        <h1>Masuk Kasir</h1>
        <div className="text-[13px] text-muted">Pakai akun yang dibuat di Supabase. Tablet kasir dan HP owner boleh memakai akun yang sama.</div>
        <FieldBlock label="Email">
          <Field type="email" autoComplete="username" autoFocus value={l.email} onChange={(e) => login.field('email', e.target.value)} />
        </FieldBlock>
        <FieldBlock label="Password">
          <Field type="password" autoComplete="current-password" value={l.password} onChange={(e) => login.field('password', e.target.value)} />
        </FieldBlock>
        {l.error && <div className="text-[13px] font-bold text-danger">{l.error}</div>}
        <Btn type="submit" size="lg" variant="primary" disabled={l.busy}>{l.busy ? 'Masuk…' : 'Masuk'}</Btn>
        {!s.online && <Warn className="text-[13px]">Tidak ada koneksi internet.</Warn>}
      </Card>
    </div>
  );
}
