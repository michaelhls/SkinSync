import type { Product } from './types';

export function validateSelection(products:Product[]):string|null {
  if(products.length<2 || products.length>3) return 'Pilih 2–3 produk untuk dibandingkan.';
  if(new Set(products.map(p=>p.id)).size!==products.length) return 'Pilih produk yang berbeda.';
  if(products.some(p=>!p.name.trim() || p.name.length>160 || p.inci.trim().length<10 || p.inci.length>12000)) return 'Komposisi produk belum lengkap. Periksa kembali pilihanmu.';
  if(products.some(p=>p.origin==='scan' && !p.confirmed)) return 'Konfirmasi hasil pindai sebelum membandingkan.';
  for (const product of products.filter(p => p.origin === 'scan')) {
    const invalid = validateComposition(product.inci);
    if (invalid) return invalid;
  }
  return null;
}
export function validateComposition(text: string): string | null {
  // shortcut: nama bahan umum dan pemisah daftar; perluas jika label INCI yang sah belum dikenali.
  const ingredients = new Set<string>();
  let ingredientEntries = 0;
  const pattern = /\b(aqua|water|eau|glycerin|glycerol|niacinamide|retinol|squalane|panthenol|allantoin|urea|phenoxyethanol|chlorphenesin|dimethicone|carbomer|tocopherol|tocopheryl acetate|parfum|fragrance|pentylene glycol|butylene glycol|propylene glycol|propanediol|caprylyl glycol|ethylhexylglycerin|sodium hyaluronate|hyaluronic acid|glycolic acid|salicylic acid|citric acid|lactic acid|stearic acid|cetyl alcohol|stearyl alcohol|cetearyl alcohol|sodium hydroxide|sodium chloride|sodium benzoate|potassium sorbate|disodium edta|zinc pca|xanthan gum|caprylic\/capric triglyceride)\b/gi;
  const entries = text.split(/[,;\n\r•]+/).map(entry => entry.trim()).filter(Boolean);
  for (const entry of entries) {
    if (entry.length > 180 || entry.split(/\s+/).length > 15) continue;
    const matches = [...entry.matchAll(pattern)];
    if (matches.length) ingredientEntries++;
    for (const match of matches) {
      const name = match[0].toLowerCase();
      ingredients.add(['aqua', 'water', 'eau'].includes(name) ? 'water' : name);
    }
  }
  return ingredientEntries >= 2 && ingredients.size >= 2 ? null
    : 'Hasil pindai bukan merupakan daftar komposisi yang dapat dikenali. Unggah foto bagian Ingredients atau Komposisi pada kemasan.';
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
