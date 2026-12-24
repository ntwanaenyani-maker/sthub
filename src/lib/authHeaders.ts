import { auth } from './firebase';

/**
 * Builds request headers including a fresh Firebase ID token (when signed in with Google)
 * and a same-origin custom header for CSRF protection on API mutations.
 */
export async function getAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SteamHub',
    ...extra,
  };
  try {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {
    // Fall back to cookie session if Firebase ID token is unavailable
  }
  return headers;
}
