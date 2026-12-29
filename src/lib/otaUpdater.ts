export const CURRENT_APP_VERSION = '4.0.0';
export const CURRENT_VERSION_CODE = 4;

export interface RemoteVersionInfo {
  version: string;
  versionCode: number;
  notes?: string;
  apkUrl?: string;
}

/**
 * Checks Vercel's live /app-version.json (or configured VITE_API_BASE_URL)
 * so both Web PWA and installed Android APK users know when a newer build is ready.
 */
export async function checkForAppUpdate(): Promise<RemoteVersionInfo | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
  const url = `${apiBase}/app-version.json?t=${Date.now()}`;

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as RemoteVersionInfo;
    if (typeof data.versionCode === 'number' && data.versionCode > CURRENT_VERSION_CODE) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}
