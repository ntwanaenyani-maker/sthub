import type { SteamApp } from '../types/steamhub';
import { isSafeActionTarget } from '../utils/rbac';

export interface HubFallbackTarget {
  url: string;
  embedUrl?: string;
}

/**
 * Allowlisted HTTPS launch targets for Innovator Hub when hosted on static CDNs
 * (such as Netlify or offline PWA mode) without the Express /api/hub backend.
 */
export const HUB_FALLBACK_TARGETS: Record<string, HubFallbackTarget> = {
  makecode: {
    url: 'https://makecode.microbit.org/',
  },
  scratch: {
    url: 'https://scratch.mit.edu/',
    embedUrl: 'https://snap.berkeley.edu/snap/snap.html',
  },
  tinkercad: {
    url: 'https://www.tinkercad.com/joinclass/BUHAXP8AA',
  },
  codeorg: {
    url: 'https://code.org/',
  },
  python: {
    url: 'https://pythontutor.com/',
  },
  khan: {
    url: 'https://www.khanacademy.org/',
    embedUrl: 'https://www.geogebra.org/calculator',
  },
  phet: {
    url: 'https://phet.colorado.edu/',
    embedUrl:
      'https://phet.colorado.edu/sims/html/circuit-construction-kit-dc/latest/circuit-construction-kit-dc_en.html',
  },
  typing: {
    url: 'https://www.typing.com/',
  },
  appinventor: {
    url: 'https://appinventor.mit.edu/',
  },
  canva: {
    url: 'https://www.canva.com/education/',
  },
  benchtwin: {
    url: 'https://benchtwin.com/',
    embedUrl: 'https://www.falstad.com/circuit/circuitjs.html',
  },
  blockly: {
    url: 'https://blockly.games/',
  },
  codecombat: {
    url: 'https://codecombat.com/',
  },
  scratchjr: {
    url: 'https://www.scratchjr.org/',
  },
};

export function resolveHubFallbackUrl(app: Pick<SteamApp, 'id' | 'url' | 'framePolicy'>): string | undefined {
  if (app.framePolicy === 'restricted') return undefined;
  if (app.url && isSafeActionTarget(app.url) && app.url.startsWith('https://')) {
    return app.url.trim();
  }
  const entry = HUB_FALLBACK_TARGETS[app.id];
  if (!entry) return undefined;
  const candidate = entry.embedUrl || entry.url;
  return isSafeActionTarget(candidate) && candidate.startsWith('https://') ? candidate : undefined;
}

export function resolveHubAdminSourceUrl(app: Pick<SteamApp, 'id' | 'url'>): string | undefined {
  if (app.url && isSafeActionTarget(app.url) && app.url.startsWith('https://')) {
    return app.url.trim();
  }
  const entry = HUB_FALLBACK_TARGETS[app.id];
  return entry?.url;
}
