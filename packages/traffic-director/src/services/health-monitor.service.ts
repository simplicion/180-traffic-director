import crypto from 'crypto';
import tls from 'tls';
import { URL } from 'url';
import { prisma } from '@workspace/db';
import { getCache, setCache } from '@workspace/backend-infra';
import { ReverseProxyService } from './proxy.service';
import { StructuredLogger } from '../utils/structured-logger';

export type AlertEventType =
  | 'DESTINATION_DOWN'
  | 'SSL_EXPIRING'
  | 'BOT_SURGE'
  | 'TOKEN_EXPIRED';

export interface WebhookAlertConfig {
  id: string;
  userId: string;
  name: string;
  url: string;
  channel: 'slack' | 'discord' | 'webhook';
  events: AlertEventType[];
  isEnabled: boolean;
  secretPrefix: string;
  secretHash: string;
  createdAt: string;
}

export interface DestinationHealthCheckResult {
  linkId: string;
  url: string;
  status: 'healthy' | 'degraded' | 'down' | 'unknown';
  statusCode: number | null;
  latencyMs: number;
  sslDaysRemaining: number | null;
  error?: string;
  checkedAt: string;
  consecutiveFailures: number;
}

const db = prisma as any;

/**
 * Monitors destination HTTP availability and TLS certificate expiry using SSRF-safe lookups,
 * and dispatches signed alert webhooks when destinations degrade or expire.
 */
export class DestinationHealthMonitorService {
  private static webhooksCache = new Map<string, { configs: WebhookAlertConfig[]; expiresAt: number }>();
  private static healthCache = new Map<string, DestinationHealthCheckResult>();
  private static alertCooldowns = new Map<string, number>();
  private static readonly MAX_CACHE_ENTRIES = 5_000;
  private static readonly WEBHOOK_CACHE_TTL_MS = 120_000;

  static shouldDispatchCooldownAlert(key: string, cooldownMs = 5 * 60_000): boolean {
    const now = Date.now();
    const last = this.alertCooldowns.get(key) || 0;
    if (now - last < cooldownMs) return false;
    if (this.alertCooldowns.size >= this.MAX_CACHE_ENTRIES) {
      const oldest = this.alertCooldowns.keys().next().value;
      if (oldest !== undefined) this.alertCooldowns.delete(oldest);
    }
    this.alertCooldowns.set(key, now);
    return true;
  }

  private static setWebhooksCacheEntry(userId: string, configs: WebhookAlertConfig[]): void {
    this.webhooksCache.delete(userId);
    if (this.webhooksCache.size >= this.MAX_CACHE_ENTRIES) {
      const oldest = this.webhooksCache.keys().next().value;
      if (oldest !== undefined) this.webhooksCache.delete(oldest);
    }
    this.webhooksCache.set(userId, { configs, expiresAt: Date.now() + this.WEBHOOK_CACHE_TTL_MS });
  }

  private static async persistWebhooks(userId: string, configs: WebhookAlertConfig[]): Promise<void> {
    this.setWebhooksCacheEntry(userId, configs);
    if (process.env.REDIS_URL?.trim()) {
      await setCache(`td:webhooks:user:${userId}`, configs, 86400 * 90).catch(() => {});
    }
    try {
      const user = await db.user.findUnique({ where: { id: userId }, select: { socialLinks: true } });
      if (user) {
        const current = user.socialLinks && typeof user.socialLinks === 'object' ? user.socialLinks : {};
        await db.user.update({
          where: { id: userId },
          data: { socialLinks: { ...current, _tdWebhooks: configs } },
        });
      }
    } catch {}
  }

  static async listWebhooks(userId: string): Promise<WebhookAlertConfig[]> {
    if (!userId || !userId.trim()) throw new Error('Unauthorized: userId is required');
    const clean = userId.trim();
    const cached = this.webhooksCache.get(clean);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.configs;
    }
    if (process.env.REDIS_URL?.trim()) {
      const fromRedis = await getCache(`td:webhooks:user:${clean}`).catch(() => null);
      if (Array.isArray(fromRedis)) {
        this.setWebhooksCacheEntry(clean, fromRedis);
        return fromRedis;
      }
    }
    try {
      const user = await db.user.findUnique({ where: { id: clean }, select: { socialLinks: true } });
      const persisted = user?.socialLinks?._tdWebhooks;
      if (Array.isArray(persisted)) {
        this.setWebhooksCacheEntry(clean, persisted);
        return persisted;
      }
      this.setWebhooksCacheEntry(clean, []);
    } catch {}
    return [];
  }

  static async addWebhook(
    userId: string,
    input: {
      name: string;
      url: string;
      channel?: 'slack' | 'discord' | 'webhook';
      events?: AlertEventType[];
    }
  ): Promise<{ webhook: WebhookAlertConfig; signingSecret: string }> {
    if (!userId || !userId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanUser = userId.trim();
    const cleanUrl = String(input.url || '').trim();
    if (!ReverseProxyService.isSafeUrl(cleanUrl)) {
      throw new Error('Webhook URL is invalid or blocked by SSRF security policy');
    }

    const existing = await this.listWebhooks(cleanUser);
    if (existing.length >= 10) {
      throw new Error('Maximum of 10 webhook alert targets allowed per workspace');
    }

    const rawSecret = `td_whsec_${crypto.randomBytes(20).toString('hex')}`;
    const validEvents: AlertEventType[] = ['DESTINATION_DOWN', 'SSL_EXPIRING', 'BOT_SURGE', 'TOKEN_EXPIRED'];
    const events: AlertEventType[] = Array.isArray(input.events) && input.events.length > 0
      ? input.events.filter((e): e is AlertEventType => validEvents.includes(e))
      : ['DESTINATION_DOWN', 'SSL_EXPIRING'];

    const cfg: WebhookAlertConfig = {
      id: `wh_${crypto.randomBytes(6).toString('hex')}`,
      userId: cleanUser,
      name: String(input.name || 'Alert Webhook').trim().slice(0, 80),
      url: cleanUrl,
      channel: input.channel || 'webhook',
      events: events.length > 0 ? events : ['DESTINATION_DOWN'],
      isEnabled: true,
      secretPrefix: `${rawSecret.slice(0, 14)}...`,
      secretHash: crypto.createHash('sha256').update(rawSecret).digest('hex'),
      createdAt: new Date().toISOString(),
    };

    await this.persistWebhooks(cleanUser, [cfg, ...existing]);
    return { webhook: cfg, signingSecret: rawSecret };
  }

  static async deleteWebhook(userId: string, webhookId: string): Promise<boolean> {
    if (!userId || !userId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanUser = userId.trim();
    const existing = await this.listWebhooks(cleanUser);
    const next = existing.filter((w) => w.id !== webhookId);
    if (next.length === existing.length) {
      throw new Error('Webhook configuration not found or unauthorized');
    }
    await this.persistWebhooks(cleanUser, next);
    return true;
  }

  static inspectTlsDaysRemaining(targetUrl: string, timeoutMs = 2500): Promise<number | null> {
    return new Promise((resolve) => {
      try {
        const parsed = new URL(targetUrl);
        if (parsed.protocol !== 'https:') return resolve(null);
        const port = parsed.port ? Number(parsed.port) : 443;
        const socket = tls.connect(
          {
            host: parsed.hostname,
            port,
            servername: parsed.hostname,
            rejectUnauthorized: false,
            timeout: timeoutMs,
          },
          () => {
            try {
              const cert = socket.getPeerCertificate();
              socket.end();
              if (!cert || !cert.valid_to) return resolve(null);
              const expMs = new Date(cert.valid_to).getTime();
              if (!Number.isFinite(expMs)) return resolve(null);
              const days = Math.floor((expMs - Date.now()) / (24 * 60 * 60 * 1000));
              return resolve(days);
            } catch {
              socket.destroy();
              return resolve(null);
            }
          }
        );
        socket.on('error', () => resolve(null));
        socket.on('timeout', () => {
          socket.destroy();
          resolve(null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  static async checkDestinationHealth(
    linkId: string,
    targetUrl: string,
    options: { skipTls?: boolean; userId?: string } = {}
  ): Promise<DestinationHealthCheckResult> {
    const start = Date.now();
    const prev = this.healthCache.get(linkId);
    let statusCode: number | null = null;
    let status: DestinationHealthCheckResult['status'] = 'unknown';
    let errorMsg: string | undefined;
    let sslDaysRemaining: number | null = null;

    if (!ReverseProxyService.isSafeUrl(targetUrl)) {
      const blockedResult: DestinationHealthCheckResult = {
        linkId,
        url: targetUrl,
        status: 'down',
        statusCode: null,
        latencyMs: 0,
        sslDaysRemaining: null,
        error: 'Blocked by SSRF security policy',
        checkedAt: new Date().toISOString(),
        consecutiveFailures: (prev?.consecutiveFailures || 0) + 1,
      };
      this.healthCache.set(linkId, blockedResult);
      return blockedResult;
    }

    try {
      const [httpRes, tlsDays] = await Promise.all([
        ReverseProxyService.fetchWithSsrfGuard(targetUrl, {
          method: 'GET',
          headers: { 'user-agent': '180TrafficDirector-HealthCheck/1.2' },
          timeoutMs: 3500,
        }),
        options.skipTls ? Promise.resolve(null) : this.inspectTlsDaysRemaining(targetUrl, 2000),
      ]);

      statusCode = httpRes.status;
      sslDaysRemaining = tlsDays;

      if (statusCode >= 200 && statusCode < 400) {
        status = sslDaysRemaining !== null && sslDaysRemaining <= 7 ? 'degraded' : 'healthy';
      } else if (statusCode >= 400 && statusCode < 500) {
        status = 'degraded';
        errorMsg = `HTTP ${statusCode}`;
      } else {
        status = 'down';
        errorMsg = `HTTP ${statusCode}`;
      }
    } catch (err: any) {
      status = 'down';
      errorMsg = err?.message || 'Connection failed';
    }

    const consecutiveFailures = status === 'down' ? (prev?.consecutiveFailures || 0) + 1 : 0;
    const result: DestinationHealthCheckResult = {
      linkId,
      url: targetUrl,
      status,
      statusCode,
      latencyMs: Date.now() - start,
      sslDaysRemaining,
      ...(errorMsg ? { error: errorMsg } : {}),
      checkedAt: new Date().toISOString(),
      consecutiveFailures,
    };

    this.healthCache.delete(linkId);
    if (this.healthCache.size >= this.MAX_CACHE_ENTRIES) {
      const oldest = this.healthCache.keys().next().value;
      if (oldest !== undefined) this.healthCache.delete(oldest);
    }
    this.healthCache.set(linkId, result);

    if (options.userId && (status === 'down' || (sslDaysRemaining !== null && sslDaysRemaining <= 7))) {
      const eventType: AlertEventType = status === 'down' ? 'DESTINATION_DOWN' : 'SSL_EXPIRING';
      this.dispatchAlert(options.userId, {
        eventType,
        linkId,
        targetUrl,
        details: result,
      }).catch(() => {});
    }

    return result;
  }

  static getLinkHealthSnapshot(linkId: string): DestinationHealthCheckResult | null {
    return this.healthCache.get(linkId) || null;
  }

  static async dispatchAlert(
    userId: string,
    payload: { eventType: AlertEventType; linkId?: string; targetUrl?: string; details: Record<string, any> },
    transportFn?: (url: string, init: { method: string; headers: Record<string, string>; body: string; timeoutMs: number }) => Promise<{ status: number }>
  ): Promise<{ sent: number; failed: number }> {
    const webhooks = (await this.listWebhooks(userId)).filter(
      (w) => w.isEnabled && w.events.includes(payload.eventType)
    );
    if (webhooks.length === 0) return { sent: 0, failed: 0 };

    let sent = 0;
    let failed = 0;

    for (const wh of webhooks) {
      if (!transportFn && !ReverseProxyService.isSafeUrl(wh.url)) {
        failed++;
        continue;
      }
      const bodyObj = {
        service: '180-traffic-director',
        eventType: payload.eventType,
        linkId: payload.linkId || null,
        targetUrl: payload.targetUrl || null,
        details: payload.details,
        timestamp: new Date().toISOString(),
      };
      const rawBody = JSON.stringify(bodyObj);
      const signature = crypto
        .createHmac('sha256', wh.secretHash)
        .update(rawBody)
        .digest('hex');

      try {
        const res = transportFn
          ? await transportFn(wh.url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-td-alert-signature': signature,
              },
              body: rawBody,
              timeoutMs: 3000,
            })
          : await ReverseProxyService.fetchWithSsrfGuard(wh.url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-td-alert-signature': signature,
              },
              body: rawBody,
              timeoutMs: 3000,
            });
        if (res.status >= 200 && res.status < 300) sent++;
        else failed++;
      } catch (err: any) {
        failed++;
        StructuredLogger.warn(
          'monitor.webhook_dispatch_failed',
          { tenantId: userId, linkId: payload.linkId, errorCategory: 'PROVIDER_FAILURE' },
          err?.message
        );
      }
    }

    return { sent, failed };
  }

  private static sweepTimer: NodeJS.Timeout | null = null;

  /**
   * Starts periodic background destination uptime + TLS cert checks for active Smart Links.
   */
  static startScheduledSweep(intervalMs = 6 * 60 * 60 * 1000): void {
    if (this.sweepTimer) return;
    const runSweep = async () => {
      try {
        const activeLinks = await db.trafficLink.findMany({
          where: { isActive: true },
          select: { id: true, userId: true, fallbackUrl: true },
          take: 50,
        });
        for (const l of activeLinks || []) {
          if (l?.fallbackUrl) {
            await this.checkDestinationHealth(l.id, l.fallbackUrl, { userId: l.userId }).catch(() => {});
          }
        }
      } catch {
        // Non-fatal if DB unavailable during cold start
      }
    };
    this.sweepTimer = setInterval(runSweep, intervalMs);
    this.sweepTimer.unref();
  }

  static resetForTests(): void {
    this.webhooksCache.clear();
    this.healthCache.clear();
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }
}
