/**
 * Konfigurasi koneksi Supabase — isi lewat file .env.local (lihat .env.example).
 *
 * Kalau dibiarkan kosong, aplikasi berjalan dalam MODE DEMO:
 * data hanya tersimpan di browser ini (cocok untuk mencoba).
 */
export const CONFIG = {
  SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
};
