/**
 * Photo proof checks that run on the phone (overhaul stage 1, faster + sharper in stage 4, 2026-12-06).
 *
 * 1. Fresh: the photo file must be from the last 15 minutes (taking one with the camera always is).
 * 2. Real: not a blank, black or covered-lens picture (it needs some detail), and not a heavy blur.
 * 3. New: its fingerprint (a tiny 9×8 "difference hash") must not match a photo already used as
 *    proof, so one picture of a clean desk can't be used every day.
 *
 * Speed: the photo is decoded once and drawn once onto a small canvas (≤ 512 px); every check reads
 * that small canvas, never the 12-megapixel original, so even old phones answer in well under a second.
 *
 * What is *in* the picture is checked by image AI on the server (lib/photoAi.ts, functions/photoAi.js),
 * using the small JPEG this returns. A small thumbnail is kept in this phone's IndexedDB.
 */
import { PHOTO_MAX_AGE_MS, photoUsedBefore } from './verify';
import { now } from './clock';
import { L } from './lang';

export interface PhotoResult {
  hash: string;
  thumb: string;
  /** ~512 px JPEG (base64, no data: prefix) for the AI check. */
  ai: string;
  takenAt: number;
}

export type PhotoProblem = 'not-image' | 'old' | 'blank' | 'blurry' | 'reused' | 'broken';

export function photoProblemText(p: PhotoProblem): string {
  switch (p) {
    case 'not-image':
      return L('That isn’t a photo. Try again with the camera.', 'Tai ne nuotrauka. Bandyk dar kartą su kamera.');
    case 'old':
      return L('That photo is too old. Take a new one now.', 'Ši nuotrauka per sena. Nufotografuok dabar.');
    case 'blank':
      return L('That photo is too dark or empty. Take one that shows the result.', 'Nuotrauka per tamsi arba tuščia. Nufotografuok taip, kad matytųsi rezultatas.');
    case 'blurry':
      return L('That photo is too blurry. Hold still and try again.', 'Nuotrauka per daug neryški. Palaikyk telefoną ramiai ir bandyk dar kartą.');
    case 'reused':
      return L('You’ve used this photo before. Take a new one.', 'Šią nuotrauką jau naudojai. Nufotografuok naują.');
    default:
      return L('Couldn’t read that photo. Try again.', 'Nepavyko perskaityti nuotraukos. Bandyk dar kartą.');
  }
}

/** Difference hash of a 9×8 greyscale grid: 64 bits as 16 hex chars. Pure, so it's tested. */
export function dHash(grey: ArrayLike<number>): string {
  let out = '';
  for (let y = 0; y < 8; y++) {
    let nib = 0;
    for (let x = 0; x < 8; x++) {
      const bit = grey[y * 9 + x] > grey[y * 9 + x + 1] ? 1 : 0;
      nib = (nib << 1) | bit;
      if (x === 3 || x === 7) {
        out += nib.toString(16);
        nib = 0;
      }
    }
  }
  return out;
}

/** Standard deviation of brightness (0–255). A blank wall is ~3, a real room 30+. */
export function detail(grey: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < grey.length; i++) sum += grey[i];
  const mean = sum / grey.length;
  let v = 0;
  for (let i = 0; i < grey.length; i++) v += (grey[i] - mean) ** 2;
  return Math.sqrt(v / grey.length);
}

/**
 * Sharpness: variance of the Laplacian (edge strength) on a w×h greyscale grid. A sharp phone photo
 * at 128 px scores in the hundreds; only a heavy blur drops below BLUR_LIMIT. Pure, so it's tested.
 */
export function sharpness(grey: ArrayLike<number>, w: number, h: number): number {
  let sum = 0;
  let sq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = grey[i - 1] + grey[i + 1] + grey[i - w] + grey[i + w] - 4 * grey[i];
      sum += lap;
      sq += lap * lap;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}

/** Generous on purpose: only clearly smeared photos fail. */
export const BLUR_LIMIT = 18;

function greyOf(img: CanvasImageSource, w: number, h: number): Float32Array {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  return g;
}

function scaled(img: CanvasImageSource, iw: number, ih: number, max: number): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(iw, ih));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(iw * k));
  c.height = Math.max(1, Math.round(ih * k));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Runs all phone checks. Resolves with the fingerprint, thumbnail and AI copy, or rejects with a PhotoProblem. */
export async function checkPhoto(file: File, history: string[] | undefined): Promise<PhotoResult> {
  if (!file.type.startsWith('image/')) throw 'not-image' as PhotoProblem;
  const takenAt = file.lastModified || now();
  if (now() - takenAt > PHOTO_MAX_AGE_MS) throw 'old' as PhotoProblem;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw 'broken' as PhotoProblem;
  }
  let small: HTMLCanvasElement;
  try {
    // The only time the full-size photo is touched: one draw onto a small canvas.
    small = scaled(bmp, bmp.width, bmp.height, 512);
  } finally {
    bmp.close();
  }
  if (detail(greyOf(small, 48, 48)) < 12) throw 'blank' as PhotoProblem;
  const sw = 128;
  const sh = Math.max(16, Math.round((128 * small.height) / small.width));
  if (sharpness(greyOf(small, sw, sh), sw, sh) < BLUR_LIMIT) throw 'blurry' as PhotoProblem;
  const hash = dHash(greyOf(small, 9, 8));
  if (photoUsedBefore(hash, history)) throw 'reused' as PhotoProblem;
  const thumb = scaled(small, small.width, small.height, 360).toDataURL('image/jpeg', 0.7);
  const ai = small.toDataURL('image/jpeg', 0.75).split(',')[1] ?? '';
  return { hash, thumb, ai, takenAt };
}

// ---------- Thumbnails (IndexedDB, this phone only) ----------

const DB = 'squzo-proofs';
const STORE = 'photos';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function saveThumb(key: string, dataUrl: string): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(dataUrl, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  } catch {
    // Private mode or storage full: the proof still counts, there's just no picture to look back at.
  }
}

export async function loadThumb(key: string): Promise<string | null> {
  try {
    const db = await open();
    const v = await new Promise<string | null>((res) => {
      const r = db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => res(typeof r.result === 'string' ? r.result : null);
      r.onerror = () => res(null);
    });
    db.close();
    return v;
  } catch {
    return null;
  }
}
