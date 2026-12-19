import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { delCache, getCache, setCache } from '@workspace/backend-infra';

export type DeveloperApiScope =
  | 'evaluate:read'
  | 'links:read'
  | 'links:write'
  | 'analytics:read'
  | 'postbacks:write'
  | 'monitor:read'
  | 'forms:read'
  | 'forms:write'
  | 'forms:schema';

export const ALL_DEVELOPER_SCOPES: DeveloperApiScope[] = [
  'evaluate:read',
  'links:read',
  'links:write',
  'analytics:read',
  'postbacks:write',
  'monitor:read',
  'forms:read',
  'forms:write',
  'forms:schema',
];

export interface StoredApiKeyRecord {
  id: string;
  userId: string;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: DeveloperApiScope[];
  createdAt: string;
  lastUsedAt?: string | null;
}

export type PublicApiKeyView = Omit<StoredApiKeyRecord, 'keyHash'>;

const db = prisma as any;

/**
 * Manages scoped machine-to-machine API keys (`td_live_...`) for server integrations,
 * WordPress/PHP origins, S2S affiliate postbacks, and automation clients.
 *
 * Keys are stored as SHA-256 digests only; raw secrets are returned once at creation.
 */
export class DeveloperApiKeyService {
  private static userKeysCache = new Map<string, StoredApiKeyRecord[]>();
  private static hashIndex = new Map<string, StoredApiKeyRecord>();
  private static readonly PREFIX = 'td_live_';

  private static hashKey(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private static toPublicView(record: StoredApiKeyRecord): PublicApiKeyView {
    return {
      id: record.id,
      userId: record.userId,
      name: record.name,
      prefix: record.prefix,
      scopes: record.scopes,
      createdAt: record.createdAt,
      lastUsedAt: record.lastUsedAt || null,
    };
  }

  private static indexUserKeys(userId: string, records: StoredApiKeyRecord[]): void {
    this.userKeysCache.set(userId, records);
    for (const r of records) {
      this.hashIndex.set(r.keyHash, r);
    }
  }

  private static async persistUserKeys(userId: string, records: StoredApiKeyRecord[]): Promise<void> {
    this.indexUserKeys(userId, records);
    if (process.env.REDIS_URL?.trim()) {
      await setCache(`td:devkeys:user:${userId}`, records, 86400 * 90).catch(() => {});
      await Promise.all(
        records.map((r) => setCache(`td:devkey:hash:${r.keyHash}`, r, 86400 * 90).catch(() => {}))
      );
    }
    try {
      const user = await db.user.findUnique({ where: { id: userId }, select: { socialLinks: true } });
      if (user) {
        const current = user.socialLinks && typeof user.socialLinks === 'object' ? user.socialLinks : {};
        await db.user.update({
          where: { id: userId },
          data: {
            socialLinks: {
              ...current,
              _tdDeveloperKeys: records,
            },
          },
        });
      }
    } catch {
      // Non-fatal in offline/mocked environments
    }
  }

  static async listKeys(userId: string): Promise<PublicApiKeyView[]> {
    if (!userId || !userId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanUser = userId.trim();

    if (this.userKeysCache.has(cleanUser)) {
      return (this.userKeysCache.get(cleanUser) || []).map((r) => this.toPublicView(r));
    }

    if (process.env.REDIS_URL?.trim()) {
      const fromRedis = await getCache(`td:devkeys:user:${cleanUser}`).catch(() => null);
      if (Array.isArray(fromRedis)) {
        this.indexUserKeys(cleanUser, fromRedis);
        return fromRedis.map((r: StoredApiKeyRecord) => this.toPublicView(r));
      }
    }

    try {
      const user = await db.user.findUnique({ where: { id: cleanUser }, select: { socialLinks: true } });
      const persisted = user?.socialLinks?._tdDeveloperKeys;
      if (Array.isArray(persisted)) {
        this.indexUserKeys(cleanUser, persisted);
        return persisted.map((r: StoredApiKeyRecord) => this.toPublicView(r));
      }
    } catch {}

    return [];
  }

  static async createKey(
    userId: string,
    input: { name: string; scopes?: DeveloperApiScope[] }
  ): Promise<{ key: PublicApiKeyView; secret: string }> {
    if (!userId || !userId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanUser = userId.trim();
    const cleanName = String(input.name || '').trim();
    if (!cleanName) throw new Error('API key name is required');

    const requestedScopes = Array.isArray(input.scopes) && input.scopes.length > 0
      ? input.scopes.filter((s): s is DeveloperApiScope => ALL_DEVELOPER_SCOPES.includes(s))
      : [...ALL_DEVELOPER_SCOPES];
    if (requestedScopes.length === 0) {
      throw new Error('At least one valid API scope is required');
    }

    await this.listKeys(cleanUser);
    const existing = this.userKeysCache.get(cleanUser) || [];
    if (existing.length >= 25) {
      throw new Error('Maximum of 25 active API keys reached per workspace');
    }

    const rawSecret = `${this.PREFIX}${crypto.randomBytes(24).toString('hex')}`;
    const record: StoredApiKeyRecord = {
      id: `key_${crypto.randomBytes(8).toString('hex')}`,
      userId: cleanUser,
      name: cleanName.slice(0, 80),
      prefix: `${rawSecret.slice(0, 14)}...`,
      keyHash: this.hashKey(rawSecret),
      scopes: requestedScopes,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };

    const next = [record, ...existing];
    await this.persistUserKeys(cleanUser, next);
    return { key: this.toPublicView(record), secret: rawSecret };
  }

  static async revokeKey(userId: string, keyId: string): Promise<boolean> {
    if (!userId || !userId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanUser = userId.trim();
    await this.listKeys(cleanUser);
    const existing = this.userKeysCache.get(cleanUser) || [];
    const target = existing.find((k) => k.id === keyId);
    if (!target) {
      throw new Error('API key not found or unauthorized');
    }

    this.hashIndex.delete(target.keyHash);
    if (process.env.REDIS_URL?.trim()) {
      await delCache(`td:devkey:hash:${target.keyHash}`).catch(() => {});
    }
    const next = existing.filter((k) => k.id !== keyId);
    await this.persistUserKeys(cleanUser, next);
    return true;
  }

  static isApiKeyFormat(token: string): boolean {
    return typeof token === 'string' && token.startsWith(this.PREFIX) && token.length >= 32;
  }

  static async authenticate(
    rawToken: string,
    requiredScope?: DeveloperApiScope
  ): Promise<{ userId: string; keyId: string; scopes: DeveloperApiScope[] } | null> {
    if (!this.isApiKeyFormat(rawToken)) return null;
    const candidateHash = this.hashKey(rawToken);
    let record = this.hashIndex.get(candidateHash) || null;

    if (!record && process.env.REDIS_URL?.trim()) {
      const fromRedis = await getCache(`td:devkey:hash:${candidateHash}`).catch(() => null);
      if (fromRedis && typeof fromRedis.keyHash === 'string') {
        record = fromRedis as StoredApiKeyRecord;
        this.hashIndex.set(candidateHash, record);
      }
    }

    if (!record) return null;

    try {
      const a = Buffer.from(record.keyHash, 'hex');
      const b = Buffer.from(candidateHash, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return null;
      }
    } catch {
      return null;
    }

    if (requiredScope && !record.scopes.includes(requiredScope)) {
      return null;
    }

    record.lastUsedAt = new Date().toISOString();
    return {
      userId: record.userId,
      keyId: record.id,
      scopes: record.scopes,
    };
  }

  static resetForTests(): void {
    this.userKeysCache.clear();
    this.hashIndex.clear();
  }
}
