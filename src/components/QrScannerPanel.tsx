import jsQR from 'jsqr';
import { Camera, ImageUp, KeyRound, StopCircle, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type { ShopUser } from '../types/exchange';

interface QrScannerPanelProps {
  onSuccess: (user: ShopUser) => void;
}

export function QrScannerPanel({ onSuccess }: QrScannerPanelProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const [manualKey, setManualKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const submitQrKey = useCallback(
    async (rawKey: string) => {
      const cleaned = rawKey.trim();
      if (!cleaned) {
        setError('Veuillez scanner ou saisir une clé QR valide.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const res = await ApiService.qrLogin(cleaned);
        stopCamera();
        onSuccess(res.user);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [onSuccess, stopCamera]
  );

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (decoded?.data) {
          stopCamera();
          void submitQrKey(decoded.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [stopCamera, submitQrKey]);

  const handleStartCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("La caméra n'est pas disponible sur cet appareil. Importez l'image QR ou collez la clé.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          rafRef.current = requestAnimationFrame(scanFrame);
        }
      });
    } catch {
      setError("Accès caméra refusé ou indisponible. Vous pouvez importer l'image PNG du QR code.");
      stopCamera();
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current ?? document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setError("Impossible d'analyser l'image.");
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (!decoded?.data) {
          setError('Aucun code QR valide détecté dans cette image.');
          return;
        }
        void submitQrKey(decoded.data);
      };
      img.onerror = () => setError('Format image invalide.');
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQrKey(manualKey);
  };

  return (
    <div className="space-y-4">
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Zone Caméra / Import Image */}
      {cameraActive ? (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 aspect-video">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-40 h-40 rounded-xl border-2 border-[#1EA8E7]/90 shadow-[0_0_0_999px_rgba(15,23,42,0.35)]" />
            </div>
          </div>
          <button
            type="button"
            onClick={stopCamera}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <StopCircle className="w-4 h-4 text-rose-500" />
            Arrêter la caméra
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleStartCamera}
            disabled={busy}
            className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#1EA8E7] hover:bg-[#EBF6FD]/50 dark:hover:bg-sky-950/20 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Camera className="w-5 h-5 text-[#1EA8E7]" />
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              Scanner via caméra
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Webcam en direct
            </span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#1EA8E7] hover:bg-[#EBF6FD]/50 dark:hover:bg-sky-950/20 transition-colors cursor-pointer disabled:opacity-50"
          >
            <ImageUp className="w-5 h-5 text-[#1EA8E7]" />
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              Importer image QR
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Fichier PNG / JPG
            </span>
          </button>
        </div>
      )}

      {/* Saisie ou collage manuel de la clé */}
      <form onSubmit={handleManualSubmit} className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
        <label
          htmlFor="qr-key-manual"
          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          Ou coller la clé d'activation QR
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="qr-key-manual"
              type="text"
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="CFKEY-..."
              className="w-full h-10 pl-8 pr-3 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !manualKey.trim()}
            className="px-4 h-10 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Vérification...' : 'Activer'}
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: ShopUser) => void;
}

export function QrScannerModal({ open, onClose, onSuccess }: QrScannerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Connexion par Clé QR"
    >
      <div
        className="w-full max-w-md acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Scanner une Clé QR Opérateur
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Première connexion ou changement de poste avec les permissions attribuées.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <QrScannerPanel
          onSuccess={(user) => {
            onSuccess(user);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
