import { flushSync } from 'react-dom';
import { CameraCapture } from './CameraCapture';
import { useEffect, useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import type { Product } from './types';
import { extractComposition, parseActives, validateComposition, validatePhoto } from './validation';
import { message } from './api';

export function Scanner({ onAdd, full }: { onAdd: (p: Product) => void; full: boolean }) {
  const [photo, setPhoto] = useState(''), [text, setText] = useState(''), [name, setName] = useState(''), [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(''), [error, setError] = useState('');
  const worker = useRef<Awaited<ReturnType<typeof createWorker>> | null>(null), generation = useRef(0), input = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(true);
  const nativeCamera = useRef<HTMLInputElement>(null);
  const actives = parseActives(text);
  const compositionError = text ? validateComposition(text) : null;
  useEffect(() => () => { generation.current++; void worker.current?.terminate(); }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  async function scan(file: File | undefined) {
    if (!file) return;
    setError(''); const invalid = validatePhoto(file); if (invalid) { setError(invalid); return; }
    setCameraOpen(false);
    setPhoto(URL.createObjectURL(file)); setText(''); setConfirmed(false); setName(''); setBusy(true); setProgress('Menyiapkan pembacaan label…');
    const run = ++generation.current;
    let current: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      current = await createWorker('eng', 1, { logger: m => { if (run === generation.current) setProgress(m.status === 'recognizing text' ? `Membaca label ${Math.round(m.progress * 100)}%` : 'Menyiapkan pembacaan label…'); } });
      if (run !== generation.current) { await current.terminate(); return; } worker.current = current;
      const { data } = await current.recognize(file);
      if (run !== generation.current) return;
      if (data.confidence < 40 || (data.text.match(/[a-z]/gi) || []).length < 30 || data.text.trim().split(/\s+/).length < 5) throw new Error('Komposisi belum terbaca cukup jelas. Foto ulang daftar bahan dengan cahaya terang dan fokus yang tajam.');
      const composition = extractComposition(data.text);
      const invalidComposition = validateComposition(composition);
      if (invalidComposition) throw new Error(invalidComposition);
      setText(composition); setName('Produk hasil pindai');
    } catch (e) { if (run === generation.current) setError(message(e)); }
    finally { if (current) await current.terminate(); if (run === generation.current) { worker.current = null; setBusy(false); setProgress(''); } }
  }
  function cancel() { generation.current++; void worker.current?.terminate(); worker.current = null; setBusy(false); setProgress(''); setError('Pemindaian dibatalkan. Pilih foto untuk mencoba lagi.'); }
  return <div className="scan-layout"><section className="panel scan-panel"><h2>Foto daftar bahan</h2><p>Ambil bagian komposisi, bukan sisi depan kemasan. Pastikan seluruh tulisan masuk dalam foto.</p>
    <div className="upload-area">
      {cameraOpen ? <CameraCapture onCapture={file => void scan(file)} onClose={() => setCameraOpen(false)} /> : photo ? <img src={photo} alt="Foto label yang akan diperiksa" width="480" height="300" /> : <div className="upload-empty"><strong>Arahkan kamera ke daftar komposisi</strong><span>Pastikan tulisan cukup terang dan tidak buram.</span></div>}
      <div className="camera-actions">
        {!cameraOpen && <button type="button" className="primary" disabled={busy} onClick={() => { setError(''); setCameraOpen(true); }}>{photo ? 'Foto ulang' : 'Buka kamera'}</button>}
        <button type="button" className="secondary" disabled={busy} onClick={() => { flushSync(() => setCameraOpen(false)); nativeCamera.current?.click(); }}>Kamera bawaan</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => { flushSync(() => setCameraOpen(false)); input.current?.click(); }}>Pilih dari galeri</button>
      </div>
      <input ref={input} hidden id="label-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { void scan(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={nativeCamera} hidden type="file" accept="image/*" capture="environment" disabled={busy} onChange={e => { void scan(e.target.files?.[0]); e.target.value = ''; }} />
      <p className="caption">Foto galeri: JPG, PNG, atau WebP · maksimal 8 MB.</p>
    </div>
    <p className="caption">Foto diproses di perangkatmu dan tidak diunggah. Pembacaan pertama perlu mengunduh alat OCR. Teks yang kamu konfirmasi dikirim untuk analisis.</p>
    {busy && <div className="processing" role="status"><span>{progress}</span><button className="text-button" onClick={cancel}>Batalkan</button></div>}
    {error && <p className="error" role="alert">{error}</p>}
    {error && !busy && photo && <button className="secondary" onClick={() => input.current?.click()}>Unggah ulang foto</button>}
  </section><section className="panel correction"><span className="eyebrow">Pemeriksaan wajib</span><h2>Periksa hasil pindai</h2><p>Pembacaan bisa keliru. Cocokkan setiap bahan dengan kemasan sebelum melanjutkan.</p>
      {!text ? <div className="quiet-empty"><strong>{busy ? 'Label sedang dibaca' : 'Belum ada teks untuk diperiksa'}</strong><p>Hasil pembacaan akan muncul di sini setelah foto berhasil diproses.</p></div> : <form onSubmit={e => { e.preventDefault(); if (!confirmed || compositionError || text.trim().length < 10 || !name.trim() || full) return; onAdd({ id: `scan-${crypto.randomUUID()}`, name: name.trim(), inci: text.trim(), confirmed: true, origin: 'scan' }); setText(''); setPhoto(''); setConfirmed(false); }}>
        <label htmlFor="scan-inci">Daftar bahan</label><textarea id="scan-inci" value={text} minLength={10} maxLength={12000} required rows={10} aria-invalid={!!compositionError} aria-describedby={compositionError ? 'composition-error' : undefined} onChange={e => { setText(e.target.value); setConfirmed(false); }} />
        {compositionError && <p id="composition-error" className="error" role="alert">{compositionError}</p>}
        <div className="scan-actives"><h3>Bahan aktif yang dikenali</h3>{actives.length ? <ul>{actives.map(active => <li key={active}>{active}</li>)}</ul> : <p>Belum ada bahan aktif yang dikenali dalam cakupan pemindai.</p>}</div>
        <label className="checkbox-label"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>Saya sudah mencocokkan dan mengoreksi komposisi sesuai label.</span></label>
        <button className="primary full" disabled={!confirmed || !!compositionError || full || text.trim().length < 10 || !name.trim()}>Konfirmasi dan lanjut ke daftar produk</button>{full && <p className="caption">Daftar produk penuh. Hapus satu produk terlebih dahulu.</p>}
      </form>}</section></div>;
}
