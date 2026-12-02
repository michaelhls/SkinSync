import { useEffect, useRef, useState } from 'react';

export function CameraCapture({ onCapture, onGallery }: { onCapture: (file: File) => void; onGallery: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [attempt, setAttempt] = useState(0), [ready, setReady] = useState(false);
  const [error, setError] = useState(''), [capturing, setCapturing] = useState(false);
  const active = useRef(false);

  useEffect(() => {
    let disposed = false;
    active.current = true; setReady(false); setError('');
    function stop() {
      stream.current?.getTracks().forEach(track => track.stop());
      stream.current = null;
      if (video.current) video.current.srcObject = null;
    }
    async function start() {
      try {
        if (!window.isSecureContext) throw new Error('Buka situs melalui HTTPS agar kamera dapat digunakan.');
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Preview kamera tidak tersedia di browser ini. Pilih foto dari galeri.');
        let media: MediaStream;
        try {
          media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        } catch (e) {
          if (!(e instanceof DOMException) || !['OverconstrainedError', 'NotFoundError'].includes(e.name)) throw e;
          media = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        }
        if (disposed) { media.getTracks().forEach(track => track.stop()); return; }
        stream.current = media;
        const element = video.current;
        if (!element) { stop(); return; }
        element.srcObject = media;
        await element.play();
        media.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (!disposed) { setReady(false); setError('Kamera terputus. Tekan Coba kamera lagi.'); }
        }));
      } catch (e) {
        if (disposed) return;
        stop();
        const name = e instanceof DOMException ? e.name : '';
        setError(name === 'NotAllowedError' ? 'Izin kamera belum diberikan. Izinkan kamera pada pengaturan situs, lalu coba lagi. Kamu juga bisa memilih foto dari galeri.'
          : name === 'NotReadableError' ? 'Kamera sedang dipakai aplikasi lain atau belum dapat dibuka. Tutup aplikasi kamera lain, lalu coba lagi.'
          : name === 'NotFoundError' ? 'Kamera tidak ditemukan. Hubungkan webcam atau pilih foto dari galeri.'
          : e instanceof Error ? e.message : 'Kamera belum dapat dibuka. Pilih foto dari galeri.');
      }
    }
    function pause() {
      if (document.visibilityState === 'hidden') {
        disposed = true; active.current = false; stop(); setReady(false);
        setError('Kamera dijeda. Tekan Coba kamera lagi untuk melanjutkan.');
      }
    }
    void start();
    document.addEventListener('visibilitychange', pause);
    return () => { disposed = true; active.current = false; stop(); document.removeEventListener('visibilitychange', pause); };
  }, [facing, attempt]);

  async function capture() {
    const element = video.current;
    if (!element || !ready || capturing || !element.videoWidth || !element.videoHeight) return;
    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 2560 / Math.max(element.videoWidth, element.videoHeight));
      canvas.width = Math.round(element.videoWidth * scale); canvas.height = Math.round(element.videoHeight * scale);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Foto belum dapat dibuat. Pilih foto dari galeri.');
      context.drawImage(element, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!active.current) return;
      if (!blob) throw new Error('Foto gagal diambil. Silakan coba lagi.');
      onCapture(new File([blob], 'komposisi-produk.jpg', { type: 'image/jpeg' }));
    } catch (e) { if (active.current) setError(e instanceof Error ? e.message : 'Foto gagal diambil.'); }
    finally { if (active.current) setCapturing(false); }
  }

  return <div className="camera-capture">
    <div className="camera-preview"><video ref={video} autoPlay muted playsInline aria-label="Preview kamera untuk foto komposisi" onCanPlay={() => { if (active.current) setReady(true); }} /><button type="button" className="camera-switch" aria-label="Ganti kamera" title="Ganti kamera" disabled={!ready || capturing || !!error} onClick={() => { setReady(false); setFacing(value => value === 'environment' ? 'user' : 'environment'); }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7.5 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3.5z"/><path d="M8 11h8l-2-2M16 16H8l2 2"/></svg></button>{!ready && !error && <p role="status">Menyiapkan kamera… Izinkan akses kamera jika diminta.</p>}</div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="camera-actions">
      <button type="button" className="primary" disabled={!ready || capturing} onClick={() => void capture()}>{capturing ? 'Mengambil foto…' : 'Ambil foto'}</button>
      <button type="button" className="secondary" disabled={capturing} onClick={onGallery}>Pilih dari galeri</button>
      {error && <button type="button" className="secondary" onClick={() => setAttempt(n => n + 1)}>Coba kamera lagi</button>}
    </div>
  </div>;
}
