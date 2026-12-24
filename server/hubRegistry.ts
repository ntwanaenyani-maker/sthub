export type FramePolicy = 'direct' | 'restricted' | 'builtin';

export interface ServerHubAppEntry {
  id: string;
  name: string;
  url: string;
  /** Optional embeddable workspace URL when main landing page blocks framing or bot-checks iframes */
  embedUrl?: string;
  framePolicy: FramePolicy;
}

const DEFAULT_HUB_APPS: ServerHubAppEntry[] = [
  {
    id: 'makecode',
    name: 'Micro:bit MakeCode',
    url: 'https://makecode.microbit.org/',
    framePolicy: 'direct',
  },
  {
    id: 'scratch',
    name: 'Scratch',
    url: 'https://scratch.mit.edu/',
    embedUrl: 'https://snap.berkeley.edu/snap/snap.html',
    framePolicy: 'direct',
  },
  {
    id: 'tinkercad',
    name: 'Tinkercad 3D & Circuits',
    url: 'https://www.tinkercad.com/joinclass/BUHAXP8AA',
    framePolicy: 'direct',
  },
  {
    id: 'codeorg',
    name: 'Code.org Studio',
    url: 'https://code.org/',
    framePolicy: 'direct',
  },
  {
    id: 'python',
    name: 'Python Tutor',
    url: 'https://pythontutor.com/',
    framePolicy: 'direct',
  },
  {
    id: 'khan',
    name: 'Khan Academy',
    url: 'https://www.khanacademy.org/',
    embedUrl: 'https://www.geogebra.org/calculator',
    framePolicy: 'direct',
  },
  {
    id: 'phet',
    name: 'PhET Simulations',
    url: 'https://phet.colorado.edu/',
    embedUrl:
      'https://phet.colorado.edu/sims/html/circuit-construction-kit-dc/latest/circuit-construction-kit-dc_en.html',
    framePolicy: 'direct',
  },
  {
    id: 'typing',
    name: 'Typing Trainer',
    url: 'https://www.typing.com/',
    framePolicy: 'builtin',
  },
  {
    id: 'appinventor',
    name: 'MIT App Inventor',
    url: 'https://appinventor.mit.edu/',
    framePolicy: 'direct',
  },
  {
    id: 'canva',
    name: 'Canva for Education',
    url: 'https://www.canva.com/education/',
    framePolicy: 'builtin',
  },
  {
    id: 'benchtwin',
    name: 'BenchTwin',
    url: 'https://benchtwin.com/',
    embedUrl: 'https://www.falstad.com/circuit/circuitjs.html',
    framePolicy: 'direct',
  },
  {
    id: 'blockly',
    name: 'Blockly Games',
    url: 'https://blockly.games/',
    framePolicy: 'direct',
  },
  {
    id: 'codecombat',
    name: 'CodeCombat',
    url: 'https://codecombat.com/',
    framePolicy: 'direct',
  },
  {
    id: 'scratchjr',
    name: 'ScratchJr',
    url: 'https://www.scratchjr.org/',
    framePolicy: 'direct',
  },
];

const registry = new Map<string, ServerHubAppEntry>();
for (const entry of DEFAULT_HUB_APPS) {
  registry.set(entry.id, entry);
}

/** Rejects non-HTTPS URLs, credentials, localhost, and private IP ranges to prevent SSRF. */
export function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return host.includes('.');
  } catch {
    return false;
  }
}

export function getHubApp(appId: string): ServerHubAppEntry | undefined {
  return registry.get(appId);
}

export function getAllHubAppEntries(): ServerHubAppEntry[] {
  return [...registry.values()].map((e) => ({ ...e }));
}

export function listHubApps(includeUrls: boolean): Array<{
  id: string;
  name: string;
  framePolicy: FramePolicy;
  url?: string;
}> {
  return [...registry.values()].map((entry) =>
    includeUrls
      ? {
          id: entry.id,
          name: entry.name,
          framePolicy: entry.framePolicy,
          url: entry.url,
        }
      : {
          id: entry.id,
          name: entry.name,
          framePolicy: entry.framePolicy,
        }
  );
}

export function registerHubApp(entry: ServerHubAppEntry): ServerHubAppEntry {
  if (!isSafeHttpsUrl(entry.url)) {
    throw new Error('Only public HTTPS URLs are allowed.');
  }
  const safeId = entry.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!safeId || safeId.length > 64) {
    throw new Error('Invalid app identifier.');
  }
  const normalized: ServerHubAppEntry = {
    id: safeId,
    name: entry.name.trim().slice(0, 120),
    url: entry.url.trim(),
    framePolicy: entry.framePolicy === 'restricted' ? 'restricted' : 'direct',
  };
  registry.set(normalized.id, normalized);
  return normalized;
}

export function removeHubApp(appId: string): boolean {
  return registry.delete(appId);
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderRestrictedNoticeHtml(appName: string, theme: 'light' | 'dark'): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#0B1120' : '#F6F7FA';
  const card = isDark ? '#131C31' : '#FFFFFF';
  const border = isDark ? '#1E293B' : '#E2E8F0';
  const text = isDark ? '#F1F5F9' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#475569';
  const accentBg = isDark ? 'rgba(59, 91, 219, 0.16)' : '#EEF2FF';
  const accent = isDark ? '#93B4FF' : '#3B5BDB';
  const safeName = escapeHtml(appName);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: ${bg};
      color: ${text};
      font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .card {
      max-width: 480px;
      width: 100%;
      background: ${card};
      border: 1px solid ${border};
      border-radius: 14px;
      padding: 28px;
      text-align: center;
    }
    .icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: ${accentBg};
      color: ${accent};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
    }
    h1 { font-size: 20px; font-weight: 700; margin-bottom: 10px; letter-spacing: -0.01em; }
    p { font-size: 14px; line-height: 1.55; color: ${muted}; }
    p + p { margin-top: 10px; font-size: 13px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
      </svg>
    </div>
    <h1>${safeName} restricts embedded viewing</h1>
    <p>This learning tool's security policy blocks it from displaying inside another web application window.</p>
    <p>Ask your SteamHub administrator if you need supervised access to this platform.</p>
  </div>
</body>
</html>`;
}
