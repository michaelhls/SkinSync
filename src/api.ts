import { createClient } from '@supabase/supabase-js';
import type { Analysis, Product, Wallet } from './types';
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

export const expiredSessionMessage = 'Sesi akun sudah tidak berlaku. Silakan masuk atau daftar kembali.';
export function isInvalidSession(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { code?: string; message?: string };
  return ['user_not_found', 'session_not_found', 'refresh_token_not_found', 'refresh_token_already_used', 'bad_jwt'].includes(e.code || '')
    || /User from sub claim in JWT does not exist/i.test(e.message || '');
}
export async function clearInvalidSession() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error && !isInvalidSession(error)) throw error;
}
export async function validatedSession() {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    if (!isInvalidSession(sessionError)) throw sessionError;
    await clearInvalidSession(); return null;
  }
  if (!session) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    if (!isInvalidSession(error)) throw error;
    await clearInvalidSession(); return null;
  }
  if (!user) { await clearInvalidSession(); return null; }
  return { ...session, user };
}

export async function catalogue():Promise<Product[]> {
  const {data,error}=await supabase.from('products').select('*').order('name');
  if(error) throw new Error('Katalog belum bisa dimuat. Periksa koneksi dan coba lagi.');
  return data.map(p=>({...p,origin:'catalog',confirmed:true}));
}
export async function wallet():Promise<Wallet> {
  if (!await validatedSession()) throw new Error(expiredSessionMessage);
  const {data,error}=await supabase.rpc('wallet_status');
  if(error) {
    if (isInvalidSession(error) || (error.code === '23503' && /wallets_user_id_fkey/.test(error.message))) {
      await clearInvalidSession(); throw new Error(expiredSessionMessage);
    }
    throw error;
  }
  return data;
}
export async function ensureSession() {
  const session=await validatedSession();
  if(session) return session;
  const {data,error}=await supabase.auth.signInAnonymously();
  if(error) throw new Error(error.code==='anonymous_provider_disabled'
    ? 'Trial belum aktif di layanan. Kamu tetap bisa meninjau katalog; pengelola perlu mengaktifkan trial sebelum demo.'
    : 'Sesi trial belum bisa dibuat. Periksa koneksi dan coba lagi.');
  return data.session!;
}
export async function analyze(items:Product[],requestId:string):Promise<Analysis> {
  await ensureSession();
  const {data,error}=await supabase.rpc('analyze_products',{items:items.map(p=>({id:p.id,name:p.name,inci:p.inci,origin:p.origin,confirmed:p.confirmed})),request_id:requestId});
  if(error) throw error; return data;
}
export async function resume(id:string):Promise<Analysis> {
  const {data,error}=await supabase.from('comparisons').select('id,result,status').eq('id',id).single();
  if(error || !data.result) throw new Error('Hasil belum bisa dimuat. Coba lagi tanpa membuat perbandingan baru.');
  return data;
}
export async function acknowledge(id:string):Promise<Wallet> {
  const {data,error}=await supabase.rpc('acknowledge_result',{comparison_id:id});
  if(error) throw error; return data;
}
const publicErrorMessages = new Set([
  "Asal produk tidak valid.",
  "Buka situs melalui HTTPS agar kamera dapat digunakan.",
  "Data produk terlalu besar. Kurangi panjang komposisi.",
  "Foto belum dapat dibuat. Pilih foto dari galeri.",
  "Foto gagal diambil. Silakan coba lagi.",
  "Hasil belum bisa dimuat. Coba lagi tanpa membuat perbandingan baru.",
  "Hasil ini sudah kedaluwarsa. Buat perbandingan baru.",
  "Hasil pindai bukan merupakan daftar komposisi yang dapat dikenali. Unggah foto bagian Ingredients atau Komposisi pada kemasan.",
  "Hasil tidak ditemukan.",
  "Katalog belum bisa dimuat. Periksa koneksi dan coba lagi.",
  "Kesempatan habis. Masuk atau lihat halaman kredit.",
  "Komposisi belum terbaca cukup jelas. Foto ulang daftar bahan dengan cahaya terang dan fokus yang tajam.",
  "Lanjutkan hasil sebelumnya sebelum membuat perbandingan baru.",
  "Layanan login belum bisa dihubungi. Coba lagi.",
  "Login Google belum bisa dimulai. Coba lagi.",
  "Login Google belum tersedia. Silakan masuk menggunakan email.",
  "Periksa dan konfirmasi komposisi hasil pindai terlebih dahulu.",
  "Permintaan berubah. Tinjau pilihan dan coba lagi.",
  "Pilih 2\u20133 produk.",
  "Pilih produk yang berbeda.",
  "Pilihan produk tidak valid.",
  "Preview kamera tidak tersedia di browser ini. Pilih foto dari galeri.",
  "Produk katalog belum layak dianalisis.",
  "Produk tidak lagi tersedia. Pilih ulang dari katalog.",
  "Produk tidak valid.",
  "Saldo tidak cukup.",
  "Saldo tidak ditemukan.",
  "Sesi berakhir. Silakan masuk kembali.",
  "Sesi trial belum bisa dibuat. Periksa koneksi dan coba lagi.",
  "Silakan masuk untuk melanjutkan.",
  "Trial belum aktif di layanan. Kamu tetap bisa meninjau katalog; pengelola perlu mengaktifkan trial sebelum demo."
]);

export function message(error:unknown) {
  if (isInvalidSession(error)) return expiredSessionMessage;
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  if (code === 'invalid_credentials') return 'Email atau kata sandi tidak cocok.';
  if (code === 'email_not_confirmed') return 'Verifikasi email terlebih dahulu sebelum masuk.';
  if (code === 'weak_password') return 'Kata sandi belum memenuhi persyaratan keamanan. Gunakan kata sandi yang lebih kuat.';
  if (code === 'same_password') return 'Gunakan kata sandi baru yang berbeda dari sebelumnya.';
  if (code === 'over_request_rate_limit') return 'Terlalu banyak percobaan. Tunggu sebentar sebelum mencoba lagi.';
  if (code === 'over_email_send_rate_limit') return 'Batas pengiriman email tercapai. Tunggu sebelum mencoba kembali, atau gunakan login Google.';
  if (code === 'email_address_not_authorized') return 'Pengiriman email ke alamat ini belum tersedia. Gunakan login Google atau hubungi pengelola.';
  if (code === 'email_address_invalid') return 'Alamat email tidak valid. Periksa kembali penulisannya.';

  if(error && typeof error==='object' && 'message' in error && typeof error.message==='string') {
    if(/Failed to fetch|NetworkError/i.test(error.message)) return 'Koneksi terputus. Periksa internet dan coba lagi.';
    if (publicErrorMessages.has(error.message)) return error.message;
  }
  return 'Proses belum berhasil. Coba lagi.';
}
