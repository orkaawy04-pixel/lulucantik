import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, X } from 'lucide-react';
import { resizeImageToJpegBase64 } from '../utils/imageResize';

interface LiveCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (captured: { base64: string; dataUrl: string; mimeType: string }) => void;
}

export function LiveCameraModal({
  isOpen,
  onClose,
  onCapture,
}: LiveCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    setErrorMsg('');
    setStarting(true);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Browser tidak mendukung akses kamera langsung. Gunakan tombol Scan Plat (pilih file/kamera).');
      setStarting(false);
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setStarting(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setStarting(false);
        setErrorMsg(
          err instanceof Error
            ? `Kamera tidak dapat diakses (${err.message}). Gunakan tombol Scan Plat atau ketik manual.`
            : 'Kamera tidak tersedia.'
        );
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSnap = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    try {
      const result = await resizeImageToJpegBase64(video, 1024, 0.8);
      onCapture(result);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengambil gambar dari kamera.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-camera-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 text-white">
          <h2 id="live-camera-title" className="text-sm font-bold">
            Kamera Langsung — Arahkan ke Plat Nomor
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kamera"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative bg-black aspect-video flex items-center justify-center overflow-hidden">
          {errorMsg ? (
            <div className="p-6 text-center text-sm text-rose-300">{errorMsg}</div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Plate Guide Overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-3/4 max-w-[300px] h-24 rounded-xl border-2 border-dashed border-cyan-400 bg-cyan-500/10 flex items-end justify-center pb-1.5">
                  <span className="text-[11px] font-semibold text-cyan-200 bg-slate-900/75 px-2 py-0.5 rounded">
                    Posisikan plat di dalam kotak
                  </span>
                </div>
              </div>
              {starting && (
                <div className="absolute inset-0 bg-slate-900/70 flex items-center justify-center gap-2 text-white text-sm">
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Menyalakan kamera...</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-4 flex items-center justify-end gap-2.5 bg-slate-900 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl border border-slate-700 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            Tutup
          </button>
          {!errorMsg && (
            <button
              type="button"
              disabled={starting}
              onClick={handleSnap}
              className="min-h-[48px] inline-flex items-center gap-2 px-5 rounded-xl bg-cyan-600 text-white text-sm font-bold hover:bg-cyan-500 disabled:opacity-50"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Ambil Foto & Scan</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
