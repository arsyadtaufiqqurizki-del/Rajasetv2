import { supabase } from './supabase';
import { en as copy } from '../i18n/en';

export const ASSET_IMAGE_BUCKET = 'asset-images';
export const SIGNED_URL_TTL_SECONDS = 60 * 60;
export const MAX_SOURCE_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 1600;
export const DELETE_BATCH_SIZE = 100;

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const SIGNED_URL_REFRESH_MARGIN_MS = 60 * 1000;

type CacheEntry = { url: string; expiresAt: number };
const signedUrlCache = new Map<string, CacheEntry>();

export function toAssetImageError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return copy.assetImage.uploadFailed;
}

/** Returns an English error message, or null when the file is acceptable. */
export function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) return copy.assetImage.invalidType;
  if (file.size === 0) return copy.assetImage.emptyFile;
  if (file.size > MAX_SOURCE_IMAGE_BYTES) return copy.assetImage.tooLarge;
  return null;
}

function replaceExtension(fileName: string, extension: string): string {
  const base = fileName.replace(/\.[^./\\]+$/, '') || 'asset-photo';
  return `${base}.${extension}`;
}

/**
 * Downscales to MAX_IMAGE_DIMENSION on the long edge and re-encodes as JPEG 0.82.
 * Falls back to the original file when the browser cannot decode it (for example
 * HEIC on a desktop browser) so the upload can still be attempted.
 */
export async function compressImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    return file;
  }

  // PNG transparency is flattened onto white before JPEG encoding.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) return file;

  return new File([blob], replaceExtension(file.name, 'jpg'), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

function randomSegment(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Uploads a compressed photo and returns the object path stored in assets.image_path. */
export async function uploadAssetImage(assetId: string, file: File): Promise<string> {
  const compressed = await compressImage(file);
  const path = `${assetId}/${Date.now()}-${randomSegment()}.jpg`;

  const { error } = await supabase.storage
    .from(ASSET_IMAGE_BUCKET)
    .upload(path, compressed, {
      contentType: 'image/jpeg',
      cacheControl: String(SIGNED_URL_TTL_SECONDS),
      upsert: false,
    });

  if (error) throw error;
  return path;
}

/** Best-effort removal. Storage errors are intentionally swallowed. */
export async function deleteAssetImages(paths: string[]): Promise<void> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  for (let i = 0; i < unique.length; i += DELETE_BATCH_SIZE) {
    try {
      await supabase.storage.from(ASSET_IMAGE_BUCKET).remove(unique.slice(i, i + DELETE_BATCH_SIZE));
    } catch {
      // A failed cleanup leaves an orphan object; the asset row is already gone.
    }
  }
  invalidateAssetImageCache(paths);
}

export async function deleteAssetImage(path: string): Promise<void> {
  await deleteAssetImages([path]);
}

/**
 * Returns a signed URL for a private object, caching it in memory until shortly
 * before it expires. Returns null when the object cannot be signed (missing file
 * or storage error).
 */
export async function getSignedAssetImageUrl(path: string): Promise<string | null> {
  if (!path) return null;

  const now = Date.now();
  const cached = signedUrlCache.get(path);
  if (cached && cached.expiresAt - now > SIGNED_URL_REFRESH_MARGIN_MS) return cached.url;

  try {
    const { data, error } = await supabase.storage
      .from(ASSET_IMAGE_BUCKET)
      .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

    if (error || !data?.signedUrl) {
      signedUrlCache.delete(path);
      return null;
    }

    signedUrlCache.set(path, {
      url: data.signedUrl,
      expiresAt: now + SIGNED_URL_TTL_SECONDS * 1000,
    });
    return data.signedUrl;
  } catch {
    signedUrlCache.delete(path);
    return null;
  }
}

/** Call with one path, many paths, or no argument (clears everything). */
export function invalidateAssetImageCache(path?: string | string[]): void {
  if (path === undefined) {
    signedUrlCache.clear();
    return;
  }
  const paths = Array.isArray(path) ? path : [path];
  for (const entry of paths) signedUrlCache.delete(entry);
}
