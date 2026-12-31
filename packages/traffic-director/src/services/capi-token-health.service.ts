import { prisma } from '@workspace/db';
import { EmailService } from '@workspace/backend-infra';
import { PixelManagerService } from './pixel.service';

/**
 * CAPI Access-Token Health Monitor & Expiry Alerting
 *
 * ROADMAP Phase 2 — Automated Meta Graph API token health monitor.
 *
 * SCOPE: Conversion-tracking infrastructure ONLY. This service answers a
 * single question — "is the Meta Conversions API access token configured on a
 * pixel config still valid, and how close is it to expiring?" — and alerts the
 * owner when it is not healthy.
 *
 * It does NOT touch the cloaking decision engine, stealth ramp-up, threat
 * intelligence, bot/spy/reviewer detection, or the master/backup pixel
 * failover logic. It only reads token validity from Meta's `debug_token`
 * endpoint and reuses the existing crypto + email infrastructure.
 */

export type CapiTokenStatus = 'valid' | 'expiring_soon' | 'expired' | 'invalid';

export interface CapiTokenHealthResult {
  configId: string;
  linkId: string;
  userId: string;
  masterPixelId: string | null;
  status: CapiTokenStatus;
  /** True only when Meta explicitly reported `is_valid: true`. */
  isValid: boolean;
  /**
   * True when the token could NOT be verified against Meta (network error,
   * timeout, missing token, or missing app credentials). Such results are
   * informational only and are intentionally skipped by the alerting pass.
   */
  unverified: boolean;
  /** OAuth token hard-expiry (unix seconds). null / 0 means "never expires". */
  expiresAt: number | null;
  /** Data-access window expiry (unix seconds). null / 0 means "never". */
  dataAccessExpiresAt: number | null;
  /** Whole days until the soonest effective expiry; null when non-expiring. */
  daysUntilExpiry: number | null;
  appId?: string | null;
  scopes?: string[];
  checkedAt: string;
  message: string;
  error?: string;
}

export interface CapiUserHealthReport {
  userId: string;
  checkedAt: string;
  totalConfigs: number;
  results: CapiTokenHealthResult[];
  /** Subset of `results` whose status warrants an owner alert. */
  problems: CapiTokenHealthResult[];
  alertSent: boolean;
  alertError?: string;
}

export class CapiTokenHealthService {
  private static readonly GRAPH_API_HOST = 'https://graph.facebook.com';

  /** Tokens expiring within this window are flagged `expiring_soon`. */
  private static readonly EXPIRY_WARNING_WINDOW_DAYS = 7;

  /** Bounded timeout for the Meta debug_token call (mirrors capi.service.ts). */
  private static readonly DEBUG_TIMEOUT_MS = 4000;

  private static readonly SECONDS_PER_DAY = 86400;

  // ==========================================================================
  // 1. Low-level Meta debug_token probe (bounded, non-throwing)
  // ==========================================================================

  /**
   * Calls Meta's token-debug endpoint using the configured app access token to
   * introspect the per-pixel CAPI token.
   * Returns a discriminated result; never throws. A network/timeout failure is
   * reported as `{ ok: false, networkError: true }` so callers can distinguish
   * "Meta says the token is bad" from "we could not reach Meta".
   */
  private static async debugToken(token: string, appAccessToken: string): Promise<{
    ok: boolean;
    networkError?: boolean;
    data?: {
      is_valid?: boolean;
      app_id?: string;
      expires_at?: number;
      data_access_expires_at?: number;
      scopes?: string[];
      error?: { code?: number; message?: string };
    };
    error?: string;
  }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.DEBUG_TIMEOUT_MS);

    const apiVersion =
      process.env.META_TOKEN_DEBUG_API_VERSION || process.env.META_API_VERSION || 'v27.0';
    const url =
      `${this.GRAPH_API_HOST}/${apiVersion}/debug_token` +
      `?input_token=${encodeURIComponent(token)}` +
      `&access_token=${encodeURIComponent(appAccessToken)}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const body: any = await response.json().catch(() => ({}));

      if (!response.ok) {
        // A 190/4xx here is Meta rejecting the token itself — a real,
        // verifiable signal, not a transport failure.
        const msg = body?.error?.message || `HTTP ${response.status}`;
        return { ok: true, data: { is_valid: false, error: { message: msg } } };
      }

      return { ok: true, data: body?.data || {} };
    } catch (err: any) {
      clearTimeout(timeoutId);
      return {
        ok: false,
        networkError: true,
        error: err?.name === 'AbortError' ? 'Meta debug_token timeout' : err?.message || 'Meta debug_token request failed'
      };
    }
  }

  // ==========================================================================
  // 2. Single pixel-config health check
  // ==========================================================================

  /**
   * Checks the CAPI token health for one pixel-config record.
   *
   * Accepts the Prisma `TrafficPixelConfig` row (or a minimal shape carrying
   * id/linkId/userId/masterPixelId/capiTokenEnc). Decrypts the token via the
   * existing {@link PixelManagerService.decryptToken} (crypto is NOT
   * reimplemented here) and classifies its validity.
   */
  static async checkPixelConfig(cfg: {
    id: string;
    linkId: string;
    userId: string;
    masterPixelId: string | null;
    capiTokenEnc: string | null;
  }): Promise<CapiTokenHealthResult> {
    const base = {
      configId: cfg.id,
      linkId: cfg.linkId,
      userId: cfg.userId,
      masterPixelId: cfg.masterPixelId ?? null,
      isValid: false,
      expiresAt: null as number | null,
      dataAccessExpiresAt: null as number | null,
      daysUntilExpiry: null as number | null,
      checkedAt: new Date().toISOString()
    };

    // No token configured — nothing to monitor. Informational only.
    if (!cfg.capiTokenEnc) {
      return {
        ...base,
        status: 'invalid',
        unverified: true,
        message: 'No CAPI access token configured for this pixel config.'
      };
    }

    const plainToken = PixelManagerService.decryptToken(cfg.capiTokenEnc);
    if (!plainToken) {
      // Decryption failure is a real, actionable problem (corrupted ciphertext
      // or rotated key) — surface it as a verifiable invalid state so it alerts.
      return {
        ...base,
        status: 'invalid',
        unverified: false,
        message: 'Stored CAPI access token could not be decrypted (key mismatch or corruption).',
        error: 'decrypt_failed'
      };
    }

    const appId = process.env.META_APP_ID?.trim();
    const appSecret = process.env.META_APP_SECRET?.trim();
    if (!appId || !appSecret) {
      return {
        ...base,
        status: 'invalid',
        unverified: true,
        message: 'Token health could not be verified: configure META_APP_ID and META_APP_SECRET for Meta debug_token access.'
      };
    }

    const probe = await this.debugToken(plainToken, `${appId}|${appSecret}`);

    // Could not reach Meta — do not treat as token failure.
    if (!probe.ok || !probe.data) {
      return {
        ...base,
        status: 'invalid',
        unverified: true,
        message: `Unable to verify CAPI token with Meta: ${probe.error || 'unknown error'}.`,
        error: probe.error
      };
    }

    const data = probe.data;
    if (data.app_id && data.app_id !== appId) {
      return {
        ...base,
        status: 'invalid',
        unverified: true,
        message: 'Token health could not be verified because the configured Meta app does not match the token app.'
      };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const expiresAt = typeof data.expires_at === 'number' ? data.expires_at : null;
    const dataAccessExpiresAt =
      typeof data.data_access_expires_at === 'number' ? data.data_access_expires_at : null;

    // Meta convention: 0 means the token never expires (e.g. system-user tokens).
    const expiryCandidates = [expiresAt, dataAccessExpiresAt].filter(
      (v): v is number => typeof v === 'number' && v > 0
    );
    const effectiveExpiry = expiryCandidates.length ? Math.min(...expiryCandidates) : null;

    const daysUntilExpiry =
      effectiveExpiry !== null
        ? Math.floor((effectiveExpiry - nowSec) / this.SECONDS_PER_DAY)
        : null;

    const shared = {
      ...base,
      expiresAt,
      dataAccessExpiresAt,
      daysUntilExpiry,
      appId: data.app_id ?? null,
      scopes: data.scopes ?? [],
      unverified: false
    };

    // Meta explicitly rejected or failed to confirm token validity.
    if (data.is_valid !== true) {
      const metaMsg = data.error?.message;
      const alreadyExpired = effectiveExpiry !== null && effectiveExpiry <= nowSec;
      return {
        ...shared,
        isValid: false,
        status: alreadyExpired ? 'expired' : 'invalid',
        message: alreadyExpired
          ? `CAPI token has expired${metaMsg ? ` (${metaMsg})` : ''}.`
          : `CAPI token is invalid${metaMsg ? ` (${metaMsg})` : ''}.`,
        error: metaMsg
      };
    }

    // Token is valid per Meta — classify by proximity to expiry.
    if (effectiveExpiry !== null && effectiveExpiry <= nowSec) {
      return {
        ...shared,
        isValid: true,
        status: 'expired',
        message: 'CAPI token window has elapsed and must be refreshed.'
      };
    }

    if (daysUntilExpiry !== null && daysUntilExpiry < this.EXPIRY_WARNING_WINDOW_DAYS) {
      return {
        ...shared,
        isValid: true,
        status: 'expiring_soon',
        message: `CAPI token expires in ${daysUntilExpiry} day(s). Refresh it before it lapses.`
      };
    }

    return {
      ...shared,
      isValid: true,
      status: 'valid',
      message:
        effectiveExpiry === null
          ? 'CAPI token is valid and does not expire.'
          : `CAPI token is valid (${daysUntilExpiry} day(s) remaining).`
    };
  }

  /**
   * Convenience wrapper: checks a single config by id. Returns null when the
   * config does not exist.
   */
  static async checkConfigById(configId: string): Promise<CapiTokenHealthResult | null> {
    const cfg = await prisma.trafficPixelConfig.findUnique({
      where: { id: configId },
      select: { id: true, linkId: true, userId: true, masterPixelId: true, capiTokenEnc: true }
    });
    if (!cfg) return null;
    return this.checkPixelConfig(cfg);
  }

  /** A status is "unhealthy" (worth alerting) when verifiably bad. */
  private static isUnhealthy(result: CapiTokenHealthResult): boolean {
    if (result.unverified) return false;
    return (
      result.status === 'expiring_soon' ||
      result.status === 'expired' ||
      result.status === 'invalid'
    );
  }

  // ==========================================================================
  // 3. Per-user sweep + best-effort alerting
  // ==========================================================================

  /**
   * Checks every CAPI-enabled pixel config owned by a user and, when any token
   * is expiring/expired/invalid, sends a single consolidated owner alert via
   * the existing email service.
   *
   * Alerting is best-effort and NEVER throws — a delivery failure is captured
   * in the returned report rather than propagated.
   *
   * @param userId  The owner whose configs to sweep.
   * @param options.sendAlerts  Set false to run a check-only dry run (default true).
   */
  static async checkAllForUser(
    userId: string,
    options: { sendAlerts?: boolean } = {}
  ): Promise<CapiUserHealthReport> {
    const sendAlerts = options.sendAlerts !== false;
    const checkedAt = new Date().toISOString();

    let configs: Array<{
      id: string;
      linkId: string;
      userId: string;
      masterPixelId: string | null;
      capiTokenEnc: string | null;
    }> = [];

    try {
      configs = await prisma.trafficPixelConfig.findMany({
        where: {
          userId,
          enableCapi: true,
          capiTokenEnc: { not: null }
        },
        select: { id: true, linkId: true, userId: true, masterPixelId: true, capiTokenEnc: true }
      });
    } catch (err: any) {
      console.error('[CapiTokenHealthService.checkAllForUser.queryError]', err?.message || err);
      return {
        userId,
        checkedAt,
        totalConfigs: 0,
        results: [],
        problems: [],
        alertSent: false,
        alertError: `Failed to load pixel configs: ${err?.message || 'unknown error'}`
      };
    }

    const results: CapiTokenHealthResult[] = [];
    for (const cfg of configs) {
      try {
        results.push(await this.checkPixelConfig(cfg));
      } catch (err: any) {
        // A single config check must not abort the whole sweep.
        console.error('[CapiTokenHealthService.checkPixelConfig.error]', cfg.id, err?.message || err);
      }
    }

    const problems = results.filter(r => this.isUnhealthy(r));

    let alertSent = false;
    let alertError: string | undefined;

    if (sendAlerts && problems.length > 0) {
      const outcome = await this.sendOwnerAlert(userId, problems);
      alertSent = outcome.sent;
      alertError = outcome.error;
    }

    return {
      userId,
      checkedAt,
      totalConfigs: configs.length,
      results,
      problems,
      alertSent,
      alertError
    };
  }

  /**
   * Sends a consolidated token-health alert to the config owner. Best-effort:
   * swallows all errors and returns a structured outcome.
   *
   * Reuses EmailService.sendSystemAlert(to, subject, message) — the existing
   * SYSTEM-category transactional email path.
   */
  private static async sendOwnerAlert(
    userId: string,
    problems: CapiTokenHealthResult[]
  ): Promise<{ sent: boolean; error?: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true }
      });

      if (!user?.email) {
        return { sent: false, error: 'Owner has no email on file' };
      }

      const count = problems.length;
      const subject = `Action required: ${count} Meta CAPI token${count > 1 ? 's' : ''} need attention`;

      const escHtml = (s: unknown) =>
        String(s ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      const rows = problems
        .map(p => {
          const label = p.masterPixelId ? `Pixel ${escHtml(p.masterPixelId)}` : `Link ${escHtml(p.linkId)}`;
          const statusLabel = escHtml(p.status.replace('_', ' ').toUpperCase());
          return `<li style="margin-bottom:8px;"><strong>${label}</strong> — ${statusLabel}: ${escHtml(p.message)}</li>`;
        })
        .join('');

      const safeName = escHtml(user.name || 'there');
      const message =
        `Hi ${safeName}, our automated monitor found ${count} Meta Conversions API ` +
        `access token${count > 1 ? 's' : ''} on your account that ${count > 1 ? 'are' : 'is'} ` +
        `expiring, expired, or no longer valid. Server-side conversion tracking will stop working ` +
        `for the affected links until the token is refreshed in your pixel settings.` +
        `<ul style="margin:16px 0 0 0;padding-left:20px;">${rows}</ul>`;

      // sendSystemAlert(to, subject, message, prismaClient) — reuses the
      // existing SYSTEM-category transactional path. It is non-throwing by
      // contract, but we guard anyway. The 4th arg defaults to the global
      // prisma context inside the email service.
      await EmailService.sendSystemAlert(user.email, subject, message, undefined);
      return { sent: true };
    } catch (err: any) {
      console.error('[CapiTokenHealthService.sendOwnerAlert.error]', err?.message || err);
      return { sent: false, error: err?.message || 'Alert dispatch failed' };
    }
  }

  // ==========================================
  // SCHEDULED SWEEP (in-process, daily)
  // ==========================================

  private static sweepTimer: ReturnType<typeof setInterval> | null = null;
  private static sweepRunning = false;
  private static readonly SWEEP_INTERVAL_MS = 24 * 60 * 60 * 1000; // daily

  /**
   * Sweeps every distinct owner of a CAPI-enabled pixel config and runs their
   * token-health check (sending owner alerts for expiring/expired/invalid
   * tokens). Guarded so overlapping runs cannot stack up.
   */
  static async runScheduledSweep(): Promise<{ usersChecked: number; usersAlerted: number }> {
    if (this.sweepRunning) {
      return { usersChecked: 0, usersAlerted: 0 };
    }
    this.sweepRunning = true;
    let usersChecked = 0;
    let usersAlerted = 0;

    try {
      const rows = await prisma.trafficPixelConfig.findMany({
        where: { enableCapi: true, capiTokenEnc: { not: null } },
        select: { userId: true },
        distinct: ['userId']
      });

      for (const { userId } of rows) {
        try {
          const report = await this.checkAllForUser(userId);
          usersChecked++;
          if (report.alertSent) usersAlerted++;
        } catch (err: any) {
          console.error('[CapiTokenHealthService.runScheduledSweep.userError]', userId, err?.message || err);
        }
      }
    } catch (err: any) {
      console.error('[CapiTokenHealthService.runScheduledSweep.queryError]', err?.message || err);
    } finally {
      this.sweepRunning = false;
    }

    return { usersChecked, usersAlerted };
  }

  /**
   * Starts the in-process daily sweep (mirrors TorExitSyncService's scheduling).
   * Runs an initial sweep shortly after boot, then every 24h. Idempotent.
   * Returns the timer so a caller can stop it if needed.
   */
  static startScheduledSweep(initialDelayMs = 60 * 1000): ReturnType<typeof setInterval> | null {
    if (this.sweepTimer) return this.sweepTimer;
    if (typeof setInterval === 'undefined') return null;

    // Initial run after a short delay so it doesn't contend with boot.
    setTimeout(() => {
      this.runScheduledSweep().catch(e =>
        console.warn('[CapiTokenHealthService] Initial sweep warning:', e?.message || e)
      );
    }, initialDelayMs);

    this.sweepTimer = setInterval(() => {
      this.runScheduledSweep().catch(e =>
        console.warn('[CapiTokenHealthService] Sweep warning:', e?.message || e)
      );
    }, this.SWEEP_INTERVAL_MS);

    // Don't keep the event loop alive solely for this timer.
    if (typeof this.sweepTimer.unref === 'function') this.sweepTimer.unref();

    return this.sweepTimer;
  }
}
