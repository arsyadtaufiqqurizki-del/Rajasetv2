import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  ASSET_IMAGE_BUCKET,
  MAX_SOURCE_IMAGE_BYTES,
  compressImage,
  deleteAssetImages,
  getSignedAssetImageUrl,
  invalidateAssetImageCache,
  uploadAssetImage,
  validateImageFile,
} from './assetImage';
import { en as copy } from '../i18n/en';

const storage = vi.hoisted(() => ({
  upload: vi.fn(),
  remove: vi.fn(),
  createSignedUrl: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: {
    storage: {
      from: vi.fn(() => storage),
    },
  },
}));

function makeFile(name: string, type: string, bytes = 16): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

beforeEach(() => {
  vi.clearAllMocks();
  invalidateAssetImageCache();
  storage.upload.mockResolvedValue({ error: null });
  storage.remove.mockResolvedValue({ error: null });
  storage.createSignedUrl.mockResolvedValue({
    data: { signedUrl: 'https://example.test/photo.jpg' },
    error: null,
  });
});

describe('validateImageFile', () => {
  it('accepts the three allowed image types', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(validateImageFile(makeFile('photo', type))).toBeNull();
    }
  });

  it('rejects other mime types', () => {
    expect(validateImageFile(makeFile('doc.pdf', 'application/pdf'))).toBe(copy.assetImage.invalidType);
  });

  it('rejects an empty file', () => {
    expect(validateImageFile(makeFile('photo.png', 'image/png', 0))).toBe(copy.assetImage.emptyFile);
  });

  it('rejects a file above the 15 MB source limit', () => {
    const file = makeFile('huge.jpg', 'image/jpeg', 1);
    Object.defineProperty(file, 'size', { value: MAX_SOURCE_IMAGE_BYTES + 1 });

    expect(validateImageFile(file)).toBe(copy.assetImage.tooLarge);
  });
});

describe('compressImage', () => {
  it('returns the original file when the browser cannot decode it', async () => {
    // jsdom has no createImageBitmap, which is exactly the fallback path used for
    // formats the browser cannot decode (e.g. HEIC on desktop).
    const file = makeFile('photo.heic', 'image/heic');

    await expect(compressImage(file)).resolves.toBe(file);
  });
});

describe('uploadAssetImage', () => {
  it('uploads to <assetId>/<timestamp>-<random>.jpg in the private bucket', async () => {
    const path = await uploadAssetImage('asset-1', makeFile('photo.png', 'image/png'));

    expect(path).toMatch(/^asset-1\/\d+-[a-z0-9]+\.jpg$/);
    expect(storage.upload).toHaveBeenCalledWith(
      path,
      expect.any(File),
      expect.objectContaining({ contentType: 'image/jpeg', upsert: false }),
    );
  });

  it('throws when storage rejects the upload', async () => {
    const error = new Error('quota exceeded');
    storage.upload.mockResolvedValueOnce({ error });

    await expect(uploadAssetImage('asset-1', makeFile('photo.png', 'image/png'))).rejects.toBe(error);
  });
});

describe('getSignedAssetImageUrl', () => {
  it('returns null for an empty path without calling storage', async () => {
    await expect(getSignedAssetImageUrl('')).resolves.toBeNull();
    expect(storage.createSignedUrl).not.toHaveBeenCalled();
  });

  it('signs a private object for one hour', async () => {
    await expect(getSignedAssetImageUrl('asset-1/photo.jpg')).resolves.toBe(
      'https://example.test/photo.jpg',
    );
    expect(storage.createSignedUrl).toHaveBeenCalledWith('asset-1/photo.jpg', 3600);
  });

  it('reuses the cached URL until it is invalidated', async () => {
    await getSignedAssetImageUrl('asset-1/photo.jpg');
    await getSignedAssetImageUrl('asset-1/photo.jpg');

    expect(storage.createSignedUrl).toHaveBeenCalledTimes(1);

    invalidateAssetImageCache('asset-1/photo.jpg');
    await getSignedAssetImageUrl('asset-1/photo.jpg');

    expect(storage.createSignedUrl).toHaveBeenCalledTimes(2);
  });

  it('returns null and does not cache when signing fails', async () => {
    storage.createSignedUrl.mockResolvedValue({ data: null, error: new Error('not found') });

    await expect(getSignedAssetImageUrl('asset-1/missing.jpg')).resolves.toBeNull();
    await expect(getSignedAssetImageUrl('asset-1/missing.jpg')).resolves.toBeNull();

    expect(storage.createSignedUrl).toHaveBeenCalledTimes(2);
  });
});

describe('deleteAssetImages', () => {
  it('deletes unique paths in batches of 100', async () => {
    const paths = Array.from({ length: 250 }, (_, index) => `asset-1/${index}.jpg`);
    // A duplicate must not be deleted twice.
    paths.push(paths[0]);

    await deleteAssetImages(paths);

    expect(storage.remove).toHaveBeenCalledTimes(3);
    expect(storage.remove.mock.calls.map(call => call[0].length)).toEqual([100, 100, 50]);
  });

  it('ignores empty paths and storage failures', async () => {
    storage.remove.mockRejectedValueOnce(new Error('network down'));

    await expect(deleteAssetImages(['', 'asset-1/photo.jpg'])).resolves.toBeUndefined();

    expect(storage.remove).toHaveBeenCalledWith(['asset-1/photo.jpg']);
  });
});

describe('bucket name', () => {
  it('targets the private asset-images bucket', () => {
    expect(ASSET_IMAGE_BUCKET).toBe('asset-images');
  });
});
