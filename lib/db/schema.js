/**
 * Definisi tabel Drizzle. Contoh:
 *
 *   import { pgTable, uuid, text, integer } from 'drizzle-orm/pg-core';
 *   export const menu = pgTable('menu', {
 *     id: uuid('id').primaryKey().defaultRandom(),
 *     nama: text('nama').notNull(),
 *     harga: integer('harga').notNull(),
 *   });
 *
 * Tabel yang sudah ada di Supabase bisa diambil dengan `npm run db:pull`.
 */
export {};
