// Klien Supabase + sakelar mode.
//
// MODE GANDA (lihat AGENTS.md Fase 1):
//   * Env KOSONG  -> supabase === null, aplikasi memakai Express lama (/api/*).
//                   Ini kondisi sekarang, supaya app tetap bisa dipakai/di-test.
//   * Env DIISI   -> auth & data lewat Supabase (PostgreSQL + Auth + RLS).
//
// Client hanya dibuat kalau env lengkap, supaya tidak ada request palsu
// ke URL kosong saat mode Express.
import { createClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

/** true kalau aplikasi harus memakai Supabase (env lengkap). */
export const isSupabaseMode = Boolean(url && anon);

/** Klien Supabase, atau null saat mode Express. */
export const supabase = isSupabaseMode ? createClient(url, anon) : null;

/**
 * Email sintetis untuk Supabase Auth.
 * Aplikasi ini login pakai USERNAME (guru/operator tidak punya email),
 * sedangkan Supabase Auth berbasis email. Domain tidak nyata -> tidak
 * bisa dikirim mail, hanya dipakai sebagai penanda unik.
 */
export function synthEmail(username) {
  return String(username || '').trim().toLowerCase() + '@plar.local';
}
