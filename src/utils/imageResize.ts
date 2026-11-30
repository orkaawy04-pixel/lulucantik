/**
 * Compresses and resizes an image File/Blob or HTMLVideoElement frame
 * in the browser using <canvas> so the longest side is at most maxDimension (1024px)
 * and exports JPEG quality 0.8 for fast mobile upload to Gemini Vision.
 */
export async function resizeImageToJpegBase64(
  source: File | Blob | HTMLVideoElement,
  maxDimension = 1024,
  quality = 0.8
): Promise<{ base64: string; dataUrl: string; mimeType: string }> {
  let width = 0;
  let height = 0;
  let drawSource: CanvasImageSource;

  if (source instanceof HTMLVideoElement) {
    width = source.videoWidth || 1280;
    height = source.videoHeight || 720;
    drawSource = source;
  } else {
    const img = await loadImageFromBlob(source);
    width = img.naturalWidth || img.width;
    height = img.naturalHeight || img.height;
    drawSource = img;
  }

  const longest = Math.max(width, height);
  const scale = longest > maxDimension ? maxDimension / longest : 1;
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung canvas 2D untuk memproses foto.');
  }
  ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
  return { base64, dataUrl, mimeType: 'image/jpeg' };
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal membaca file gambar.'));
    };
    img.src = url;
  });
}
