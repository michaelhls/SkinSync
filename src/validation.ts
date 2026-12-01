import type { Product } from './types';

export function validateSelection(products:Product[]):string|null {
  if(products.length<2 || products.length>3) return 'Pilih 2–3 produk untuk dibandingkan.';
  if(new Set(products.map(p=>p.id)).size!==products.length) return 'Pilih produk yang berbeda.';
  if(products.some(p=>!p.name.trim() || p.name.length>160 || p.inci.trim().length<10 || p.inci.length>12000)) return 'Komposisi produk belum lengkap. Periksa kembali pilihanmu.';
  if(products.some(p=>p.origin==='scan' && !p.confirmed)) return 'Konfirmasi hasil pindai sebelum membandingkan.';
  return null;
}
export function validatePhoto(file:{type:string;size:number}):string|null {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)) return 'Gunakan foto JPG, PNG, atau WebP.';
  if(file.size<1 || file.size>8*1024*1024) return 'Ukuran foto harus lebih dari 0 dan maksimal 8 MB.';
  return null;
}
export function parseActives(inci:string):string[] {
  return ([['Retinol',/\bretinol\b/i],['Glycolic acid',/\bglycolic acid\b/i],['Salicylic acid',/\bsalicylic acid\b/i],['Niacinamide',/\bniacinamide\b/i],['Hyaluronic acid',/\b(sodium hyaluronate|hyaluronic acid)\b/i]] as const)
    .filter(([,pattern])=>pattern.test(inci)).map(([name])=>name);
}
