import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { parseAndNormalizeIp } from '../utils/ip-address';
import { 
  UpsertPixelConfigDto, 
  PixelConfigResponse, 
  PixelEventDto,
  CapiUserData,
  CapiDestinationInput
} from '../types';
import { MetaDatasetQualityService } from './meta-dataset-quality.service';
import { TrafficLinksService } from './links.service';

/**
 * Universal Multi-Platform Advertising Pixel & Conversions API (CAPI) Service
 * 
 * Manages:
 * 1. Meta Pixel & Meta Conversions API (CAPI v22.0+) with AES-256-GCM token encryption
 * 2. Google Ads (gtag.js) Conversion IDs, Labels, Enhanced Conversions, and Consent Mode v2
 * 3. Dynamic platform switching ('meta' | 'google' | 'both') with multi-tenant user isolation.
 */
export class PixelManagerService {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly IV_LENGTH = 12; // 96 bits for GCM
  private static readonly AUTH_TAG_LENGTH = 16; // 128 bits

  /**
   * Resolves the encryption key dynamically from environment.
   * Derives a strict 32-byte key via SHA-256 to ensure cryptographic compatibility.
   */
  private static warnedJwtFallback = false;

  private static getMasterKey(customKey?: string): Buffer {
    const dedicated = process.env.TRAFFIC_DIRECTOR_SECRET_KEY?.trim();
    const jwtFallback = process.env.JWT_SECRET?.trim();
    const rawKey = customKey || dedicated || jwtFallback;
    if (!rawKey) {
      throw new Error('TRAFFIC_DIRECTOR_SECRET_KEY (or JWT_SECRET) is not configured in environment');
    }
    if (!customKey && !dedicated && jwtFallback && !this.warnedJwtFallback && process.env.NODE_ENV === 'production') {
      this.warnedJwtFallback = true;
      console.warn('[PixelManagerService] TRAFFIC_DIRECTOR_SECRET_KEY is unset; falling back to JWT_SECRET. Configure a dedicated TRAFFIC_DIRECTOR_SECRET_KEY to isolate token vault keys.');
    }
    return crypto.createHash('sha256').update(rawKey).digest();
  }

  private static getLegacyFallbackKey(customKey?: string): Buffer | null {
    if (customKey) return null;
    const dedicated = process.env.TRAFFIC_DIRECTOR_SECRET_KEY?.trim();
    const jwtFallback = process.env.JWT_SECRET?.trim();
    if (dedicated && jwtFallback && dedicated !== jwtFallback) {
      return crypto.createHash('sha256').update(jwtFallback).digest();
    }
    return null;
  }

  // ==========================================
  // 1. CRYPTOGRAPHIC VAULT (AES-256-GCM)
  // ==========================================

  /**
   * Encrypts a Meta CAPI Access Token using AES-256-GCM.
   * Returns a portable serialized string: "ivHex:authTagHex:encryptedHex"
   */
  static encryptToken(plainToken: string, customKey?: string): string {
    if (!plainToken || typeof plainToken !== 'string') return '';
    const key = this.getMasterKey(customKey);
    const iv = crypto.randomBytes(this.IV_LENGTH);

    const cipher = crypto.createCipheriv(this.ALGORITHM, key, iv, {
      authTagLength: this.AUTH_TAG_LENGTH
    });

    let encrypted = cipher.update(plainToken, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
  }

  /**
   * Decrypts an encrypted Meta CAPI Access Token using AES-256-GCM.
   * Guarantees tampering detection via authentication tag validation.
   */
  static decryptToken(cipherPackage: string, customKey?: string): string {
    if (!cipherPackage || typeof cipherPackage !== 'string' || !cipherPackage.includes(':')) {
      return '';
    }

    const tryDecryptWithKey = (key: Buffer): string => {
      const parts = cipherPackage.split(':');
      if (parts.length !== 3) return '';
      const [ivHex, authTagHex, encryptedHex] = parts;
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');
      const decipher = crypto.createDecipheriv(this.ALGORITHM, key, iv, {
        authTagLength: this.AUTH_TAG_LENGTH
      });
      decipher.setAuthTag(authTag);
      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    };

    try {
      return tryDecryptWithKey(this.getMasterKey(customKey));
    } catch (_err) {
      const legacyKey = this.getLegacyFallbackKey(customKey);
      if (legacyKey) {
        try {
          return tryDecryptWithKey(legacyKey);
        } catch {
          return '';
        }
      }
      return '';
    }
  }

  private static readCapiDestinations(value: unknown): Array<{
    pixelId: string;
    tokenEnc?: string;
    tokenLast4?: string;
    testEventCode?: string;
    eventNames: string[];
    enabled: boolean;
  }> {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object' && !Array.isArray(item))
    ).map((item) => ({
      pixelId: typeof item.pixelId === 'string' ? item.pixelId : '',
      tokenEnc: typeof item.tokenEnc === 'string' ? item.tokenEnc : undefined,
      tokenLast4: typeof item.tokenLast4 === 'string' ? item.tokenLast4 : undefined,
      testEventCode: typeof item.testEventCode === 'string' ? item.testEventCode : undefined,
      eventNames: Array.isArray(item.eventNames)
        ? item.eventNames.filter((name): name is string => typeof name === 'string')
        : [],
      enabled: item.enabled === true
    }));
  }

  private static prepareCapiDestinations(
    input: CapiDestinationInput[] | undefined,
    backupPixelIds: string[],
    masterPixelId: string,
    existingValue: unknown
  ): Array<{ pixelId: string; tokenEnc?: string; tokenLast4?: string; testEventCode?: string; eventNames: string[]; enabled: boolean }> {
    const existing = this.readCapiDestinations(existingValue);
    const incoming: Array<{
      pixelId: string;
      accessToken?: string;
      tokenEnc?: string;
      tokenLast4?: string;
      testEventCode?: string;
      eventNames: string[];
      enabled: boolean;
    }> = input === undefined
      ? existing.filter(({ pixelId }) => backupPixelIds.includes(pixelId) && pixelId !== masterPixelId)
        .map(({ pixelId, tokenEnc, tokenLast4, testEventCode, eventNames, enabled }) => ({
          pixelId,
          tokenEnc,
          tokenLast4,
          testEventCode,
          eventNames,
          enabled
        }))
      : input;
    const seen = new Set<string>();

    return incoming.map((destination) => {
      const pixelId = String(destination.pixelId || '').trim();
      if (!/^\d{12,18}$/.test(pixelId)) {
        throw new Error('Each CAPI destination must use a 12-18 digit Meta Pixel ID');
      }
      if (pixelId === masterPixelId || !backupPixelIds.includes(pixelId)) {
        throw new Error('Additional CAPI destinations must match a configured secondary Pixel ID');
      }
      if (seen.has(pixelId)) throw new Error(`Duplicate CAPI destination: ${pixelId}`);
      seen.add(pixelId);

      const eventNames = this.normalizeCapiEventNames(destination.eventNames, pixelId);
      if (destination.enabled && eventNames.length === 0) {
        throw new Error(`Choose at least one event for CAPI destination ${pixelId}`);
      }

      const prior = existing.find((item) => item.pixelId === pixelId);
      const submittedToken = typeof destination.accessToken === 'string'
        ? destination.accessToken.trim()
        : '';
      const tokenEnc = submittedToken && !submittedToken.startsWith('••••')
        ? this.encryptToken(submittedToken)
        : prior?.tokenEnc;
      const tokenLast4 = submittedToken && !submittedToken.startsWith('••••')
        ? submittedToken.slice(-4)
        : prior?.tokenLast4;
      const testEventCode = typeof destination.testEventCode === 'string'
        ? destination.testEventCode.trim()
        : prior?.testEventCode;
      if (destination.enabled && !tokenEnc) {
        throw new Error(`Add an access token before enabling CAPI for Pixel ${pixelId}`);
      }

      return {
        pixelId,
        ...(tokenEnc ? { tokenEnc } : {}),
        ...(tokenLast4 ? { tokenLast4 } : {}),
        ...(testEventCode ? { testEventCode } : {}),
        eventNames,
        enabled: destination.enabled === true
      };
    });
  }

  private static serializeCapiDestinations(value: unknown) {
    return this.readCapiDestinations(value).map((destination) => ({
      pixelId: destination.pixelId,
      hasAccessToken: Boolean(destination.tokenEnc),
      accessTokenMasked: destination.tokenLast4 ? `••••${destination.tokenLast4}` : '',
      testEventCode: destination.testEventCode || '',
      hasTestEventCode: Boolean(destination.testEventCode),
      eventNames: destination.eventNames,
      enabled: destination.enabled
    }));
  }

  private static normalizeCapiEventNames(eventNames: unknown, pixelId: string): string[] {
    if (!Array.isArray(eventNames)) return [];
    const normalized = [...new Set(eventNames.map((name) => String(name).trim()).filter(Boolean))];
    if (normalized.some((name) => name !== '*' && !/^[A-Za-z][A-Za-z0-9 _-]{0,49}$/.test(name))) {
      throw new Error(`CAPI destination ${pixelId} contains an invalid event name`);
    }
    if (normalized.includes('*') && normalized.length > 1) {
      throw new Error(`Use either '*' or explicit event names for CAPI destination ${pixelId}`);
    }
    return normalized;
  }

  // ==========================================
  // 2. USER DATA NORMALIZATION & SHA-256
  // ==========================================

  /**
   * Generates a SHA-256 hash formatted as a lowercased hexadecimal string.
   */
  static hashSha256(value: string): string {
    if (!value || typeof value !== 'string') return '';
    return crypto.createHash('sha256').update(value.trim()).digest('hex');
  }

  /**
   * Normalizes an email address per Meta specification:
   * 1. Trim whitespace
   * 2. Lowercase all characters
   * 3. SHA-256 hash
   */
  static normalizeEmail(email: string): string {
    if (!email || typeof email !== 'string') return '';
    const clean = email.trim().toLowerCase();
    return this.hashSha256(clean);
  }

  /**
   * Normalizes a phone number per Meta specification:
   * 1. Strip all non-numeric characters (+, -, spaces, parentheses)
   * 2. Remove leading zeros
   * 3. Retain international country code
   * 4. SHA-256 hash
   */
  static normalizePhone(phone: string): string {
    if (!phone || typeof phone !== 'string') return '';
    let digits = phone.replace(/\D/g, '');
    digits = digits.replace(/^0+/, '');
    if (!digits) return '';
    return this.hashSha256(digits);
  }

  private static normalizeAlpha(value: string): string {
    return value.normalize('NFC').toLowerCase().replace(/[^\p{L}]/gu, '');
  }

  private static normalizeCountry(value: string): string {
    const clean = value.trim().toLowerCase();
    if (clean === 'uk') return 'gb';
    if (/^[a-z]{2}$/.test(clean)) return clean;
    const countryCodes: Record<string, string> = {
      australia: 'au', bangladesh: 'bd', belgium: 'be', brazil: 'br', canada: 'ca',
      china: 'cn', colombia: 'co', denmark: 'dk', egypt: 'eg', finland: 'fi',
      france: 'fr', germany: 'de', deutschland: 'de', hongkong: 'hk', india: 'in',
      bharat: 'in', indonesia: 'id',
      ireland: 'ie', israel: 'il', italy: 'it', japan: 'jp', malaysia: 'my',
      mexico: 'mx', nepal: 'np', netherlands: 'nl', nigeria: 'ng', norway: 'no',
      pakistan: 'pk', philippines: 'ph', poland: 'pl', portugal: 'pt',
      'great britain': 'gb', england: 'gb', 'new zealand': 'nz', newzealand: 'nz',
      'saudi arabia': 'sa', saudi: 'sa', singapore: 'sg', 'south africa': 'za', southafrica: 'za',
      'south korea': 'kr', spain: 'es', sweden: 'se', switzerland: 'ch',
      thailand: 'th', turkey: 'tr', uae: 'ae', dubai: 'ae',
      'united arab emirates': 'ae', 'united kingdom': 'gb', 'united states': 'us',
      'united states of america': 'us', usa: 'us', vietnam: 'vn'
    };
    const alphaOnly = clean.replace(/[^a-z]/g, '');
    return countryCodes[clean] || (alphaOnly.length === 2 ? alphaOnly : '');
  }

  private static normalizeState(value: string, country?: string): string {
    const clean = value.trim().toLowerCase();
    const countryCode = this.normalizeCountry(country || '');
    if (countryCode && countryCode !== 'us') return clean.replace(/\s+/g, '');
    const states: Record<string, string> = {
      alabama: 'al', alaska: 'ak', arizona: 'az', arkansas: 'ar', california: 'ca',
      colorado: 'co', connecticut: 'ct', delaware: 'de', florida: 'fl', georgia: 'ga',
      hawaii: 'hi', idaho: 'id', illinois: 'il', indiana: 'in', iowa: 'ia',
      kansas: 'ks', kentucky: 'ky', louisiana: 'la', maine: 'me', maryland: 'md',
      massachusetts: 'ma', michigan: 'mi', minnesota: 'mn', mississippi: 'ms',
      missouri: 'mo', montana: 'mt', nebraska: 'ne', nevada: 'nv',
      'new hampshire': 'nh', 'new jersey': 'nj', 'new mexico': 'nm',
      'new york': 'ny', 'north carolina': 'nc', 'north dakota': 'nd', ohio: 'oh',
      oklahoma: 'ok', oregon: 'or', pennsylvania: 'pa', 'rhode island': 'ri',
      'south carolina': 'sc', 'south dakota': 'sd', tennessee: 'tn', texas: 'tx',
      utah: 'ut', vermont: 'vt', virginia: 'va', washington: 'wa',
      'west virginia': 'wv', wisconsin: 'wi', wyoming: 'wy',
      'district of columbia': 'dc'
    };
    return states[clean] || clean.replace(/[^a-z]/g, '');
  }

  private static normalizeDob(value: string): string {
    const clean = value.trim();
    let year = '';
    let month = '';
    let day = '';
    let match = clean.match(/^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})$/);
    if (match) {
      [, year, month, day] = match;
    } else {
      match = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (!match) return '';
      [, month, day, year] = match;
      month = month.padStart(2, '0');
      day = day.padStart(2, '0');
    }

    const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (
      parsed.getUTCFullYear() !== Number(year) ||
      parsed.getUTCMonth() !== Number(month) - 1 ||
      parsed.getUTCDate() !== Number(day)
    ) return '';
    return `${year}${month}${day}`;
  }

  /**
   * Prepares and normalizes client user data for Meta Graph API v22.0+ Conversions API.
   * Maximizes Event Match Quality (EMQ) by mapping all available customer identity keys.
   */
  static normalizeUserData(raw: {
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    externalId?: string;
    gender?: string;
    dob?: string;
    subscriptionId?: string;
    ipAddress?: string;
    userAgent?: string;
    fbp?: string;
    fbc?: string;
  }): CapiUserData {
    const result: CapiUserData = {};

    if (raw.email) {
      const hashedEm = this.normalizeEmail(raw.email);
      if (hashedEm) result.em = [hashedEm];
    }

    if (raw.phone) {
      const hashedPh = this.normalizePhone(raw.phone);
      if (hashedPh) result.ph = [hashedPh];
    }

    if (raw.firstName) {
      const hashedFn = this.hashSha256(this.normalizeAlpha(raw.firstName));
      if (hashedFn) result.fn = [hashedFn];
    }

    if (raw.lastName) {
      const hashedLn = this.hashSha256(this.normalizeAlpha(raw.lastName));
      if (hashedLn) result.ln = [hashedLn];
    }

    if (raw.city) {
      const hashedCt = this.hashSha256(this.normalizeAlpha(raw.city));
      if (hashedCt) result.ct = [hashedCt];
    }

    if (raw.state) {
      const hashedSt = this.hashSha256(this.normalizeState(raw.state, raw.country));
      if (hashedSt) result.st = [hashedSt];
    }

    if (raw.postalCode) {
      let postalCode = raw.postalCode.trim().toLowerCase().replace(/\s/g, '');
      if (this.normalizeCountry(raw.country || '') === 'us') {
        postalCode = postalCode.replace(/^(\d{5})-?\d{4}$/, '$1');
      }
      const hashedZp = this.hashSha256(postalCode);
      if (hashedZp) result.zp = [hashedZp];
    }

    if (raw.country) {
      const hashedCountry = this.hashSha256(this.normalizeCountry(raw.country));
      if (hashedCountry) result.country = [hashedCountry];
    }

    if (raw.externalId) {
      const hashedExt = this.hashSha256(raw.externalId.trim());
      if (hashedExt) result.external_id = [hashedExt];
    }

    if (raw.gender) {
      const gender = raw.gender.trim().toLowerCase();
      const normalizedGender = /^(f|female|woman|women)$/.test(gender)
        ? 'f'
        : /^(m|male|man|men)$/.test(gender)
          ? 'm'
          : '';
      if (normalizedGender) result.ge = [this.hashSha256(normalizedGender)];
    }

    if (raw.dob) {
      const normalizedDob = this.normalizeDob(raw.dob);
      if (normalizedDob) result.db = [this.hashSha256(normalizedDob)];
    }

    if (raw.subscriptionId) {
      const subscriptionId = raw.subscriptionId.trim();
      if (subscriptionId) result.subscription_id = subscriptionId;
    }

    if (raw.ipAddress) {
      const parsedIp = parseAndNormalizeIp(raw.ipAddress);
      if (
        parsedIp.valid &&
        !['loopback', 'private', 'linkLocal', 'uniqueLocal', 'unspecified', 'broadcast'].includes(parsedIp.specialRange || '')
      ) {
        result.client_ip_address = parsedIp.ip;
      }
    }

    if (raw.userAgent) {
      result.client_user_agent = raw.userAgent.trim();
    }

    if (raw.fbp) {
      result.fbp = raw.fbp.trim();
    }

    if (raw.fbc) {
      result.fbc = raw.fbc.trim();
    }

    return result;
  }

  // ==========================================
  // 3. PIXEL CONFIGURATION CRUD
  // ==========================================

  /**
   * Validates if a string looks like a standard Meta Pixel ID (numeric, 12-18 digits).
   */
  static validatePixelId(pixelId: string): boolean {
    if (!pixelId || typeof pixelId !== 'string') return false;
    const clean = pixelId.trim();
    return /^\d{12,18}$/.test(clean);
  }

  /**
   * Validates if a string matches Google Conversion ID format (AW-XXXXXXXXX or digits).
   */
  static validateGoogleConversionId(googleId: string): boolean {
    if (!googleId || typeof googleId !== 'string') return false;
    const clean = googleId.trim().toUpperCase();
    return /^AW-\d{6,15}$/.test(clean) || /^\d{6,15}$/.test(clean);
  }

  /**
   * Validates if a string matches a Google Ads conversion action label.
   * e.g. "AW-123456789/AbC_DeFg123" or action label suffix "AbC_DeFg123"
   */
  static validateConversionLabel(label: string): boolean {
    if (!label || typeof label !== 'string') return false;
    const clean = label.trim();
    return /^(AW-\d{6,15}\/)?[A-Za-z0-9_-]{3,50}$/.test(clean);
  }

  /**
   * Retrieves the pixel configuration for a link, guaranteeing user isolation.
   */
  static async getPixelConfig(linkId: string, userId: string): Promise<PixelConfigResponse | null> {
    if (!linkId) return null;

    // Multi-tenant check on link ownership
    const link = await prisma.trafficLink.findFirst({
      where: { id: linkId, userId },
      include: {
        pixelConfig: {
          include: {
            events: {
              orderBy: { createdAt: 'asc' }
            }
          }
        }
      }
    });

    if (!link || !link.pixelConfig) {
      return null;
    }

    const cfg = link.pixelConfig;

    return {
      id: cfg.id,
      linkId: cfg.linkId,
      userId: cfg.userId,
      activePlatform: (cfg.activePlatform as any) || 'both',
      masterPixelId: cfg.masterPixelId,
      backupPixelIds: cfg.backupPixelIds || [],
      hasCapiToken: Boolean(cfg.capiTokenEnc && cfg.capiTokenEnc.length > 0),
      capiDestinations: this.serializeCapiDestinations(cfg.capiDestinations),
      masterCapiEventNames: cfg.masterCapiEventNames || [],
      capiSendAllEvents: (cfg as any).capiSendAllEvents ?? true,
      capiUserDataFields: Array.isArray((cfg as any).capiUserDataFields) && (cfg as any).capiUserDataFields.length > 0
        ? (cfg as any).capiUserDataFields
        : ['*'],
      testEventCode: cfg.testEventCode,
      enableCapi: cfg.enableCapi,
      enableLdu: cfg.enableLdu,
      googleConversionId: cfg.googleConversionId,
      googleConversionLabels: (cfg.googleConversionLabels as any) || null,
      enableGoogleEnhancedConversions: cfg.enableGoogleEnhancedConversions,
      enableGoogleConsentMode: cfg.enableGoogleConsentMode,
      googleDefaultConsent: cfg.googleDefaultConsent,
      fireOnBots: cfg.fireOnBots,
      trackPageViews: cfg.trackPageViews,
      trackOutbound: cfg.trackOutbound,
      autoInjectPixel: (cfg as any).autoInjectPixel ?? true,
      events: (cfg.events || []).map((e: any) => ({
        id: e.id,
        eventName: e.eventName,
        triggerType: e.triggerType,
        selector: e.selector || undefined,
        urlPattern: e.urlPattern || undefined,
        eventValueKey: e.eventValueKey || undefined,
        currency: e.currency,
        isEnabled: e.isEnabled
      })),
      createdAt: cfg.createdAt,
      updatedAt: cfg.updatedAt
    };
  }

  static async getPixelHealthMetrics(linkId: string, userId: string) {
    const link = await prisma.trafficLink.findFirst({
      where: { id: linkId, userId },
      include: { pixelConfig: { include: { events: true } } }
    });
    if (!link) return null;

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const allLogs = await prisma.trafficPixelLog.findMany({
      where: { linkId, userId, timestamp: { gte: since } },
      orderBy: { timestamp: 'desc' },
      take: 5000
    });
    const logs = allLogs.filter(log => log.platform === 'meta');
    const googleLogs = allLogs.filter(log => log.platform === 'google');
    const deduplicated = logs.filter(log => log.capiStatus === 'deduplicated').length;
    const capiEvents = logs.filter(log => log.capiFired);
    const browserCapiPairs = capiEvents.filter(log => log.browserFired).length;
    const enabledEvents = new Set<string>(
      (link.pixelConfig?.events || [])
        .filter((event: any) => event.isEnabled)
        .map((event: any) => String(event.eventName))
    );
    if (link.pixelConfig?.trackPageViews) enabledEvents.add('PageView');

    // Resolve Forms connected to this Project Link so Pixel Manager counts & surfaces form conversions
    let connectedForms: Array<{
      id: string;
      title: string;
      slug: string;
      formCode: string | null;
      isActive: boolean;
      eventName: string;
      submissionsCount: number;
      viewsCount: number;
    }> = [];
    try {
      const formDelegate = (prisma as any).form;
      if (formDelegate?.findMany) {
        const userForms = await formDelegate.findMany({
          where: { userId },
          select: {
            id: true,
            title: true,
            slug: true,
            formCode: true,
            isActive: true,
            viewsCount: true,
            settings: true,
            _count: { select: { submissions: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 500,
        });
        connectedForms = (Array.isArray(userForms) ? userForms : [])
          .filter((f: any) => f?.settings?.linkedTrafficLinkId === linkId)
          .map((f: any) => {
            const evtName = String(
              f?.settings?.pixelEventName ||
              f?.settings?.metaCapi?.eventName ||
              'Lead'
            ).trim() || 'Lead';
            enabledEvents.add(evtName);
            return {
              id: f.id,
              title: f.title,
              slug: f.slug,
              formCode: f.formCode || null,
              isActive: Boolean(f.isActive),
              eventName: evtName,
              submissionsCount: f._count?.submissions || 0,
              viewsCount: f.viewsCount || 0,
            };
          });
      }
    } catch {
      connectedForms = [];
    }

    const formLogs = allLogs.filter((log) => String(log.deliverySource || '').startsWith('form_'));
    const formConversionsSummary = {
      totalConnectedForms: connectedForms.length,
      totalFormSubmissions: connectedForms.reduce((acc, f) => acc + f.submissionsCount, 0),
      formPixelEventsCount: formLogs.length,
      formCapiSentCount: formLogs.filter((l) => l.capiFired).length,
      lastFormConversionAt: formLogs[0]?.timestamp ?? null,
    };

    const observedEvents = new Set(allLogs.map(log => log.eventName));
    const coveredEvents = [...enabledEvents].filter(name => observedEvents.has(name)).length;
    const signalLogs = logs.length > 0 ? logs : allLogs;
    const signalEvents = signalLogs.filter(log => Boolean(log.fbp || log.fbc || log.ipAddress || log.userAgent)).length;
    const latestEventAt = allLogs[0]?.timestamp ?? null;
    const config = link.pixelConfig;
    const qualityTargets = config
      ? [
          ...(config.masterPixelId ? [{
            pixelId: config.masterPixelId,
            tokenEnc: config.capiTokenEnc
          }] : []),
          ...this.readCapiDestinations(config.capiDestinations)
            .filter((destination) => destination.enabled)
            .map((destination) => ({
              pixelId: destination.pixelId,
              tokenEnc: destination.tokenEnc
            }))
        ]
      : [];
    const metaDatasetQualityDestinations = await Promise.all(qualityTargets.map(async (target) => {
      const accessToken = target.tokenEnc ? this.decryptToken(target.tokenEnc) : '';
      if (!accessToken) {
        return {
          pixelId: target.pixelId,
          status: 'unavailable' as const,
          apiVersion: process.env.META_DATASET_QUALITY_API_VERSION || 'v27.0',
          fetchedAt: new Date().toISOString(),
          events: [],
          metaStatsStatus: 'unavailable' as const,
          metaStatsEvents: [] as Array<{ eventName: string; count: number }>,
          metaTotalEvents: 0,
          error: 'A valid CAPI access token is not configured for this dataset.'
        };
      }
      const [quality, stats] = await Promise.all([
        MetaDatasetQualityService.getDatasetQuality(target.pixelId, accessToken),
        MetaDatasetQualityService.getPixelEventStats(target.pixelId, accessToken, 30)
      ]);
      return {
        pixelId: target.pixelId,
        ...quality,
        metaStatsStatus: stats.status,
        metaStatsEvents: stats.events,
        metaTotalEvents: stats.totalEvents
      };
    }));
    const metaDatasetQuality = metaDatasetQualityDestinations.find(
      (target) => target.pixelId === config?.masterPixelId
    ) || {
      status: 'unavailable' as const,
      apiVersion: process.env.META_DATASET_QUALITY_API_VERSION || 'v27.0',
      fetchedAt: new Date().toISOString(),
      events: [],
      metaStatsStatus: 'unavailable' as const,
      metaStatsEvents: [] as Array<{ eventName: string; count: number }>,
      metaTotalEvents: 0,
      error: 'Configure a Meta Pixel ID and CAPI access token to load Meta Dataset Quality metrics.'
    };

    // Build Meta Events Manager-style per-event breakdown merging local browser/CAPI + Google + Meta direct metrics
    const metaQualityByEvent = new Map<string, (typeof metaDatasetQuality.events)[number]>();
    for (const ev of metaDatasetQuality.events || []) {
      metaQualityByEvent.set(ev.eventName, ev);
    }
    const metaStatsByEvent = new Map<string, number>();
    for (const ev of metaDatasetQuality.metaStatsEvents || []) {
      metaStatsByEvent.set(ev.eventName, ev.count);
    }

    const breakdownMap = new Map<string, {
      eventName: string;
      totalCount: number;
      metaCount: number;
      googleCount: number;
      browserCount: number;
      capiCount: number;
      botSuppressedCount: number;
      signalCount: number;
      lastSeenAt: Date | null;
    }>();

    const ensureBucket = (name: string) => {
      let bucket = breakdownMap.get(name);
      if (!bucket) {
        bucket = {
          eventName: name,
          totalCount: 0,
          metaCount: 0,
          googleCount: 0,
          browserCount: 0,
          capiCount: 0,
          botSuppressedCount: 0,
          signalCount: 0,
          lastSeenAt: null
        };
        breakdownMap.set(name, bucket);
      }
      return bucket;
    };

    for (const evName of enabledEvents) {
      ensureBucket(evName);
    }
    for (const evName of metaStatsByEvent.keys()) {
      ensureBucket(evName);
    }
    for (const log of allLogs) {
      const bucket = ensureBucket(log.eventName);
      bucket.totalCount += 1;
      if (log.platform === 'meta') bucket.metaCount += 1;
      if (log.platform === 'google') bucket.googleCount += 1;
      if (log.browserFired) bucket.browserCount += 1;
      if (log.capiFired) bucket.capiCount += 1;
      if (log.isBotFiltered) bucket.botSuppressedCount += 1;
      if (log.fbp || log.fbc || log.ipAddress || log.userAgent) bucket.signalCount += 1;
      if (!bucket.lastSeenAt || log.timestamp > bucket.lastSeenAt) {
        bucket.lastSeenAt = log.timestamp;
      }
    }

    const eventBreakdown = [...breakdownMap.values()]
      .map((b) => {
        const mq = metaQualityByEvent.get(b.eventName);
        const metaReportedCount = metaStatsByEvent.get(b.eventName) ?? null;
        return {
          eventName: b.eventName,
          totalCount: b.totalCount,
          metaCount: b.metaCount,
          googleCount: b.googleCount,
          browserCount: b.browserCount,
          capiCount: b.capiCount,
          botSuppressedCount: b.botSuppressedCount,
          matchSignalPct: b.totalCount ? Math.round((b.signalCount / b.totalCount) * 100) : 0,
          dedupRatePct: b.capiCount ? Math.round((Math.min(b.browserCount, b.capiCount) / b.capiCount) * 100) : 0,
          lastSeenAt: b.lastSeenAt,
          metaReportedCount,
          metaEmqScore: mq?.eventMatchQualityScore ?? null,
          metaCoveragePct: mq?.eventCoveragePct ?? null,
          metaDedupPct: mq?.eventIdDedupCoveragePct ?? null,
          metaFreshness: mq?.dataFreshness ?? null
        };
      })
      .sort((a, b) => (b.totalCount + (b.metaReportedCount || 0)) - (a.totalCount + (a.metaReportedCount || 0)));

    return {
      windowDays: 30,
      eventMatchSignalCoveragePct: signalLogs.length ? Math.round(signalEvents / signalLogs.length * 100) : 0,
      deduplicationRatePct: capiEvents.length ? Math.round(browserCapiPairs / capiEvents.length * 100) : 0,
      duplicateAttemptsPrevented: deduplicated,
      dataFreshnessMs: latestEventAt ? Math.max(0, Date.now() - latestEventAt.getTime()) : null,
      eventCoveragePct: enabledEvents.size ? Math.round(coveredEvents / enabledEvents.size * 100) : 0,
      eventsReceived: allLogs.length,
      latestEventAt,
      enabledEventCount: enabledEvents.size,
      observedEventCount: coveredEvents,
      platformSummary: {
        meta: {
          pixelId: config?.masterPixelId || null,
          totalEvents: logs.length,
          browserEvents: logs.filter(l => l.browserFired).length,
          capiEvents: capiEvents.length,
          metaDirectTotalEvents: metaDatasetQuality.metaTotalEvents || 0
        },
        google: {
          conversionId: config?.googleConversionId || null,
          totalEvents: googleLogs.length,
          gtagDispatchedEvents: googleLogs.filter(l => l.capiStatus === 'gtag_dispatched').length
        }
      },
      eventBreakdown,
      connectedForms,
      formConversionsSummary,
      metaDatasetQuality,
      metaDatasetQualityDestinations
    };
  }

  /**
   * Upserts the pixel configuration for a link, encrypting any newly provided CAPI token.
   */
  static async upsertPixelConfig(userId: string, dto: UpsertPixelConfigDto): Promise<PixelConfigResponse> {
    if (!userId) throw new Error('User ID is required');
    if (!dto.linkId) throw new Error('Link ID is required');

    const activePlatform = dto.activePlatform || 'both';

    // 1. Validate platform-specific IDs
    let cleanMaster = (dto.masterPixelId || '').trim();
    let cleanGoogleId = (dto.googleConversionId || '').trim();
    if (cleanGoogleId && !cleanGoogleId.toUpperCase().startsWith('AW-') && /^\d+$/.test(cleanGoogleId)) {
      cleanGoogleId = `AW-${cleanGoogleId}`;
    }

    if (activePlatform === 'meta' && !cleanMaster) {
      throw new Error('Master Meta Pixel ID is required for Meta Ads');
    }
    if (activePlatform === 'google' && !cleanGoogleId) {
      throw new Error('Google Conversion ID (AW-XXXXX) is required for Google Ads');
    }
    if (activePlatform === 'both' && !cleanMaster && !cleanGoogleId) {
      throw new Error('Please configure at least one Meta Pixel ID or Google Conversion ID');
    }

    // 2. Validate multi-tenant access to link
    const link = await prisma.trafficLink.findFirst({
      where: { id: dto.linkId, userId }
    });

    if (!link) {
      throw new Error('Smart Link not found or access denied');
    }

    // 3. Clean backup pixel IDs
    const cleanBackups = [...new Set((dto.backupPixelIds || [])
      .map(p => p.trim())
      .filter(p => p.length > 0 && p !== cleanMaster))];
    if (cleanBackups.some((pixelId) => !/^\d{12,18}$/.test(pixelId))) {
      throw new Error('Each secondary Meta Pixel ID must be a 12-18 digit number');
    }

    // 4. Handle CAPI Token Encryption
    let capiTokenEnc: string | undefined = undefined;
    if (dto.capiToken && dto.capiToken.trim()) {
      capiTokenEnc = this.encryptToken(dto.capiToken.trim());
    }

    // 5. Existing config check
    const existing = await prisma.trafficPixelConfig.findUnique({
      where: { linkId: dto.linkId }
    });
    const capiDestinations = this.prepareCapiDestinations(
      dto.capiDestinations,
      cleanBackups,
      cleanMaster,
      existing?.capiDestinations
    );
    const masterCapiEventNames = dto.masterCapiEventNames === undefined
      ? existing?.masterCapiEventNames || []
      : this.normalizeCapiEventNames(dto.masterCapiEventNames, cleanMaster || 'primary pixel');
    const capiSendAllEvents = dto.capiSendAllEvents !== undefined
      ? Boolean(dto.capiSendAllEvents)
      : ((existing as any)?.capiSendAllEvents ?? true);

    const allowedUserFields = new Set([
      '*',
      'em', 'ph', 'fn', 'ln', 'ct', 'st', 'zp', 'country', 'ge', 'db',
      'external_id', 'subscription_id', 'client_ip_address', 'client_user_agent', 'fbp', 'fbc',
    ]);
    const capiUserDataFields = dto.capiUserDataFields !== undefined
      ? Array.from(new Set(
          (Array.isArray(dto.capiUserDataFields) ? dto.capiUserDataFields : [])
            .map((item) => String(item).trim())
            .filter((item) => allowedUserFields.has(item))
        ))
      : ((existing as any)?.capiUserDataFields?.length ? (existing as any).capiUserDataFields : ['*']);
    const normalizedUserDataFields = capiUserDataFields.length > 0 ? capiUserDataFields : ['*'];

    if (dto.masterCapiEventNames !== undefined && dto.enableCapi !== false && !capiSendAllEvents && masterCapiEventNames.length === 0) {
      throw new Error('Choose at least one event for the primary CAPI destination');
    }

    let savedConfig: any;

    if (existing) {
      const updateData: any = {
        activePlatform,
        masterPixelId: cleanMaster || null,
        backupPixelIds: cleanBackups,
        capiDestinations,
        masterCapiEventNames,
        capiSendAllEvents,
        capiUserDataFields: normalizedUserDataFields,
        testEventCode: dto.testEventCode !== undefined ? (dto.testEventCode?.trim() || null) : existing.testEventCode,
        enableCapi: dto.enableCapi !== undefined ? dto.enableCapi : existing.enableCapi,
        enableLdu: dto.enableLdu !== undefined ? dto.enableLdu : existing.enableLdu,
        googleConversionId: cleanGoogleId || null,
        googleConversionLabels: dto.googleConversionLabels !== undefined ? dto.googleConversionLabels : existing.googleConversionLabels,
        enableGoogleEnhancedConversions: dto.enableGoogleEnhancedConversions !== undefined ? dto.enableGoogleEnhancedConversions : existing.enableGoogleEnhancedConversions,
        enableGoogleConsentMode: dto.enableGoogleConsentMode !== undefined ? dto.enableGoogleConsentMode : existing.enableGoogleConsentMode,
        googleDefaultConsent: dto.googleDefaultConsent || existing.googleDefaultConsent || 'granted',
        fireOnBots: dto.fireOnBots !== undefined ? dto.fireOnBots : existing.fireOnBots,
        trackPageViews: dto.trackPageViews !== undefined ? dto.trackPageViews : existing.trackPageViews,
        trackOutbound: dto.trackOutbound !== undefined ? dto.trackOutbound : existing.trackOutbound,
        autoInjectPixel: dto.autoInjectPixel !== undefined ? Boolean(dto.autoInjectPixel) : ((existing as any).autoInjectPixel ?? true)
      };

      if (capiTokenEnc !== undefined) {
        updateData.capiTokenEnc = capiTokenEnc;
      }

      savedConfig = await prisma.trafficPixelConfig.update({
        where: { id: existing.id },
        data: updateData,
        include: { events: true }
      });
    } else {
      savedConfig = await prisma.trafficPixelConfig.create({
        data: {
          linkId: dto.linkId,
          userId,
          activePlatform,
          masterPixelId: cleanMaster || null,
          backupPixelIds: cleanBackups,
          capiDestinations,
          masterCapiEventNames,
          capiSendAllEvents,
          capiUserDataFields: normalizedUserDataFields,
          capiTokenEnc: capiTokenEnc || null,
          testEventCode: dto.testEventCode?.trim() || null,
          enableCapi: dto.enableCapi !== undefined ? dto.enableCapi : true,
          enableLdu: dto.enableLdu !== undefined ? dto.enableLdu : false,
          googleConversionId: cleanGoogleId || null,
          googleConversionLabels: dto.googleConversionLabels || null,
          enableGoogleEnhancedConversions: dto.enableGoogleEnhancedConversions !== undefined ? dto.enableGoogleEnhancedConversions : true,
          enableGoogleConsentMode: dto.enableGoogleConsentMode !== undefined ? dto.enableGoogleConsentMode : true,
          googleDefaultConsent: dto.googleDefaultConsent || 'granted',
          fireOnBots: dto.fireOnBots !== undefined ? dto.fireOnBots : false,
          trackPageViews: dto.trackPageViews !== undefined ? dto.trackPageViews : true,
          trackOutbound: dto.trackOutbound !== undefined ? dto.trackOutbound : true,
          autoInjectPixel: dto.autoInjectPixel !== undefined ? Boolean(dto.autoInjectPixel) : true
        },
        include: { events: true }
      });
    }

    // 6. Handle event definitions if provided
    if (Array.isArray(dto.events)) {
      await prisma.trafficPixelEvent.deleteMany({
        where: { configId: savedConfig.id }
      });

      if (dto.events.length > 0) {
        await prisma.trafficPixelEvent.createMany({
          data: dto.events.map(e => ({
            configId: savedConfig.id,
            eventName: e.eventName.trim(),
            triggerType: e.triggerType,
            selector: e.selector?.trim() || null,
            urlPattern: e.urlPattern?.trim() || null,
            eventValueKey: e.eventValueKey?.trim() || null,
            currency: e.currency?.trim() || 'USD',
            isEnabled: e.isEnabled !== false
          }))
        });
      }

      savedConfig = await prisma.trafficPixelConfig.findUnique({
        where: { id: savedConfig.id },
        include: { events: true }
      });
    }

    const ownerLink = await prisma.trafficLink.findFirst({
      where: { id: dto.linkId, userId },
      select: { slug: true, customDomain: true }
    });
    if (ownerLink?.slug) {
      TrafficLinksService.invalidateLinkCache(ownerLink.slug, ownerLink.customDomain || undefined);
    }

    return {
      id: savedConfig.id,
      linkId: savedConfig.linkId,
      userId: savedConfig.userId,
      activePlatform: (savedConfig.activePlatform as any) || 'both',
      masterPixelId: savedConfig.masterPixelId,
      backupPixelIds: savedConfig.backupPixelIds || [],
      hasCapiToken: Boolean(savedConfig.capiTokenEnc && savedConfig.capiTokenEnc.length > 0),
      capiDestinations: this.serializeCapiDestinations(savedConfig.capiDestinations),
      masterCapiEventNames: savedConfig.masterCapiEventNames || [],
      capiSendAllEvents: (savedConfig as any).capiSendAllEvents ?? true,
      capiUserDataFields: Array.isArray((savedConfig as any).capiUserDataFields) && (savedConfig as any).capiUserDataFields.length > 0
        ? (savedConfig as any).capiUserDataFields
        : ['*'],
      testEventCode: savedConfig.testEventCode,
      enableCapi: savedConfig.enableCapi,
      enableLdu: savedConfig.enableLdu,
      googleConversionId: savedConfig.googleConversionId,
      googleConversionLabels: (savedConfig.googleConversionLabels as any) || null,
      enableGoogleEnhancedConversions: savedConfig.enableGoogleEnhancedConversions,
      enableGoogleConsentMode: savedConfig.enableGoogleConsentMode,
      googleDefaultConsent: savedConfig.googleDefaultConsent,
      fireOnBots: savedConfig.fireOnBots,
      trackPageViews: savedConfig.trackPageViews,
      trackOutbound: savedConfig.trackOutbound,
      autoInjectPixel: (savedConfig as any).autoInjectPixel ?? true,
      events: (savedConfig.events || []).map((e: any) => ({
        id: e.id,
        eventName: e.eventName,
        triggerType: e.triggerType,
        selector: e.selector || undefined,
        urlPattern: e.urlPattern || undefined,
        eventValueKey: e.eventValueKey || undefined,
        currency: e.currency,
        isEnabled: e.isEnabled
      })),
      createdAt: savedConfig.createdAt,
      updatedAt: savedConfig.updatedAt
    };
  }

  /**
   * Deletes pixel configuration for a link.
   */
  static async deletePixelConfig(linkId: string, userId: string): Promise<boolean> {
    const link = await prisma.trafficLink.findFirst({
      where: { id: linkId, userId },
      include: { pixelConfig: true }
    });

    if (!link || !link.pixelConfig) return false;

    await prisma.trafficPixelConfig.delete({
      where: { id: link.pixelConfig.id }
    });

    if (link.slug) {
      TrafficLinksService.invalidateLinkCache(link.slug, link.customDomain || undefined);
    }

    return true;
  }
}
