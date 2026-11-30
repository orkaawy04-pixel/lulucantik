import { useEffect, useState } from 'react';
import { Cloud, RotateCcw, Save, X } from 'lucide-react';
import { DEFAULT_API_URL, isValidApiUrl } from '../config/api';

interface ApiSettingsModalProps {
  isOpen: boolean;
  currentApiUrl: string;
  currentLoyaltiTarget: number;
  onClose: () => void;
  onSaveSettings: (url: string, loyaltiTarget: number) => Promise<void>;
  onResetDemoData: () => void;
}

export function ApiSettingsModal({
  isOpen,
  currentApiUrl,
  currentLoyaltiTarget,
  onClose,
  onSaveSettings,
  onResetDemoData,
}: ApiSettingsModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [targetInput, setTargetInput] = useState('10');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setUrlInput(isValidApiUrl(currentApiUrl) ? currentApiUrl : '');
      setTargetInput(String(currentLoyaltiTarget || 10));
      setErrorMsg('');
    }
  }, [isOpen, currentApiUrl, currentLoyaltiTarget]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (trimmed && !/^https?:\/\/.+/i.test(trimmed)) {
      setErrorMsg('URL harus diawali https:// atau http:// (atau kosongkan untuk mode simulasi).');
      return;
    }
    const targetNum = Math.round(Number(targetInput));
    if (Number.isNaN(targetNum) || targetNum < 2 || targetNum > 50) {
      setErrorMsg('Target loyalti harus antara 2 sampai 50 kunjungan.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    try {
      await onSaveSettings(trimmed || DEFAULT_API_URL, targetNum);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyambung ke Google Sheets.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-cyan-600" aria-hidden="true" />
            <h2 id="api-modal-title" className="text-base font-bold text-slate-900">
              Pengaturan API & Target Loyalti
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan API"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="modal-api-url"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              URL Google Apps Script Web App
            </label>
            <input
              id="modal-api-url"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Disimpan di <span className="font-mono">localStorage</span>. Kosongkan URL untuk
              menggunakan data simulasi lokal.
            </p>
          </div>

          <div>
            <label
              htmlFor="modal-loyalti-target"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Target Stempel Gratis Cuci (Default: 10)
            </label>
            <input
              id="modal-loyalti-target"
              type="number"
              min={2}
              max={50}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              Contoh target 10: kunjungan ke-10 gratis (saat stempel sudah mencapai 9).
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                onClose();
              }}
              className="min-h-[48px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Simulasi</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-xl bg-cyan-600 text-white text-sm font-semibold hover:bg-cyan-700 disabled:opacity-60"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'Menyimpan...' : 'Simpan & Sinkron'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
