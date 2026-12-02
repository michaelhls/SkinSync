import { demoAnalysis, restoreDemo } from './demo';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import * as api from './api';
import type { Analysis, Product, Rule, Wallet } from './types';
import { parseActives, validateSelection } from './validation';
import { SelectionTray } from './SelectionTray';
import { Dialog } from './Dialog';
import { Results } from './Results';
import { Account } from './Account';
import { currentPage, navigate, type Page } from './navigation';
const Scanner = lazy(() => import('./Scanner').then(m => ({ default: m.Scanner })));
const productPhotos: Record<string, string> = { retinol: '/products/retinol.webp', hyaluronic: '/products/hyaluronic.png', moisturizer: '/products/moisturizer.jpg', niacinamide: '/products/niacinamide.png', salicylic: '/products/salicylic.jpeg' };
function restoredChoices(): Product[] { try { const value = JSON.parse(sessionStorage.getItem('skinsync-choices') || '[]'); return Array.isArray(value) ? value.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.inci === 'string').slice(0, 3) : []; } catch { return []; } }
export default function App() {
  const [initialDemo] = useState(restoreDemo);
  const [demo, setDemo] = useState(!!initialDemo), [demoCredits, setDemoCredits] = useState(initialDemo?.credits ?? 3);
  const [page, setPage] = useState<Page>(currentPage), [products, setProducts] = useState<Product[]>([]), [rules, setRules] = useState<Rule[]>([]);
  const [selected, setSelected] = useState<Product[]>(() => initialDemo?.selected ?? restoredChoices()), [detail, setDetail] = useState<Product | null>(null), [query, setQuery] = useState(''), [category, setCategory] = useState('Semua');
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [catalogError, setCatalogError] = useState(''), [announcement, setAnnouncement] = useState('');
  const [user, setUser] = useState<User | null>(null), [balance, setBalance] = useState<Wallet | null>(null), [analysis, setAnalysis] = useState<Analysis | null>(initialDemo?.analysis ?? null), [ackError, setAckError] = useState('');
  const [purchaseStep, setPurchaseStep] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [accountPassword, setAccountPassword] = useState(() => new URLSearchParams(location.search).get('tab') === 'password');
  const accountMenu = useRef<HTMLDetailsElement>(null);
  const request = useRef<{ signature: string; id: string } | null>(null), working = useRef(false), ackWorking = useRef(false);
  const refreshVersion = useRef(0);
  async function refresh() {
    const version = ++refreshVersion.current;
    try {
      const session = await api.validatedSession();
      if (version !== refreshVersion.current) return;
      setUser(session?.user || null);
      if (!session) { setBalance(null); return; }
      const wallet = await api.wallet();
      if (version === refreshVersion.current) setBalance(wallet);
    } catch (e) {
      if (version === refreshVersion.current) { setBalance(null); setError(api.message(e)); }
    }
  }
  async function loadCatalogue() { setLoading(true); setCatalogError(''); try { setProducts(await api.catalogue()); const { data, error } = await api.supabase.from('rules').select('*'); if (error) throw error; setRules(data || []); } catch (e) { setCatalogError(api.message(e)); } finally { setLoading(false); } }
  useEffect(() => { void loadCatalogue(); void refresh(); const { data: { subscription } } = api.supabase.auth.onAuthStateChange((event) => { if(event === 'SIGNED_OUT') { ++refreshVersion.current; setUser(null); setBalance(null); setAnalysis(null); setAckError(''); setError(''); request.current=null; } else if(event !== 'TOKEN_REFRESHED') setTimeout(() => void refresh(), 0); }); return () => subscription.unsubscribe(); }, []);
  useEffect(() => { function changed() { setPage(currentPage()); setAccountPassword(new URLSearchParams(location.search).get('tab') === 'password'); setError(''); if (accountMenu.current) accountMenu.current.open = false; window.scrollTo(0, 0); } window.addEventListener('popstate', changed); return () => window.removeEventListener('popstate', changed); }, []);
  useEffect(() => {
    function outside(event: PointerEvent) { const menu = accountMenu.current; if (menu && !menu.contains(event.target as Node)) menu.open = false; }
    function escape(event: KeyboardEvent) { const menu = accountMenu.current; if (event.key === 'Escape' && menu?.open) { menu.open = false; menu.querySelector('summary')?.focus(); } }
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, []);
  useEffect(() => { document.title = `SkinSync | ${page === 'beranda' ? 'Bandingkan komposisi skincare' : page.charAt(0).toUpperCase() + page.slice(1)}`; }, [page]);
  useEffect(() => { try { if (demo) sessionStorage.setItem('skinsync-demo', JSON.stringify({ credits: demoCredits, selected, analysis })); else { sessionStorage.removeItem('skinsync-demo'); sessionStorage.setItem('skinsync-choices', JSON.stringify(selected)); } } catch { /* Browser storage can be disabled. */ } }, [demo, demoCredits, selected, analysis]);
  async function finish(id: string) { if (demo) return; if (ackWorking.current) return; ackWorking.current = true; try { setBalance(await api.acknowledge(id)); setAckError(''); } catch (e) { setAckError(api.message(e)); } finally { ackWorking.current = false; } }
  useEffect(() => { if (page === 'hasil' && analysis?.status === 'pending') { const frame = requestAnimationFrame(() => { void finish(analysis.id); }); return () => cancelAnimationFrame(frame); } }, [analysis, page]);
  function add(p: Product) { if (selected.length >= 3 || selected.some(x => x.id === p.id)) return; setSelected(prev => [...prev, p]); setAnnouncement(`${p.name} ditambahkan ke pilihan.`); setDetail(null); navigate('pilihan'); }
  async function compare() {
    if (working.current) return; setError(''); const invalid = validateSelection(selected); if (invalid) { setError(invalid); return; }
    if (demo) { if (loading || catalogError) { setError("Katalog dan aturan belum siap. Muat ulang katalog sebelum membandingkan."); return; } if (demoCredits < 1) { setError("Kredit simulasi habis. Klik Reset kredit untuk mengulang rekaman."); return; } try { setAnalysis(demoAnalysis(selected, products, rules)); setDemoCredits(n => n - 1); navigate('hasil'); } catch (e) { setError(api.message(e)); } return; }
    working.current = true; setBusy(true);
    try {
      const session = await api.ensureSession(); setUser(session.user); const w = await api.wallet(); setBalance(w);
      if (w.pending_id) { setAnalysis(await api.resume(w.pending_id)); navigate('hasil'); return; }
      if (w.available < 1) { navigate(session.user.is_anonymous ? 'akun' : 'kredit'); return; }
      const signature = JSON.stringify(selected.map(p => [p.id, p.inci]));
      if (request.current?.signature !== signature) request.current = { signature, id: crypto.randomUUID() };
      const result = await api.analyze(selected, request.current.id); setAnalysis(result); setAckError(''); navigate('hasil');
    } catch (e) { setError(api.message(e)); } finally { working.current = false; setBusy(false); }
  }
  async function continueResult() { setBusy(true); setError(''); try { if (balance?.pending_id) { setAnalysis(await api.resume(balance.pending_id)); navigate('hasil'); } } catch (e) { setError(api.message(e)); } finally { setBusy(false); } }
  function resetDemo() {
    if (demo) { setDemoCredits(3); setError(''); setAnnouncement('Kredit demo dikembalikan menjadi 3.'); return; }
    setDemo(true); setDemoCredits(3); setSelected([]); setAnalysis(null); setAckError(''); setError('');
    setQuery(''); setCategory('Semua'); setDetail(null); setAddingProduct(false); request.current = null;
    navigate('beranda');
  }
  function exitDemo() {
    setDemo(false); setSelected(restoredChoices()); setAnalysis(null); setAckError(''); setError('');
    setQuery(''); setCategory('Semua'); setDetail(null); setAddingProduct(false); request.current = null;
    navigate('beranda');
  }
  async function logout() {
    if (demo) { exitDemo(); return; }
    if (loggingOut) return;
    setLoggingOut(true); setError('');
    try {
      const { error } = await api.supabase.auth.signOut();
      if (error) throw error;
      setUser(null); setBalance(null); setAnalysis(null); setAckError(''); request.current = null;
      if (accountMenu.current) accountMenu.current.open = false;
      navigate('beranda');
    } catch (e) { setError(api.message(e)); } finally { setLoggingOut(false); }
  }
  const filtered = products.filter(p => p.id !== 'glycolic' && (category === 'Semua' || p.category === category) && `${p.name} ${p.brand} ${p.actives}`.toLowerCase().includes(query.toLowerCase()));
  const signedIn = demo || (!!user && !user.is_anonymous);
  const tray = <SelectionTray products={selected} busy={busy} onRemove={id => setSelected(p => p.filter(x => x.id !== id))} onCompare={() => void compare()} onAdd={() => setAddingProduct(true)} />;
  return <><a href="#content" className="skip-link" onClick={e => { e.preventDefault(); document.getElementById('content')?.focus(); }}>Lewati ke isi</a>
    <header className="topbar"><div className="shell topbar-inner"><a className="wordmark" href="/"><img className="brand-icon" src="/skinsync-icon.svg" width="20" height="20" alt="" aria-hidden="true" />SkinSync</a><nav aria-label="Navigasi utama">
      <a className="nav-link" href="/" aria-current={page === 'beranda' ? 'page' : undefined}>Home</a>
      <a className="nav-link" href="/panduan" aria-current={page === 'panduan' ? 'page' : undefined}>Panduan</a>
      {signedIn ? <details className="account-menu" ref={accountMenu}>
        <summary className="primary account-trigger">{demo ? "Akun Demo" : "Akun"}<span className="account-chevron" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="m6 9 6 6 6-6" /></svg></span></summary>
        <div className="account-dropdown">
          <a href="/pilihan">Daftar produk{selected.length > 0 ? ` (${selected.length})` : ''}</a>
          <p className="account-balance">Total kredit: {demo ? `${demoCredits} (simulasi)` : balance ? balance.available : '\u2026'}</p>
          {demo ? <button type="button" className="account-logout" onClick={resetDemo}>Reset kredit</button> : <a href="/akun?tab=password">Change password</a>}
          <button type="button" className="account-logout" disabled={loggingOut} onClick={() => void logout()}>{loggingOut ? "Keluar\u2026" : demo ? "Keluar demo" : "Keluar"}</button>
        </div>
      </details> : <a className="primary button-link account-trigger guest-login" href="/akun">Masuk</a>}
    </nav></div></header>
    <main className="shell" id="content" tabIndex={-1}>
      {demo && <div className="notice demo-banner"><p><strong>Mode demo</strong> &#183; Katalog dan aturan perbandingan sama dengan akun biasa. Kredit demo dapat direset.</p><button type="button" className="secondary" onClick={resetDemo}>Reset kredit</button></div>}
      {!demo && balance?.pending_id && page !== 'hasil' && <div className="pending notice"><p>Ada hasil sebelumnya yang belum selesai ditampilkan. Lanjutkan untuk menyelesaikan penggunaan kredit.</p><button className="secondary" disabled={busy} onClick={() => void continueResult()}>Lanjutkan hasil</button></div>}
      {error && <div className="error" role="alert">{error}<button className="text-button" onClick={() => setError('')}>Tutup pesan</button></div>}
      {page === 'beranda' && <><section className="hero"><div className="hero-copy"><span className="eyebrow">Kenali bahan, pahami kombinasinya</span><h1>Cocok dipakai<br /><em>bareng?</em></h1><p>Bandingkan bahan dari 2&#8211;3 produk dan lihat apakah ada pasangan yang perlu perhatian saat dipakai bersama.</p><div className="actions"><button type="button" className="primary" onClick={() => setAddingProduct(true)}>{signedIn ? "Bandingkan Produk" : "Coba sekarang"}</button></div>{!signedIn && <p className="hero-footnote">1 trial tanpa akun &#183; 2 kredit tambahan setelah verifikasi akun</p>}</div><div className="hero-visual"><img className="hero-image" src="/skinsync-hero.png" alt="Ilustrasi dua botol serum dan satu tube pelembap berlabel SkinSync di atas latar pink" width="1254" height="1254" fetchPriority="high" /></div></section>
        <section className="intro-note"><div><span className="eyebrow">Hasil yang bisa kamu telusuri</span><h2>Pahami alasannya,<br />bukan sekadar tandanya.</h2></div><div><p>Setiap pasangan yang ditandai dilengkapi petunjuk merek dan sumber. Aturan demo terbatas; tidak ditemukannya konflik bukan jaminan aman.</p><a href="#panduan">Baca cakupan dan keterbatasan</a></div></section></>}
      {page === 'pilihan' && <div className="selection-page"><div className="page-heading"><span className="eyebrow">Daftar produk</span><h1>Produk yang ingin kamu bandingkan.</h1><p>Tambahkan 2&#8211;3 produk. Tekan tombol + untuk memindai komposisi atau memilih produk dari katalog.</p></div>{tray}</div>}
      {page === 'katalog' && <><div className="page-heading"><a href="/pilihan">Kembali ke daftar produk ({selected.length}/3)</a><h1>Mulai dari yang kamu pakai.</h1><p>Pilih satu produk untuk menambahkannya ke daftar produk.</p></div><section className="panel catalogue"><div className="catalogue-toolbar"><div><h2>Katalog produk</h2><p className="caption">The Ordinary &#183; formulasi pasar Amerika Serikat</p></div><a href="#pindai">Produk belum ada? Pindai Komposisi</a></div><div className="filters"><div><label htmlFor="product-search">Cari produk atau bahan</label><input id="product-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Misalnya, retinol atau niacinamide" /></div><div><label htmlFor="category">Kategori</label><select id="category" value={category} onChange={e => setCategory(e.target.value)}><option>Semua</option><option>Serum</option><option>Toner</option><option>Pelembap</option></select></div></div>
        {loading ? <p className="quiet-empty" role="status">Memuat katalog produk&#8230;</p> : catalogError ? <div className="quiet-empty"><p className="error" role="alert">{catalogError}</p><button className="secondary" onClick={() => void loadCatalogue()}>Muat ulang katalog</button></div> : !filtered.length ? <div className="quiet-empty"><h3>Produk belum ditemukan</h3><p>Coba nama atau bahan yang berbeda, atau gunakan foto label.</p><button className="secondary" onClick={() => { setQuery(''); setCategory('Semua'); }}>Hapus pencarian</button></div> : <ul className="product-grid">{filtered.map(p => { const chosen = selected.some(s => s.id === p.id); return <li key={p.id} className={`product-card ${chosen ? 'is-chosen' : ''}`}><button className="product-info" onClick={() => setDetail(p)} aria-label={`Lihat komposisi ${p.name}`}><span className={`product-art ${p.id}${productPhotos[p.id] ? " has-photo" : ""}`} aria-hidden="true">{productPhotos[p.id] ? <img className="product-photo" src={productPhotos[p.id]} alt="" loading="lazy" decoding="async" /> : <span className="bottle"><span className="bottle-label"><>The<br />Ordinary.</></span></span>}</span><span className="product-copy"><small>{p.category}</small><strong>{p.name}</strong><span>{parseActives(p.inci).join(' \u00b7 ') || p.actives}</span><span className="link-label">Lihat komposisi</span></span></button><div className="product-card-bottom"><small>{p.eligible ? 'Sumber komposisi diperiksa' : 'Komposisi menunggu pemeriksaan'}</small><button className={chosen ? 'selected-button' : 'add-button'} disabled={busy || !p.eligible || (!chosen && selected.length >= 3)} aria-label={chosen ? `Hapus ${p.name}` : `Tambah ${p.name}`} onClick={() => chosen ? setSelected(s => s.filter(x => x.id !== p.id)) : add(p)}>{chosen ? 'Terpilih' : 'Pilih produk'}</button></div></li>; })}</ul>}
        <p className="catalogue-note caption">Formulasi dapat berbeda menurut wilayah dan waktu pembelian. Cocokkan komposisi dengan kemasanmu.</p></section></>}
      {page === 'pindai' && <><div className="page-heading"><a href="/pilihan">Kembali ke daftar produk</a><h1>Baca labelnya bersama.</h1><p>Unggah foto label, lalu periksa dan konfirmasi komposisinya sebelum masuk ke daftar produk.</p></div>{selected.length >= 3 ? <div className="notice"><p>Daftar produk sudah berisi tiga produk. Hapus satu produk sebelum memindai produk lain.</p><a href="/pilihan">Buka daftar produk</a></div> : <Suspense fallback={<p role="status">Menyiapkan pemindai&#8230;</p>}><Scanner full={selected.length >= 3} onAdd={add} /></Suspense>}</>}
      {page === 'hasil' && (analysis ? <><p className="breadcrumb"><a href="/pilihan">Daftar produk</a> / Hasil perbandingan</p><Results analysis={analysis} onAgain={() => { request.current = null; setAnalysis(null); navigate('pilihan'); }} />{ackError && <div className="error" role="alert"><p>Hasil tersedia, tetapi kredit belum berhasil difinalisasi. Kesempatan ini tetap ditahan agar tidak terpakai dua kali. {ackError}</p><button className="secondary" onClick={() => void finish(analysis.id)}>Coba selesaikan lagi</button></div>}</> : <div className="quiet-empty"><h1>Belum ada hasil yang dibuka</h1><p>Mulai dari daftar produk atau lanjutkan hasil sebelumnya jika tersedia.</p><a href="/pilihan" className="primary button-link">Buka daftar produk</a></div>)}
      {page === 'akun' && (demo ? <section className="panel"><h1>Akun Demo</h1><p>{demoCredits} kredit simulasi tersedia.</p><div className="actions"><button className="primary" onClick={resetDemo}>Reset kredit</button><button className="secondary" onClick={exitDemo}>Keluar demo</button></div></section> : <Account user={user} balance={balance} onRefresh={refresh} passwordRequested={accountPassword} onDemo={resetDemo} />)}
      {page === 'kredit' && <div className="purchase"><span className="status-label warning">Simulasi demo &#183; tidak menerima pembayaran</span><h1>Kesempatan berikutnya,<br /><em>sedang disiapkan.</em></h1><p>Pembelian kredit belum aktif. Harga, paket, dan metode pembayaran akan ditetapkan sebelum peluncuran publik.</p><section className="panel"><h2>{purchaseStep ? 'Alur simulasi selesai' : 'Lihat alur pembelian'}</h2><p>{purchaseStep ? 'Dalam layanan aktif, pembayaran yang terverifikasi akan menambah kredit satu kali. Pada demo ini tidak ada uang ditarik dan tidak ada kredit ditambahkan.' : 'Kamu bisa meninjau penjelasan tahap pembayaran. Tidak ada formulir kartu, transfer uang, atau transaksi nyata.'}</p><button className="primary" onClick={() => setPurchaseStep(s => !s)}>{purchaseStep ? 'Ulangi simulasi' : 'Lihat tahap berikutnya'}</button></section><a href="#katalog">Kembali ke katalog</a></div>}
      {page === 'panduan' && <><div className="page-heading"><span className="eyebrow">Panduan dan sumber</span><h1>Ada konteks di balik<br />setiap komposisi.</h1><p>Kenali apa yang diperiksa SkinSync, dan apa yang belum bisa disimpulkan.</p></div><div className="guide-layout"><section className="panel"><h2>Cara membaca hasil</h2><dl className="guide-definitions"><dt>Perlu perhatian</dt><dd>Ada petunjuk merek yang menandai pasangan produk tertentu. Baca sumber, alasan dan batas penerapannya.</dd><dt>Tidak ditandai</dt><dd>Tidak ada konflik terdeteksi dalam basis aturan demo. Ini tidak membuktikan kombinasi aman.</dd><dt>Bukti terbatas</dt><dd>Produk hasil foto atau kombinasi bahan belum memiliki aturan formulasi yang diverifikasi. Jangan menjadikan hasil ini dasar tunggal pemakaian.</dd></dl><h2>Cakupan demo</h2><p>Deteksi bahan mencakup lima kelompok: retinol, glycolic acid, salicylic acid, niacinamide, dan hyaluronic acid. Bahan lain, alergi, kadar total, kondisi kulit, pH serta frekuensi tidak diperiksa menyeluruh.</p><p>Aturan bukan diagnosis atau resep personal. Belum ada validasi tenaga ahli. Tidak ada rekomendasi jeda menit atau jam yang tidak memiliki dasar sumber.</p><h2>Sumber aturan</h2>{rules.map(r => <article className="source-item" key={r.id}><h3>{r.title}</h3><p>{r.scope}</p><a target="_blank" rel="noreferrer" href={r.source_url}>Petunjuk resmi The Ordinary</a><p className="caption">Diperiksa {r.reviewed_on} &#183; pemeriksaan sumber, bukan validasi ahli.</p></article>)}{loading && <p role="status">Memuat sumber&#8230;</p>}{catalogError && <p className="error">Sumber belum dapat dimuat. Kembali ke katalog dan coba muat ulang.</p>}</section><aside><section className="panel"><h2>Foto dan data</h2><p>Foto diproses di browser dan tidak diunggah ke server. Teks yang sudah dikonfirmasi dikirim untuk analisis.</p><p>Hasil pending disimpan sampai dilanjutkan. Setelah finalisasi, payload komposisi dan hasil dihapus dalam 24 jam. Catatan perubahan kredit menyimpan ID, delta dan waktu tanpa komposisi.</p><p>Pilihan disimpan dalam sesi tab agar tetap ada saat kembali dari verifikasi email. Jangan memasukkan data pribadi ke kolom komposisi.</p></section><section className="panel"><h2>Trial dan akun</h2><p>Satu trial per identitas sesi. Dua kredit tambahan diberikan satu kali setelah akun terverifikasi. Login ulang tidak menambah bonus.</p><p>Pembelian hanya simulasi. Tidak ada harga final atau pembayaran sungguhan.</p><a href="#akun">Buka akun dan saldo</a></section></aside></div></>}
    </main><footer className="shell footer"><span>SkinSync / Bandingkan komposisi produk</span><a href="#panduan">Panduan dan sumber</a><span>Demo lomba &#183; pembayaran simulasi</span></footer>
    <p role="status" className="sr-only">{announcement}</p>
    {addingProduct && <Dialog title={page === 'beranda' ? "Bandingkan Produk" : "Tambahkan produk"} onClose={() => setAddingProduct(false)}><p>Pilih produk dari katalog atau pindai komposisi pada kemasan.</p><div className="product-source-options"><button type="button" className="secondary" onClick={() => { setAddingProduct(false); navigate('katalog'); }}>Pilih dari Katalog</button><button type="button" className="secondary" onClick={() => { setAddingProduct(false); navigate('pindai'); }}>Pindai Produk</button></div></Dialog>}
    {detail && <Dialog title={detail.name} onClose={() => setDetail(null)}><p className="eyebrow">{detail.brand} / {detail.category}</p><h3>Bahan utama</h3><p>{detail.actives}</p><h3>Komposisi lengkap</h3><p className="inci">{detail.inci}</p><p className="caption">{detail.market} &#183; sumber diperiksa {detail.reviewed_on}. Cocokkan dengan kemasanmu.</p>{!detail.eligible && <p className="notice">Komposisi lengkap produk ini belum selesai diperiksa. Produk belum dapat ditambahkan.</p>}<div className="dialog-actions">{detail.source_url && <a href={detail.source_url} target="_blank" rel="noreferrer">Buka sumber komposisi</a>}<button className="primary" disabled={!detail.eligible || selected.length >= 3 || selected.some(p => p.id === detail.id)} onClick={() => add(detail)}>{selected.some(p => p.id === detail.id) ? 'Sudah dipilih' : 'Tambahkan ke pilihan'}</button></div></Dialog>}
  </>;
}
