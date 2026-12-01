import type { Product } from './types';
export function SelectionTray({ products, busy, onRemove, onCompare, onAdd }: { products: Product[]; busy: boolean; onRemove: (id: string) => void; onCompare: () => void; onAdd: () => void }) {
  return <aside className="selection" aria-label="Daftar produk">
    <div className="selection-head"><span className="eyebrow light">Daftar produk</span><h2>{products.length} dari 3 produk</h2></div>
    <div className="selection-body"><ul className="chosen-list">
      {products.map((p, i) => <li key={p.id}><span className="choice-index" aria-hidden="true">{i + 1}</span><div><strong>{p.name}</strong><small>{p.origin === 'scan' ? 'Dari foto label' : p.brand}</small></div><button className="icon-button" aria-label={`Hapus ${p.name}`} disabled={busy} onClick={() => onRemove(p.id)}>×</button></li>)}
      {products.length < 3 && <li className="empty-slot"><button className="add-product" disabled={busy} onClick={onAdd}><span className="slot-plus" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" focusable="false"><path d="M12 4v16M4 12h16" /></svg></span><span><strong>{products.length ? 'Tambahkan produk lain' : 'Tambahkan produk pertama'}</strong><small>Pindai komposisi atau pilih dari katalog.</small></span></button></li>}
    </ul><button className="primary full" disabled={busy || products.length < 2} onClick={onCompare}>{busy ? 'Memeriksa komposisi…' : products.length >= 2 ? `Bandingkan ${products.length} produk` : 'Bandingkan produk'}</button>
      <p className="caption">{products.length < 2 ? 'Pilih minimal dua produk untuk membandingkan.' : products.length === 3 ? 'Daftar penuh. Hapus satu produk untuk menggantinya.' : 'Dua produk sudah cukup. Kamu boleh menambah satu lagi.'}</p>
      <p className="caption separated">1 kesempatan dipakai setelah hasil berhasil ditampilkan.</p></div>
  </aside>;
}
