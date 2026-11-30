import type {
  GeminiPlateScanResult,
  SheetActionPayload,
  SheetApiResponse,
} from '../types/washplate';

export const DEFAULT_API_URL = 'PASTE_URL_APPS_SCRIPT_KAMU_DISINI';
export const DEFAULT_LOYALTI_TARGET = 10;

export const STORAGE_KEYS = {
  API_URL: 'washplate_api_url_v1',
  LOYALTI_TARGET: 'washplate_loyalti_target_v1',
  DEMO_STATE: 'washplate_demo_state_v1',
} as const;

export function isValidApiUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === DEFAULT_API_URL) return false;
  return /^https?:\/\/.+/i.test(trimmed);
}

export function getSavedApiUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.API_URL);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_API_URL;
}

export function saveApiUrl(url: string): string {
  const cleaned = url.trim();
  try {
    if (!cleaned || cleaned === DEFAULT_API_URL) {
      localStorage.removeItem(STORAGE_KEYS.API_URL);
    } else {
      localStorage.setItem(STORAGE_KEYS.API_URL, cleaned);
    }
  } catch {
    // Ignore storage access errors
  }
  return cleaned || DEFAULT_API_URL;
}

export function getSavedLoyaltiTarget(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOYALTI_TARGET);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 2) {
        return Math.round(parsed);
      }
    }
  } catch {
    // Ignore
  }
  return DEFAULT_LOYALTI_TARGET;
}

export function saveLoyaltiTarget(target: number): number {
  const safeTarget = Math.max(2, Math.round(target || DEFAULT_LOYALTI_TARGET));
  try {
    localStorage.setItem(STORAGE_KEYS.LOYALTI_TARGET, String(safeTarget));
  } catch {
    // Ignore
  }
  return safeTarget;
}

export async function fetchSheetData(apiUrl: string): Promise<SheetApiResponse> {
  const response = await fetch(apiUrl, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!response.ok) {
    throw new Error(`Gagal memuat data (${response.status})`);
  }
  const data = (await response.json()) as SheetApiResponse;
  if (data.status === 'error') {
    throw new Error(data.message || 'Gagal memuat data dari Google Sheets.');
  }
  return data;
}

/**
 * POST requests to Google Apps Script MUST use Content-Type: text/plain;charset=utf-8
 * to prevent CORS preflight OPTIONS requests.
 */
export async function postSheetAction(
  apiUrl: string,
  payload: SheetActionPayload
): Promise<SheetApiResponse> {
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });
  if (!response.ok) {
    throw new Error(`Gagal menghubungi server (${response.status})`);
  }
  const data = (await response.json()) as SheetApiResponse;
  if (data.status === 'error') {
    throw new Error(data.message || 'Terjadi kesalahan pada Google Sheets.');
  }
  return data;
}

/**
 * Calls server-side /api/scan-plate endpoint backed by @google/genai
 * with a strict 12-second AbortController timeout.
 */
export async function scanPlateWithGemini(
  imageBase64: string,
  mimeType: string
): Promise<GeminiPlateScanResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch('/api/scan-plate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ imageBase64, mimeType }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    } & Partial<GeminiPlateScanResult>;

    if (!response.ok) {
      throw new Error(
        data.error || `Gagal memindai plat nomor (status ${response.status}).`
      );
    }

    return {
      plat_nomor: typeof data.plat_nomor === 'string' ? data.plat_nomor : '',
      keyakinan: typeof data.keyakinan === 'number' ? data.keyakinan : 0,
      jenis_kendaraan: data.jenis_kendaraan || 'Tidak diketahui',
      merek_model: typeof data.merek_model === 'string' ? data.merek_model : '',
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Scan melebihi batas waktu 12 detik. Silakan ketik plat secara manual.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
