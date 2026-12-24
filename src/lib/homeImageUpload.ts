import { auth } from './firebase';
import { getAuthHeaders } from './authHeaders';
import type { PlatformSettings } from '../types/steamhub';

export type HomeImageSlot =
  | 'hero'
  | 'editorial'
  | 'midnight'
  | 'flagship'
  | 'home_gallery'
  | 'login_showcase'
  | 'brand_logo';

export const ALLOWED_HOME_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
export const MAX_HOME_IMAGE_BYTES = 5 * 1024 * 1024;

export interface UploadHomeImageResult {
  imageUrl: string;
  config?: PlatformSettings;
  storedOnServer: boolean;
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadHomeImageFile(
  file: File,
  slot: HomeImageSlot,
  hasServerAuth: boolean
): Promise<UploadHomeImageResult> {
  if (!ALLOWED_HOME_IMAGE_TYPES.has(file.type)) {
    throw new Error('Select a PNG, JPEG, or WebP image file.');
  }
  if (file.size === 0) {
    throw new Error('Selected file is empty.');
  }
  if (file.size > MAX_HOME_IMAGE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  if (hasServerAuth || auth.currentUser) {
    try {
      const buffer = await file.arrayBuffer();
      const headers = await getAuthHeaders({
        'Content-Type': file.type,
        'x-image-slot': slot,
        'X-Requested-With': 'fetch',
      });

      const response = await fetch('/api/site-config/home-image', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: buffer,
      });

      const data = (await response.json().catch(() => ({}))) as {
        imageUrl?: string;
        config?: PlatformSettings;
        error?: string;
      };

      if (response.ok && data.imageUrl) {
        return {
          imageUrl: data.imageUrl,
          config: data.config,
          storedOnServer: true,
        };
      }
      if (response.status !== 404) {
        throw new Error(data.error || 'Unable to upload image to the server.');
      }
    } catch (err) {
      if (err instanceof Error && !err.message.includes('fetch') && err.message !== 'Unable to upload image to the server.') {
        throw err;
      }
      // Fall through to local browser storage data URL on static Netlify or offline preview
    }
  }

  if (file.size > 1_500_000) {
    throw new Error('For offline/static preview mode without the backend server, select an image up to 1.5 MB.');
  }
  const dataUrl = await readImageAsDataUrl(file);
  return {
    imageUrl: dataUrl,
    storedOnServer: false,
  };
}
