import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';

export interface GoogleAuthCredentials {
  clientId: string;
  clientSecret: string;
  enabled: boolean;
}

const CACHE_TTL_MS = 30_000;
let cachedCreds: { data: GoogleAuthCredentials; expiresAt: number } | null = null;

export function clearGoogleAuthCache() {
  cachedCreds = null;
}

/**
 * Loads Google OAuth credentials strictly from MongoDB GlobalSettings (never from .env).
 */
export async function getGoogleAuthCredentials(): Promise<GoogleAuthCredentials> {
  const now = Date.now();
  if (cachedCreds && cachedCreds.expiresAt > now) {
    return cachedCreds.data;
  }

  try {
    await connectToDatabase();
    const doc: any = await GlobalSettings.findOne()
      .sort({ updatedAt: -1 })
      .select('googleAuthConfig')
      .lean();

    const clientId = String(doc?.googleAuthConfig?.clientId || '').trim();
    const clientSecret = String(doc?.googleAuthConfig?.clientSecret || '').trim();
    const data: GoogleAuthCredentials = {
      clientId,
      clientSecret,
      enabled: Boolean(clientId && clientSecret),
    };

    cachedCreds = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  } catch (error) {
    console.error('[GoogleAuthConfig] Failed to load credentials from DB:', error);
    return { clientId: '', clientSecret: '', enabled: false };
  }
}
