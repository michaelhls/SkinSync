import { describe, expect, it } from 'vitest';
import { validateSelection, validateComposition, validatePhoto, parseActives } from './validation';

describe('pengenalan daftar komposisi', () => {
  it('menerima bahan umum meskipun tanpa bahan aktif dalam cakupan demo', () => {
    expect(validateComposition('Ingredients: Aqua (Water), Glycerin, Phenoxyethanol')).toBeNull();
    expect(validateComposition('Komposisi: Niacinamide; Zinc PCA')).toBeNull();
    expect(validateComposition('Water\nGlycerin\nPanthenol')).toBeNull();
  });
  it('menolak teks biasa, klaim produk, dan satu bahan yang diulang', () => {
    expect(validateComposition('Ini adalah foto struk belanja, silakan simpan sebagai bukti pembayaran.')).toBeTruthy();
    expect(validateComposition('Serum Niacinamide untuk kulit cerah dan lembut setiap hari')).toBeTruthy();
    expect(validateComposition('Aqua, Water, Eau')).toBeTruthy();
    expect(validateComposition('')).toBeTruthy();
  });
  it('menolak pilihan pindai dengan teks bukan komposisi meskipun dikonfirmasi', () => {
    const scan = {id:'scan-a',name:'Foto',inci:'Ini adalah teks biasa dan bukan daftar bahan.',origin:'scan' as const,confirmed:true};
    expect(validateSelection([scan,{...scan,id:'scan-b'}])).toBeTruthy();
  });
});

describe('batas perbandingan', () => {
  const p = (id:string, inci='Water, Retinol') => ({id,name:id,inci,confirmed:true,origin:'scan' as const});
  it('menolak satu dan empat produk', () => {
    expect(validateSelection([p('a')])).toBeTruthy();
    expect(validateSelection(['a','b','c','d'].map(id=>p(id)))).toBeTruthy();
  });
  it('menerima dua atau tiga produk terkonfirmasi', () => {
    expect(validateSelection([p('a'),p('b')])).toBeNull();
    expect(validateSelection([p('a'),p('b'),p('c')])).toBeNull();
  });
  it('menolak duplikat, teks kosong, dan scan belum dikonfirmasi', () => {
    expect(validateSelection([p('a'),p('a')])).toBeTruthy();
    expect(validateSelection([p('a'),p('b','')])).toBeTruthy();
    expect(validateSelection([p('a'),{...p('b'),confirmed:false}])).toBeTruthy();
  });
});
describe('foto dan bahan', () => {
  it('menolak format dan ukuran yang tidak didukung', () => {
    expect(validatePhoto({type:'image/svg+xml',size:100})).toBeTruthy();
    expect(validatePhoto({type:'image/jpeg',size:8*1024*1024+1})).toBeTruthy();
    expect(validatePhoto({type:'image/png',size:100})).toBeNull();
  });
  it('tidak menganggap hyaluronic atau citric acid sebagai asam eksfoliasi', () => {
    expect(parseActives('Water, Sodium Hyaluronate, Citric Acid')).toEqual(['Hyaluronic acid']);
    expect(parseActives('Water, Retinol, Glycolic Acid, Salicylic Acid')).toEqual(['Retinol','Glycolic acid','Salicylic acid']);
    expect(parseActives('Retinolic acid, Niacinamides')).toEqual([]);
  });
});
