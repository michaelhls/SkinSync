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
export function extractComposition(raw: string): string {
  const heading = /\b(?:(?:in)?active\s+ingredients|ingredients(?:\s+list)?|komposisi|daftar\s+bahan|bahan\s+aktif)\s*[:：]?\s*/gi;
  const stop = /\b(?:directions|how\s+to\s+use|cara\s+(?:pakai|penggunaan)|petunjuk\s+penggunaan|warnings?|perhatian|peringatan|caution|storage|penyimpanan|manufactured|distributed|diproduksi|dipasarkan|distributor|net\s+(?:wt|weight|content)|isi\s+bersih|batch|exp(?:iry)?|uses|kegunaan|benefits|manfaat|claims?|klaim|bpom)\b|https?:\/\/|www\.|@/i;
  const prose = /\b(?:apply|avoid|keep|helps?|use\s+(?:daily|twice)|for\s+external|membantu|gunakan|oleskan|hindari|simpan|jauhkan|mencerahkan|melembapkan|dermatologically|dermatologically tested|clinically|made\s+in)\b/i;
  const source = raw.replace(/\r\n?/g, '\n');
  const headings = [...source.matchAll(heading)];
  const blocks = headings.length ? headings.map((match, i) => source.slice(match.index! + match[0].length, headings[i + 1]?.index ?? source.length)) : [source];
  const ingredients: string[] = [];
  for (const block of blocks) {
    const bounded = block.split(stop)[0];
    let started = headings.length > 0;
    const lines: string[] = [];
    for (const rawLine of bounded.split('\n')) {
      const line = rawLine.trim();
      if (!line) continue;
      if (prose.test(line)) { if (started) break; else continue; }
      if (!started) {
        if (!/^(?:aqua|water|eau|glycerin|squalane|niacinamide|dimethicone|aloe|caprylic|salicylic|retinol)\b/i.test(line) && validateComposition(line)) continue;
        started = true;
      }
      // shortcut: heading/section boundaries preserve unfamiliar INCI names; review remains required for unusual label layouts.
      if (!/^[\p{L}\p{N}\s,;:()./+'%\-–•]+$/u.test(line) || line.length > 2000) break;
      lines.push(line.replace(/\s*\.{2,}\s*/g, ' '));
    }
    if (lines.length) ingredients.push(lines.join(' ').replace(/\s+/g, ' ').replace(/[.;,\s]+$/, ''));
  }
  return ingredients.filter(Boolean).join(', ');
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
