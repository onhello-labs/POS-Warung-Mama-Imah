import 'server-only';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema';

/**
 * Koneksi Drizzle ke Postgres (Supabase). HANYA untuk kode server
 * (Server Actions / Route Handlers) — `server-only` menggagalkan build
 * bila modul ini ter-import dari komponen client.
 */
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL belum di-set (lihat .env.example).');

// Simpan client di globalThis agar HMR `next dev` tidak membuka pool baru tiap reload.
const globalForDb = globalThis;

const client =
  globalForDb.__pgClient ??
  postgres(url, {
    // Supabase transaction pooler (port 6543) tidak mendukung prepared statements.
    prepare: false,
    max: 10,
  });

if (process.env.NODE_ENV !== 'production') globalForDb.__pgClient = client;

export const db = drizzle(client, { schema });
