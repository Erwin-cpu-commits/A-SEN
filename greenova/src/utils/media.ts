import type { ImagePayload } from '../types';

export function getLocalDayKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysBetweenLocalKeys(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (24 * 60 * 60 * 1000));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Matches whole words or phrases using word boundaries so keywords like
 * "eco", "dal", or "cola" do not falsely match "second", "sandal", or "chocolate".
 */
export function matchWholeKeywords(text: string, keywords: string[]): string[] {
  const normalized = text.toLowerCase();
  return keywords.filter((keyword) => {
    const pattern = new RegExp(`\\b${escapeRegExp(keyword.toLowerCase())}\\b`, 'i');
    return pattern.test(normalized);
  });
}

function canvasToJpegPayload(
  source: HTMLImageElement | HTMLVideoElement,
  width: number,
  height: number,
  maxDimension: number,
  quality: number
): ImagePayload {
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image canvas.');
  }
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.split(',')[1] ?? '';
  if (!base64) {
    throw new Error('Failed to encode image.');
  }
  return { data: base64, mimeType: 'image/jpeg' };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image format.'));
    img.src = src;
  });
}

/**
 * Normalizes any uploaded image (including large phone photos or HEIC when supported
 * by the browser) to a clean JPEG/PNG/WebP/GIF payload <= 1024px wide.
 */
export async function prepareImageFile(file: File): Promise<{
  payload: ImagePayload;
  previewUrl: string;
}> {
  const dataUrl = await readFileAsDataUrl(file);
  const lowerMime = (file.type || '').toLowerCase();
  const isNativeSupported =
    lowerMime === 'image/jpeg' ||
    lowerMime === 'image/png' ||
    lowerMime === 'image/webp' ||
    lowerMime === 'image/gif';

  try {
    const img = await loadImage(dataUrl);
    const payload = canvasToJpegPayload(img, img.naturalWidth, img.naturalHeight, 1024, 0.82);
    return { payload, previewUrl: `data:${payload.mimeType};base64,${payload.data}` };
  } catch {
    if (isNativeSupported) {
      const base64 = dataUrl.split(',')[1] ?? '';
      if (!base64) {
        throw new Error('Image data is empty.');
      }
      return { payload: { data: base64, mimeType: lowerMime }, previewUrl: dataUrl };
    }
    throw new Error(
      'This image format could not be processed. Please upload a JPEG, PNG, or WebP photo.'
    );
  }
}

/**
 * Extracts 3 evenly distributed frames (15%, 50%, 85%) from a video regardless of
 * its length, avoiding the fixed 4000ms bug on short disposal clips.
 */
export async function extractVideoFrames(file: File): Promise<{
  frames: ImagePayload[];
  durationSec: number;
}> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('webkit-playsinline', 'true');
    video.preload = 'auto';
    video.src = url;
    video.load();

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error('Video loading timed out.')),
        10000
      );
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Could not read the selected video file.'));
      };
    });

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if (duration <= 0) {
      throw new Error('Video duration could not be determined.');
    }

    const ratios = duration < 1.2 ? [0.2, 0.5, 0.8] : [0.15, 0.5, 0.85];
    const timestamps = ratios.map((r) =>
      Math.max(0.05, Math.min(duration - 0.05, duration * r))
    );

    const frames: ImagePayload[] = [];
    for (const time of timestamps) {
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(
          () => reject(new Error('Timed out reading video frame.')),
          8000
        );
        const onSeeked = () => {
          window.clearTimeout(timeout);
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        video.currentTime = time;
      });
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        frames.push(
          canvasToJpegPayload(video, video.videoWidth, video.videoHeight, 640, 0.72)
        );
      }
    }

    if (frames.length === 0) {
      throw new Error('No readable frames were found in this video.');
    }

    return { frames, durationSec: duration };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function generateFourDigitCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function generateVoucherCode(prefix = 'GNV'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i++) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${part}`;
}
