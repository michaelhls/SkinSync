// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { SelectionTray } from './SelectionTray';
import type { Product } from './types';
afterEach(cleanup);
it('menghapus pilihan lalu menonaktifkan perbandingan bila kurang dari dua',()=>{
  const products:Product[]=['Retinol','Niacinamide'].map(id=>({id,name:id,inci:'Water, Glycerin',origin:'catalog',confirmed:true}));
  function Harness(){const [chosen,setChosen]=useState(products);return <SelectionTray products={chosen} busy={false} onRemove={id=>setChosen(p=>p.filter(x=>x.id!==id))} onCompare={()=>{}} onAdd={()=>{}}/>;}
  render(<Harness/>);
  expect((screen.getByRole('button',{name:'Bandingkan 2 produk'}) as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:'Hapus Retinol'}));
  expect((screen.getByRole('button',{name:'Bandingkan produk'}) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText('1 dari 3 produk')).toBeTruthy();
});
