import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const SYSTEM_PROMPT =
  'Kamu pembaca plat nomor kendaraan Indonesia. Baca plat nomor utama pada gambar. Format Indonesia: 1-2 huruf (kode wilayah), 1-4 angka, 0-3 huruf. Abaikan masa berlaku (angka kecil di bawah plat). Jika ada beberapa kendaraan, pilih yang paling dekat/besar. Jangan menebak: jika tidak terbaca, kembalikan plat_nomor kosong.';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.post('/api/scan-plate', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi di server AI Studio.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const body = req.body as {
      imageBase64?: unknown;
      mimeType?: unknown;
    };

    if (
      typeof body?.imageBase64 !== 'string' ||
      !body.imageBase64.trim()
    ) {
      res.status(400).json({
        error: 'Data gambar base64 tidak ditemukan.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const mimeType =
      typeof body.mimeType === 'string' &&
      ALLOWED_MIME_TYPES.has(body.mimeType.toLowerCase())
        ? body.mimeType.toLowerCase()
        : 'image/jpeg';

    // Strip optional data URI prefix if sent
    const cleanedBase64 = body.imageBase64.replace(
      /^data:image\/[a-zA-Z+]+;base64,/,
      ''
    );

    // Basic size guard (~5MB base64)
    if (cleanedBase64.length > 7_000_000) {
      res.status(413).json({
        error: 'Ukuran gambar terlalu besar.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 11500);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanedBase64,
              },
            },
            {
              text: 'Ekstrak informasi plat nomor dan jenis kendaraan dari foto ini.',
            },
          ],
        },
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          abortSignal: controller.signal,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              plat_nomor: {
                type: Type.STRING,
                description:
                  'Plat nomor kendaraan tanpa masa berlaku, misal L 1234 AB atau kosong jika tidak terbaca.',
              },
              keyakinan: {
                type: Type.NUMBER,
                description: 'Tingkat keyakinan pembacaan dari 0 sampai 1.',
              },
              jenis_kendaraan: {
                type: Type.STRING,
                description:
                  'Salah satu dari: Motor, Mobil, SUV, Tidak diketahui.',
              },
              merek_model: {
                type: Type.STRING,
                description:
                  'Merek dan model kendaraan jika terlihat, misal Toyota Avanza atau kosong.',
              },
            },
            required: [
              'plat_nomor',
              'keyakinan',
              'jenis_kendaraan',
              'merek_model',
            ],
          },
        },
      });

      clearTimeout(timeout);

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini tidak mengembalikan hasil pembacaan.',
          code: 'EMPTY_RESPONSE',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        plat_nomor?: string;
        keyakinan?: number;
        jenis_kendaraan?: string;
        merek_model?: string;
      };

      const validTypes = new Set(['Motor', 'Mobil', 'SUV', 'Tidak diketahui']);
      const jenis =
        typeof parsed.jenis_kendaraan === 'string' &&
        validTypes.has(parsed.jenis_kendaraan)
          ? parsed.jenis_kendaraan
          : 'Tidak diketahui';

      res.json({
        plat_nomor: typeof parsed.plat_nomor === 'string' ? parsed.plat_nomor : '',
        keyakinan:
          typeof parsed.keyakinan === 'number' && Number.isFinite(parsed.keyakinan)
            ? Math.min(1, Math.max(0, parsed.keyakinan))
            : 0,
        jenis_kendaraan: jenis,
        merek_model:
          typeof parsed.merek_model === 'string' ? parsed.merek_model : '',
      });
    } catch (err: unknown) {
      clearTimeout(timeout);
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.message.toLowerCase().includes('abort'));
      if (isAbort) {
        res.status(504).json({
          error: 'Waktu pembacaan plat habis (>12 detik). Silakan ketik manual.',
          code: 'TIMEOUT',
        });
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memindai gambar plat nomor.';
      res.status(500).json({
        error: message,
        code: 'SCAN_FAILED',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WashPlate server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
