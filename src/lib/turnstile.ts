import GlobalSettings from '@/models/GlobalSettings';

/**
 * Verifies Cloudflare Turnstile CAPTCHA token (server-side Siteverify)
 * plus basic honeypot spam check for public forms (RFQ / Contact).
 */
export async function verifySpamAndCaptcha(params: {
  turnstileToken?: string;
  honeypot?: string;
  remoteIp?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  // 1. Honeypot trap: bots often fill hidden fields
  if (params.honeypot && String(params.honeypot).trim().length > 0) {
    return { ok: false, error: 'Spam detected.' };
  }

  // 2. Check if Cloudflare Turnstile is enabled in GlobalSettings or env
  const settings: any = await GlobalSettings.findOne().select('securityConfig').lean();
  const enabled = Boolean(settings?.securityConfig?.enableCaptchaOnQuotation);
  const secretKey =
    settings?.securityConfig?.turnstileSecretKey || process.env.TURNSTILE_SECRET_KEY || '';

  if (!enabled || !secretKey) {
    return { ok: true };
  }

  if (!params.turnstileToken?.trim()) {
    return { ok: false, error: 'Please complete the CAPTCHA verification.' };
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', params.turnstileToken.trim());
    if (params.remoteIp) formData.append('remoteip', params.remoteIp);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (!data?.success) {
      return { ok: false, error: 'CAPTCHA verification failed. Please try again.' };
    }
    return { ok: true };
  } catch (err) {
    console.error('[Turnstile] Verification error:', err);
    return { ok: false, error: 'Unable to verify CAPTCHA right now.' };
  }
}
