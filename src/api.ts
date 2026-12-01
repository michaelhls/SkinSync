import { createClient } from '@supabase/supabase-js';
import type { Analysis, Product, Wallet } from './types';
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

export async function catalogue():Promise<Product[]> {
  const {data,error}=await supabase.from('products').select('*').order('name');
  if(error) throw new Error('Katalog belum bisa dimuat. Periksa koneksi dan coba lagi.');
  return data.map(p=>({...p,origin:'catalog',confirmed:true}));
}
export async function wallet():Promise<Wallet> {
  const {data,error}=await supabase.rpc('wallet_status');
  if(error) throw error; return data;
}
export async function ensureSession() {
  const {data:{session}}=await supabase.auth.getSession();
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
export function message(error:unknown) {
  if(error && typeof error==='object' && 'message' in error && typeof error.message==='string') {
    if(/Failed to fetch|NetworkError/i.test(error.message)) return 'Koneksi terputus. Periksa internet dan coba lagi.';
    return error.message;
  }
  return 'Proses belum berhasil. Coba lagi.';
}
