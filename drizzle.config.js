import { defineConfig } from 'drizzle-kit';

// drizzle-kit tidak membaca .env otomatis.
for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file tidak ada — lewati
  }
}

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL belum di-set (lihat .env.example).');

export default defineConfig({
  dialect: 'postgresql',
  schema: './lib/db/schema.js',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL },
});
