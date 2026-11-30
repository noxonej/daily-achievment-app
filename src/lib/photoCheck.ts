/**
 * Photo proof checks that run on the phone (overhaul stage 1). Nothing is uploaded.
 *
 * 1. Fresh: the photo file must be from the last few hours (taking one with the camera always is).
 * 2. Real: not a blank, black or covered-lens picture (it needs some detail).
 * 3. New: its fingerprint (a tiny 9×8 "difference hash") must not match a photo already used as
 *    proof, so one picture of a clean desk can't be used every day.
 *
 * A small thumbnail is kept in this phone's IndexedDB so you can look back at your proof photos.
 *
 * Honest limit: the phone can't tell *what* is in the picture. Checking that a photo really shows a
 * clean room would need an image AI on a server (it costs money per photo).
 */
import { PHOTO_MAX_AGE_MS, photoUsedBefore } from './verify';
import { now } from './clock';

export interface PhotoResult {
  hash: string;
  thumb: string;
  takenAt: number;
}

export type PhotoProblem = 'not-image' | 'old' | 'blank' | 'reused' | 'broken';

export const PHOTO_PROBLEM_TEXT: Record<PhotoProblem, string> = {
  'not-image': 'That isn’t a photo. Try again with the camera.',
  old: 'That photo is too old. Take a new one now.',
  blank: 'That photo is too dark or empty. Take one that shows the result.',
  reused: 'You’ve used this photo before. Take a new one.',
  broken: 'Couldn’t read that photo. Try again.',
};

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

/** Runs all checks. Resolves with the fingerprint + thumbnail, or rejects with a PhotoProblem. */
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
  try {
    if (detail(greyOf(bmp, 48, 48)) < 12) throw 'blank' as PhotoProblem;
    const hash = dHash(greyOf(bmp, 9, 8));
    if (photoUsedBefore(hash, history)) throw 'reused' as PhotoProblem;
    const k = Math.min(1, 360 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k));
    c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return { hash, thumb: c.toDataURL('image/jpeg', 0.7), takenAt };
  } finally {
    bmp.close();
  }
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
