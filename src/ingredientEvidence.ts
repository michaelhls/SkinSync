import type { Product } from './types';

type Group = 'retinol' | 'retinoid' | 'prescriptionRetinoid' | 'aha' | 'bha' | 'bp' | 'vitaminC' | 'vitaminE' | 'vitaminB3' | 'vitaminB5' | 'azelaic' | 'hydroquinone';
export type IngredientEvidence = { id: string; title: string; groups: Group[]; status: 'conditional' | 'unverified'; detail: string; source: string; sourceTitle: string };
const review = 'https://doi.org/10.1016/S0738-081X(01)00189-4';
const martin = 'https://doi.org/10.1046/j.1365-2133.1998.1390s2008.x';
const patterns: Record<Group, RegExp> = {
  retinol: /\bretinol\b/i,
  retinoid: /\b(retinol|retinal|retinaldehyde|tretinoin|adapalene|tazarotene|retinoic acid|retinyl (palmitate|acetate|propionate))\b/i,
  prescriptionRetinoid: /\b(tretinoin|adapalene|tazarotene|retinoic acid)\b/i,
  aha: /\b(glycolic|lactic|mandelic|malic|citric|tartaric) acid\b/i,
  bha: /\bsalicylic acid\b/i,
  bp: /\bbenzoyl peroxide\b/i,
  vitaminC: /\b(ascorbic acid|ascorbyl glucoside|ascorbyl palmitate|ascorbyl tetraisopalmitate|tetrahexyldecyl ascorbate|(sodium|magnesium) ascorbyl phosphate)\b/i,
  vitaminE: /\b(tocopherol|tocopheryl acetate|tocotrienol)\b/i,
  vitaminB3: /\b(niacinamide|nicotinamide)\b/i,
  vitaminB5: /\b(panthenol|dexpanthenol)\b/i,
  azelaic: /\bazelaic acid\b/i,
  hydroquinone: /\bhydroquinone\b/i,
};
const pending = (id: string, title: string, groups: Group[], detail: string): IngredientEvidence => ({id, title, groups, status: 'unverified', detail, source: review, sourceTitle: 'Ramos-e-Silva dkk. (2001): tinjauan bahan, bukan validasi pasangan ini'});
export const ingredientEvidence: IngredientEvidence[] = [
  {id:'retinol-acids', title:'Retinol + AHA/BHA', groups:['retinol','aha'], status:'conditional', detail:'Ada penelitian formulasi retinol, lactose, dan glycolic acid. Bukti ini tidak membuktikan semua produk retinol boleh ditumpuk dengan setiap AHA/BHA. Konsentrasi, formulasi, dan toleransi perlu diperiksa.', source:'https://pubmed.ncbi.nlm.nih.gov/18452434/', sourceTitle:'Penelitian kombinasi retinol–lactose–glycolic acid'},
  pending('retinol-bha','Retinol + BHA',['retinol','bha'],'Referensi yang diperiksa belum memvalidasi kombinasi produk ini sebagai boleh digabung. Bukti retinol + glycolic acid tidak otomatis berlaku untuk salicylic acid.'),
  pending('multiple-retinoids','Retinol + tretinoin/adapalene/tazarotene',['retinol','prescriptionRetinoid'],'Bahan ini termasuk keluarga retinoid, tetapi bukan bahan yang identik. Dua referensi yang diperiksa tidak membuktikan penumpukan beberapa retinoid aman; penggunaan obat perlu mengikuti petunjuk dokter.'),
  pending('aha-bha','AHA + BHA: konsentrasi belum diketahui',['aha','bha'],'Keberadaan nama bahan tidak menunjukkan konsentrasi tinggi atau fungsi eksfoliasi. Tidak ada dasar dari referensi yang diperiksa untuk menyatakan kombinasi berkonsentrasi tinggi boleh digunakan bebas.'),
  pending('retinoid-aha-bha','Retinoid + AHA + BHA',['retinoid','aha','bha'],'Kombinasi tiga kelompok ini belum tervalidasi oleh referensi yang diperiksa. Bukti satu pasangan tidak dapat digunakan untuk menyimpulkan keamanan ketiganya.'),
  {id:'retinoid-bp', title:'Retinoid + benzoyl peroxide', groups:['retinoid','bp'], status:'conditional', detail:'Martin (1998) menemukan adapalene stabil, sedangkan tretinoin terurai pada campuran dan paparan cahaya yang diuji. Ini uji stabilitas, bukan jaminan toleransi kulit. Bukti adapalene tidak berlaku otomatis untuk retinol, tazarotene, atau semua formulasi tretinoin.', source:martin, sourceTitle:'Martin dkk. (1998): stabilitas adapalene dan tretinoin'},
  pending('bp-aha','Benzoyl peroxide + AHA',['bp','aha'],'Referensi yang diperiksa belum memvalidasi pasangan ini sebagai boleh digabung, terutama pada konsentrasi tinggi. Konsentrasi tidak dapat disimpulkan dari daftar INCI.'),
  pending('bp-bha','Benzoyl peroxide + BHA',['bp','bha'],'Referensi yang diperiksa belum memvalidasi penggunaan bebas pada konsentrasi tinggi. Periksa formulasi dan petunjuk produk; nama bahan saja tidak cukup.'),
  pending('c-aha','Vitamin C + AHA',['vitaminC','aha'],'Bentuk vitamin C, konsentrasi, dan formulasi perlu diketahui. Referensi yang diperiksa belum mendukung aturan universal bahwa pasangan ini boleh digabung.'),
  pending('c-bha','Vitamin C + BHA',['vitaminC','bha'],'Bukti untuk satu bentuk vitamin C tidak otomatis berlaku untuk seluruh turunannya. Pasangan ini belum tervalidasi oleh referensi yang diperiksa.'),
  pending('azelaic-aha','Azelaic acid + AHA',['azelaic','aha'],'Belum ada validasi dari referensi yang diperiksa untuk menyatakan kombinasi berkonsentrasi tinggi boleh digabung. Daftar INCI tidak menetapkan konsentrasi atau toleransi kulit.'),
  pending('azelaic-bha','Azelaic acid + BHA',['azelaic','bha'],'Kombinasi berkonsentrasi tinggi belum tervalidasi oleh referensi yang diperiksa. Perlu bukti formulasi dan petunjuk pemakaian yang sesuai.'),
  {id:'hq-retinoid', title:'Hydroquinone + retinoid', groups:['hydroquinone','retinoid'], status:'conditional', detail:'Ada obat kombinasi hydroquinone 4%, tretinoin 0,05%, dan fluocinolone acetonide 0,01% untuk indikasi tertentu. Ini bukan izin menumpuk sembarang hydroquinone dan retinoid; penggunaannya mengikuti resep dokter.', source:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a35fa709-5eb5-4429-b38f-f1e0019bf0ee', sourceTitle:'Label obat TRI-LUMA'},
  {id:'hq-aha', title:'Hydroquinone + AHA', groups:['hydroquinone','aha'], status:'conditional', detail:'Ramos-e-Silva (2001) membahas hydroquinone 2% bersama glycolic acid 10%. Bukti ini terbatas pada kombinasi yang dibahas, bukan semua AHA atau konsentrasi. Penggunaan hydroquinone perlu mengikuti petunjuk dokter.', source:review, sourceTitle:'Ramos-e-Silva dkk. (2001), halaman 462'},
  ...(['vitaminC','vitaminE','vitaminB3','vitaminB5'] as const).map((vitamin, index): IngredientEvidence => ({id:`vitamin-bp-${vitamin}`, title:`${['Vitamin C','Vitamin E','Vitamin B3 (niacinamide)','Vitamin B5 (panthenol)'][index]} + benzoyl peroxide`, groups:[vitamin,'bp'], status:'unverified', detail:'Istilah “vitamin” pada daftar tambahan belum memiliki identitas yang terkonfirmasi. Tidak dibuat aturan aman universal. Penelitian vitamin E tertentu dengan benzoyl peroxide juga tidak membuktikan seluruh vitamin atau formulasi dapat dipakai bersama.', source:'https://pubmed.ncbi.nlm.nih.gov/12521598/', sourceTitle:'Penelitian alpha-tocotrienol (vitamin E) dan benzoyl peroxide'})),
];

export function matchingIngredientEvidence(products: Product[]): IngredientEvidence[] {
  if (products.length < 2) return [];
  const detected = products.map(p => new Set((Object.keys(patterns) as Group[]).filter(group => patterns[group].test(p.inci))));
  return ingredientEvidence.filter(rule => {
    if (!rule.groups.every(group => detected.some(groups => groups.has(group)))) return false;
    // A combination must span products; one multi-active product alone is not a cross-product match.
    return detected.some((groups, i) => rule.groups.some(group => groups.has(group) && detected.some((other, j) => i !== j && rule.groups.some(otherGroup => otherGroup !== group && other.has(otherGroup)))));
  });
}
