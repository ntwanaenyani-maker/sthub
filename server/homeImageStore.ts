import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type HomeImageSlot =
  | 'hero'
  | 'editorial'
  | 'midnight'
  | 'flagship'
  | 'home_gallery'
  | 'login_showcase'
  | 'brand_logo';

export interface HomeImageValidationResult {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
}

export const HOME_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const HOME_IMAGES_DIR = path.resolve(process.cwd(), 'server', 'media_vault', 'home_images');

const VALID_SLOTS = new Set<HomeImageSlot>([
  'hero',
  'editorial',
  'midnight',
  'flagship',
  'home_gallery',
  'login_showcase',
  'brand_logo',
]);
const SAFE_FILENAME_RE = /^[a-z0-9_-]+\.(png|jpg|webp)$/;

const EXT_TO_MIME: Record<string, HomeImageValidationResult['mimeType']> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};

export function isValidHomeImageSlot(raw: unknown): raw is HomeImageSlot {
  return typeof raw === 'string' && VALID_SLOTS.has(raw as HomeImageSlot);
}

export function detectImageFormatFromMagicBytes(buffer: Buffer): HomeImageValidationResult | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // WebP: "RIFF" ???? "WEBP"
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
}

export function isSafeHomeImageFilename(filename: string): boolean {
  return SAFE_FILENAME_RE.test(filename);
}

export function resolveHomeImageFile(filename: string): { filePath: string; mimeType: string } | null {
  if (!isSafeHomeImageFilename(filename)) return null;
  const resolved = path.resolve(HOME_IMAGES_DIR, filename);
  if (!resolved.startsWith(HOME_IMAGES_DIR + path.sep)) return null;
  const ext = filename.split('.').pop() || '';
  const mimeType = EXT_TO_MIME[ext];
  if (!mimeType) return null;
  return { filePath: resolved, mimeType };
}

export function saveUploadedHomeImage(params: {
  slot: HomeImageSlot;
  buffer: Buffer;
  previousUrl?: string;
}): { imageUrl: string; filename: string; mimeType: string; sizeBytes: number } {
  const { slot, buffer, previousUrl } = params;
  if (!isValidHomeImageSlot(slot)) {
    throw new Error('Invalid image slot.');
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (buffer.length > HOME_IMAGE_MAX_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const format = detectImageFormatFromMagicBytes(buffer);
  if (!format) {
    throw new Error('Unsupported image format. Upload a valid PNG, JPEG, or WebP image.');
  }

  fs.mkdirSync(HOME_IMAGES_DIR, { recursive: true });
  const suffix = crypto.randomBytes(8).toString('hex');
  const filename = `${slot}_${Date.now()}_${suffix}.${format.ext}`;
  const target = resolveHomeImageFile(filename);
  if (!target) {
    throw new Error('Unable to resolve destination path for image.');
  }

  fs.writeFileSync(target.filePath, buffer);

  // Clean up previous uploaded image belonging to this same slot
  if (typeof previousUrl === 'string' && previousUrl.startsWith('/api/media/home/')) {
    const prevName = previousUrl.slice('/api/media/home/'.length).split('?')[0];
    if (prevName.startsWith(`${slot}_`) && isSafeHomeImageFilename(prevName)) {
      const prevTarget = resolveHomeImageFile(prevName);
      if (prevTarget && prevTarget.filePath !== target.filePath && fs.existsSync(prevTarget.filePath)) {
        try {
          fs.unlinkSync(prevTarget.filePath);
        } catch {
          // Ignore cleanup errors on already-removed files
        }
      }
    }
  }

  return {
    imageUrl: `/api/media/home/${filename}`,
    filename,
    mimeType: format.mimeType,
    sizeBytes: buffer.length,
  };
}
