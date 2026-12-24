import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface ProtectedVideoEntry {
  id: string;
  title: string;
  courseName: string;
  mimeType: 'video/mp4' | 'video/webm' | 'video/ogg';
  filename: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
  seeded?: boolean;
}

const VAULT_DIR = path.resolve(process.cwd(), 'server', 'media_vault');
const UPLOADS_DIR = path.resolve(VAULT_DIR, 'uploads');
const CATALOG_PATH = path.resolve(VAULT_DIR, 'catalog.json');

const VIDEO_TOKEN_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const SEEDED_VIDEOS: ProtectedVideoEntry[] = [
  {
    id: 'vid-robotics-sensors',
    title: 'Ultrasonic Rover Calibration Walkthrough',
    courseName: 'Robotics 1',
    mimeType: 'video/mp4',
    filename: 'vid-robotics-sensors.mp4',
    sizeBytes: 94000,
    uploadedBy: 'u-super',
    createdAt: '2026-12-23T12:00:00Z',
    seeded: true,
  },
  {
    id: 'vid-coding-loops',
    title: 'Loops, Events & Sprite State Machines',
    courseName: 'Coding Foundations',
    mimeType: 'video/mp4',
    filename: 'vid-coding-loops.mp4',
    sizeBytes: 93000,
    uploadedBy: 'u-admin',
    createdAt: '2026-12-23T12:00:00Z',
    seeded: true,
  },
];

function ensureDirs() {
  if (!fs.existsSync(VAULT_DIR)) fs.mkdirSync(VAULT_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function loadCatalog(): Map<string, ProtectedVideoEntry> {
  ensureDirs();
  const map = new Map<string, ProtectedVideoEntry>();
  for (const s of SEEDED_VIDEOS) {
    const filePath = resolveVaultFile(s);
    if (filePath && fs.existsSync(filePath)) {
      const stat = fs.statSync(filePath);
      map.set(s.id, { ...s, sizeBytes: stat.size });
    } else {
      map.set(s.id, s);
    }
  }
  try {
    if (fs.existsSync(CATALOG_PATH)) {
      const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8')) as ProtectedVideoEntry[];
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && isValidVideoId(item.id)) {
            map.set(item.id, item);
          }
        }
      }
    }
  } catch {
    // Keep seeded entries cleanly on malformed catalog
  }
  return map;
}

function saveCatalog(map: Map<string, ProtectedVideoEntry>) {
  ensureDirs();
  const customOnly = [...map.values()].filter((v) => !v.seeded);
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(customOnly, null, 2), 'utf8');
}

export function isValidVideoId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{3,80}$/.test(id);
}

export function isSeededVideoId(id: string): boolean {
  return SEEDED_VIDEOS.some((v) => v.id === id);
}

export function resolveVaultFile(entry: ProtectedVideoEntry): string | null {
  if (!isValidVideoId(entry.id)) return null;
  const safeName = path.basename(entry.filename);
  const candidate = entry.seeded
    ? path.resolve(VAULT_DIR, safeName)
    : path.resolve(UPLOADS_DIR, safeName);
  const baseBoundary = entry.seeded ? VAULT_DIR + path.sep : UPLOADS_DIR + path.sep;
  if (!candidate.startsWith(baseBoundary)) return null;
  return candidate;
}

export function detectVideoFormatFromMagicBytes(
  buf: Buffer,
  declaredMime?: string
): { mimeType: 'video/mp4' | 'video/webm' | 'video/ogg'; ext: 'mp4' | 'webm' | 'ogg' } | null {
  if (buf.length < 12) return null;
  // MP4 / M4V ISO BMFF: bytes 4..7 === 'ftyp'
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { mimeType: 'video/mp4', ext: 'mp4' };
  }
  // WebM / EBML: 0x1A 0x45 0xDF 0xA3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  // Ogg container: 'OggS'
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { mimeType: 'video/ogg', ext: 'ogg' };
  }
  // Fallback strictly if declared valid video MIME matches common header offsets
  if (declaredMime === 'video/mp4' && buf.includes(Buffer.from('ftyp'))) {
    return { mimeType: 'video/mp4', ext: 'mp4' };
  }
  return null;
}

export function listProtectedVideos(): ProtectedVideoEntry[] {
  return [...loadCatalog().values()];
}

export function getProtectedVideo(videoId: string): ProtectedVideoEntry | null {
  if (!isValidVideoId(videoId)) return null;
  return loadCatalog().get(videoId) || null;
}

export function saveUploadedVideo(params: {
  title: string;
  courseName: string;
  uploadedBy: string;
  buffer: Buffer;
  declaredMime?: string;
}): ProtectedVideoEntry {
  const detected = detectVideoFormatFromMagicBytes(params.buffer, params.declaredMime);
  if (!detected) {
    throw new Error('Unsupported video format. Upload an MP4, WebM, or Ogg video file.');
  }
  const map = loadCatalog();
  const id = `vid-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const filename = `${id}.${detected.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid destination path.');
  }
  ensureDirs();
  fs.writeFileSync(targetPath, params.buffer);

  const entry: ProtectedVideoEntry = {
    id,
    title: params.title.trim().slice(0, 140) || 'Protected Course Video',
    courseName: params.courseName.trim().slice(0, 100) || 'Robotics 1',
    mimeType: detected.mimeType,
    filename,
    sizeBytes: params.buffer.length,
    uploadedBy: params.uploadedBy,
    createdAt: new Date().toISOString(),
    seeded: false,
  };
  map.set(id, entry);
  saveCatalog(map);
  return entry;
}

export function deleteProtectedVideo(videoId: string): boolean {
  if (!isValidVideoId(videoId) || isSeededVideoId(videoId)) return false;
  const map = loadCatalog();
  const existing = map.get(videoId);
  if (!existing) return false;
  const targetPath = resolveVaultFile(existing);
  if (targetPath && fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
  map.delete(videoId);
  saveCatalog(map);
  return true;
}

export function signVideoStreamToken(videoId: string, uid: string, ttlMs = 15 * 60 * 1000): string {
  const exp = Date.now() + ttlMs;
  const payload = Buffer.from(JSON.stringify({ videoId, uid, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', VIDEO_TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyVideoStreamToken(
  token: string,
  expectedVideoId: string
): { videoId: string; uid: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', VIDEO_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      videoId: string;
      uid: string;
      exp: number;
    };
    if (parsed.videoId !== expectedVideoId) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}
