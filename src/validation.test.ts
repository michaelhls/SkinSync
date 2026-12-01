import { describe, expect, it } from 'vitest';
import { validateSelection, validatePhoto, parseActives } from './validation';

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
