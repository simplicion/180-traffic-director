import crypto from 'crypto';
import { prisma } from '@workspace/db';

const db = prisma as any;

export interface FormMetaCapiSettings {
  enabled?: boolean;
  pixelId?: string;
  /** Write-only plaintext input accepted on save; stripped before DB persistence */
  accessToken?: string;
  /** Clear stored encrypted token when true */
  clearAccessToken?: boolean;
  /** AES-256-GCM encrypted token stored inside Form.settings.metaCapi */
  accessTokenEnc?: string;
  tokenLast4?: string;
  /** Read-only masked representation exposed to frontend */
  accessTokenMasked?: string;
  hasAccessToken?: boolean;
  eventName?: string;
  currency?: string;
  defaultValue?: number;
  valueField?: string;
  orderIdField?: string;
  testEventCode?: string;
  actionSource?: 'website' | 'app' | 'system_generated' | 'other';
  defaultCountry?: string;
  defaultPhoneCountryCode?: string;
}

export interface DispatchFormCapiInput {
  formId: string;
  submissionId: string;
  persistTelemetryTable?: 'FormSubmission' | null;
  formName?: string;
  metaCapi?: FormMetaCapiSettings;
  fallbackEventName?: string;
  eventId?: string;
  eventTimeUnix?: number;
  eventSourceUrl?: string;
  ipAddress?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  fbclid?: string;
  userData: {
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    fullName?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    externalId?: string;
  };
  customData?: {
    currency?: string;
    value?: number;
    contentName?: string;
    orderId?: string;
  };
}

export interface CapiDispatchResult {
  success: boolean;
  skipped?: boolean;
  httpStatus?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  eventId?: string;
  eventName?: string;
  latencyMs?: number;
  error?: string;
  usedTestEventCode?: boolean;
}

const US_STATE_ABBR: Record<string, string> = {
  alabama: 'al', alaska: 'ak', arizona: 'az', arkansas: 'ar', california: 'ca',
  colorado: 'co', connecticut: 'ct', delaware: 'de', florida: 'fl', georgia: 'ga',
  hawaii: 'hi', idaho: 'id', illinois: 'il', indiana: 'in', iowa: 'ia',
  kansas: 'ks', kentucky: 'ky', louisiana: 'la', maine: 'me', maryland: 'md',
  massachusetts: 'ma', michigan: 'mi', minnesota: 'mn', mississippi: 'ms', missouri: 'mo',
  montana: 'mt', nebraska: 'ne', nevada: 'nv', 'new hampshire': 'nh', 'new jersey': 'nj',
  'new mexico': 'nm', 'new york': 'ny', 'north carolina': 'nc', 'north dakota': 'nd',
  ohio: 'oh', oklahoma: 'ok', oregon: 'or', pennsylvania: 'pa', 'rhode island': 'ri',
  'south carolina': 'sc', 'south dakota': 'sd', tennessee: 'tn', texas: 'tx', utah: 'ut',
  vermont: 'vt', virginia: 'va', washington: 'wa', 'west virginia': 'wv', wisconsin: 'wi',
  wyoming: 'wy', 'district of columbia': 'dc',
};

const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  'united states': 'us', 'united states of america': 'us', usa: 'us', 'u.s.': 'us', 'u.s.a.': 'us',
  india: 'in', bharat: 'in',
  'united kingdom': 'gb', uk: 'gb', 'great britain': 'gb', england: 'gb',
  canada: 'ca', australia: 'au', germany: 'de', deutschland: 'de',
  france: 'fr', spain: 'es', italy: 'it', brazil: 'br', mexico: 'mx',
  'united arab emirates': 'ae', uae: 'ae', dubai: 'ae',
  singapore: 'sg', malaysia: 'my', indonesia: 'id', philippines: 'ph',
  netherlands: 'nl', sweden: 'se', norway: 'no', denmark: 'dk', switzerland: 'ch',
  saudi: 'sa', 'saudi arabia': 'sa', southafrica: 'za', 'south africa': 'za',
  nigeria: 'ng', newzealand: 'nz', 'new zealand': 'nz', ireland: 'ie', japan: 'jp',
};

export class FormCapiService {
  private static readonly GRAPH_API_HOST = 'https://graph.facebook.com';
  private static readonly DEFAULT_API_VERSION = 'v22.0';
  private static schemaEnsured = false;

  public static getGraphApiVersion(): string {
    return (process.env.META_API_VERSION || this.DEFAULT_API_VERSION).trim();
  }

  public static getFormSubmissionEventName(eventName?: string): string {
    const normalized = (eventName || 'Lead').trim() || 'Lead';
    return normalized.toLowerCase() === 'purchase' ? 'Lead' : normalized;
  }

  private static getMasterKey(): Buffer {
    const rawKey = process.env.TRAFFIC_DIRECTOR_SECRET_KEY || process.env.JWT_SECRET;
    if (!rawKey) {
      throw new Error('Missing TRAFFIC_DIRECTOR_SECRET_KEY or JWT_SECRET for CAPI token encryption');
    }
    return crypto.createHash('sha256').update(rawKey).digest();
  }

  public static encryptToken(plainToken: string): string {
    const trimmed = plainToken.trim();
    if (!trimmed) return '';
    const key = this.getMasterKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  public static decryptToken(stored?: string | null): string | null {
    if (!stored || typeof stored !== 'string') return null;
    try {
      const parts = stored.split(':');
      if (parts.length !== 4 || parts[0] !== 'v1') return null;
      const [, ivHex, tagHex, encHex] = parts;
      const key = this.getMasterKey();
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      const decrypted = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      return null;
    }
  }

  public static maskToken(last4?: string | null): string {
    if (!last4) return '';
    return `••••${last4.slice(-4)}`;
  }

  /**
   * Encrypts any newly submitted accessToken in settings.metaCapi while preserving
   * existing encrypted credentials when omitted or masked.
   */
  public static prepareSettingsForStorage(incomingSettings: any, existingSettings?: any): any {
    const cloned = { ...(incomingSettings || {}) };
    if (!cloned.metaCapi || typeof cloned.metaCapi !== 'object') {
      if (existingSettings?.metaCapi && incomingSettings?.metaCapi === undefined) {
        cloned.metaCapi = existingSettings.metaCapi;
      }
      return cloned;
    }

    const incomingCapi: FormMetaCapiSettings = { ...cloned.metaCapi };
    const existingCapi: FormMetaCapiSettings = existingSettings?.metaCapi || {};

    let accessTokenEnc = existingCapi.accessTokenEnc || '';
    let tokenLast4 = existingCapi.tokenLast4 || '';

    const rawToken = typeof incomingCapi.accessToken === 'string' ? incomingCapi.accessToken.trim() : '';
    if (incomingCapi.clearAccessToken) {
      accessTokenEnc = '';
      tokenLast4 = '';
    } else if (rawToken && !rawToken.startsWith('••••')) {
      accessTokenEnc = this.encryptToken(rawToken);
      tokenLast4 = rawToken.slice(-4);
    }

    delete incomingCapi.accessToken;
    delete incomingCapi.accessTokenMasked;
    delete incomingCapi.hasAccessToken;
    delete incomingCapi.clearAccessToken;

    const cleanPixelId = typeof incomingCapi.pixelId === 'string'
      ? incomingCapi.pixelId.replace(/[^0-9]/g, '').trim()
      : existingCapi.pixelId || '';

    cloned.metaCapi = {
      enabled: Boolean(incomingCapi.enabled),
      pixelId: cleanPixelId,
      accessTokenEnc: accessTokenEnc || undefined,
      tokenLast4: tokenLast4 || undefined,
      eventName: this.getFormSubmissionEventName(incomingCapi.eventName),
      currency: (incomingCapi.currency || 'INR').trim().toUpperCase().slice(0, 3) || 'INR',
      defaultValue:
        incomingCapi.defaultValue !== undefined && incomingCapi.defaultValue !== null && incomingCapi.defaultValue !== ('' as any)
          ? Number(incomingCapi.defaultValue) || 0
          : undefined,
      valueField: typeof incomingCapi.valueField === 'string' ? incomingCapi.valueField.trim() : undefined,
      orderIdField: typeof incomingCapi.orderIdField === 'string' ? incomingCapi.orderIdField.trim() : undefined,
      testEventCode: typeof incomingCapi.testEventCode === 'string' ? incomingCapi.testEventCode.trim() : undefined,
      actionSource: incomingCapi.actionSource || 'website',
      defaultCountry: typeof incomingCapi.defaultCountry === 'string'
        ? incomingCapi.defaultCountry.trim().toLowerCase().slice(0, 2)
        : undefined,
      defaultPhoneCountryCode: typeof incomingCapi.defaultPhoneCountryCode === 'string'
        ? incomingCapi.defaultPhoneCountryCode.replace(/[^0-9]/g, '').slice(0, 4)
        : undefined,
    };

    return cloned;
  }

  /**
   * Strips encrypted CAPI token ciphertext before returning Form records to API clients.
   */
  public static sanitizeSettingsForClient(settings: any): any {
    if (!settings || typeof settings !== 'object') return settings;
    const cloned = { ...settings };
    if (cloned.metaCapi && typeof cloned.metaCapi === 'object') {
      const capi = { ...cloned.metaCapi };
      const hasToken = Boolean(capi.accessTokenEnc);
      const masked = capi.tokenLast4 ? this.maskToken(capi.tokenLast4) : '';
      delete capi.accessTokenEnc;
      delete capi.accessToken;
      capi.eventName = this.getFormSubmissionEventName(capi.eventName || cloned.pixelEventName || 'Lead');
      capi.hasAccessToken = hasToken;
      capi.accessTokenMasked = masked;
      cloned.metaCapi = capi;
    }
    return cloned;
  }

  public static hashSha256(normalizedValue: string): string {
    if (!normalizedValue) return '';
    return crypto.createHash('sha256').update(normalizedValue, 'utf8').digest('hex');
  }

  public static normalizeEmail(email?: string | null): string {
    if (!email || typeof email !== 'string') return '';
    return email.trim().toLowerCase();
  }

  public static normalizePhone(phone?: string | null, defaultCallingCode?: string): string {
    if (!phone || typeof phone !== 'string') return '';
    let digits = phone.replace(/[^0-9]/g, '').replace(/^0+/, '');
    if (digits.length < 7) return '';
    if (digits.length === 10 && defaultCallingCode) {
      const prefix = defaultCallingCode.replace(/[^0-9]/g, '');
      if (prefix) digits = `${prefix}${digits}`;
    }
    return digits;
  }

  public static normalizeName(name?: string | null): string {
    if (!name || typeof name !== 'string') return '';
    return name.trim().toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  }

  public static splitFullName(fullName?: string | null): { firstName: string; lastName: string } {
    if (!fullName || typeof fullName !== 'string') return { firstName: '', lastName: '' };
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return { firstName: '', lastName: '' };
    if (parts.length === 1) return { firstName: parts[0], lastName: '' };
    return {
      firstName: parts[0],
      lastName: parts.slice(1).join(' '),
    };
  }

  public static normalizeCity(city?: string | null): string {
    if (!city || typeof city !== 'string') return '';
    return city.trim().toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  }

  public static normalizeState(state?: string | null): string {
    if (!state || typeof state !== 'string') return '';
    const trimmed = state.trim().toLowerCase();
    if (US_STATE_ABBR[trimmed]) return US_STATE_ABBR[trimmed];
    return trimmed.replace(/[\s\p{P}\p{S}]+/gu, '');
  }

  public static normalizePostalCode(zip?: string | null): string {
    if (!zip || typeof zip !== 'string') return '';
    const trimmed = zip.trim().toLowerCase();
    // US ZIP+4: Meta CAPI expects the 5-digit prefix
    if (/^\d{5}-\d{4}$/.test(trimmed)) {
      return trimmed.slice(0, 5);
    }
    return trimmed.replace(/[\s-]+/g, '');
  }

  public static normalizeCountry(country?: string | null): string {
    if (!country || typeof country !== 'string') return '';
    const trimmed = country.trim().toLowerCase();
    if (COUNTRY_NAME_TO_ISO[trimmed]) return COUNTRY_NAME_TO_ISO[trimmed];
    const clean = trimmed.replace(/[^a-z]/g, '');
    if (clean.length === 2) return clean;
    if (COUNTRY_NAME_TO_ISO[clean]) return COUNTRY_NAME_TO_ISO[clean];
    return clean.slice(0, 2);
  }

  public static synthesizeFbc(fbclid?: string | null, timestampMs?: number): string | undefined {
    if (!fbclid || typeof fbclid !== 'string') return undefined;
    const cleanFbclid = fbclid.trim();
    if (!cleanFbclid) return undefined;
    const ts = Number.isFinite(timestampMs) && (timestampMs as number) > 0 ? Math.floor(timestampMs as number) : Date.now();
    return `fb.1.${ts}.${cleanFbclid}`;
  }

  public static normalizeUserData(
    input: DispatchFormCapiInput['userData'],
    context: {
      ipAddress?: string;
      userAgent?: string;
      fbp?: string;
      fbc?: string;
      fbclid?: string;
      defaultCountry?: string;
      defaultPhoneCountryCode?: string;
      eventTimeMs?: number;
    }
  ): Record<string, string | string[]> {
    const out: Record<string, string | string[]> = {};

    const email = this.normalizeEmail(input.email);
    if (email) out.em = [this.hashSha256(email)];

    const phone = this.normalizePhone(input.phone, context.defaultPhoneCountryCode);
    if (phone) out.ph = [this.hashSha256(phone)];

    let firstNameRaw = input.firstName || '';
    let lastNameRaw = input.lastName || '';
    if ((!firstNameRaw || !lastNameRaw) && input.fullName) {
      const split = this.splitFullName(input.fullName);
      if (!firstNameRaw) firstNameRaw = split.firstName;
      if (!lastNameRaw) lastNameRaw = split.lastName;
    }

    const fn = this.normalizeName(firstNameRaw);
    if (fn) out.fn = [this.hashSha256(fn)];

    const ln = this.normalizeName(lastNameRaw);
    if (ln) out.ln = [this.hashSha256(ln)];

    const ct = this.normalizeCity(input.city);
    if (ct) out.ct = [this.hashSha256(ct)];

    const st = this.normalizeState(input.state);
    if (st) out.st = [this.hashSha256(st)];

    const zp = this.normalizePostalCode(input.postalCode);
    if (zp) out.zp = [this.hashSha256(zp)];

    const country = this.normalizeCountry(input.country || context.defaultCountry);
    if (country) out.country = [this.hashSha256(country)];

    const extId = input.externalId ? input.externalId.trim() : '';
    if (extId) out.external_id = [this.hashSha256(extId)];

    if (context.ipAddress && context.ipAddress.trim()) {
      out.client_ip_address = context.ipAddress.trim();
    }
    if (context.userAgent && context.userAgent.trim()) {
      out.client_user_agent = context.userAgent.trim();
    }
    if (context.fbp && context.fbp.trim()) {
      out.fbp = context.fbp.trim();
    }
    const resolvedFbc =
      context.fbc && context.fbc.trim()
        ? context.fbc.trim()
        : this.synthesizeFbc(context.fbclid, context.eventTimeMs);
    if (resolvedFbc) {
      out.fbc = resolvedFbc;
    }

    return out;
  }

  public static buildCapiPayload(input: DispatchFormCapiInput): {
    payload: { data: any[]; test_event_code?: string };
    eventName: string;
    eventId: string;
  } {
    const capiCfg = input.metaCapi || {};
    const eventName = (capiCfg.eventName || input.fallbackEventName || 'Lead').trim() || 'Lead';
    const eventId =
      (input.eventId && input.eventId.trim()) ||
      (input.customData?.orderId && input.customData.orderId.trim()) ||
      `sub_${input.submissionId}`;

    const eventTimeSec =
      input.eventTimeUnix && Number.isFinite(input.eventTimeUnix)
        ? Math.floor(input.eventTimeUnix)
        : Math.floor(Date.now() / 1000);

    const userData = this.normalizeUserData(input.userData, {
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      fbp: input.fbp,
      fbc: input.fbc,
      fbclid: input.fbclid,
      defaultCountry: capiCfg.defaultCountry,
      defaultPhoneCountryCode: capiCfg.defaultPhoneCountryCode,
      eventTimeMs: eventTimeSec * 1000,
    });

    const currency = (input.customData?.currency || capiCfg.currency || 'INR').trim().toUpperCase().slice(0, 3);
    const resolvedValue =
      input.customData?.value !== undefined && Number.isFinite(input.customData.value)
        ? Number(input.customData.value)
        : capiCfg.defaultValue !== undefined && Number.isFinite(capiCfg.defaultValue)
        ? Number(capiCfg.defaultValue)
        : undefined;

    const customData: Record<string, any> = {};
    if (resolvedValue !== undefined && resolvedValue >= 0) {
      customData.currency = currency;
      customData.value = Number(resolvedValue.toFixed(2));
    } else if (eventName === 'Purchase' && currency) {
      customData.currency = currency;
    }
    if (input.customData?.contentName || input.formName) {
      customData.content_name = input.customData?.contentName || input.formName;
    }
    if (input.customData?.orderId) {
      customData.order_id = input.customData.orderId;
    }

    const eventEntry: Record<string, any> = {
      event_name: eventName,
      event_time: eventTimeSec,
      event_id: eventId,
      action_source: capiCfg.actionSource || 'website',
      user_data: userData,
    };

    if (input.eventSourceUrl && input.eventSourceUrl.trim()) {
      eventEntry.event_source_url = input.eventSourceUrl.trim();
    }
    if (Object.keys(customData).length > 0) {
      eventEntry.custom_data = customData;
    }

    const testEventCode = (capiCfg.testEventCode || process.env.META_TEST_EVENT_CODE || '').trim();
    const payload: { data: any[]; test_event_code?: string } = {
      data: [eventEntry],
    };
    if (testEventCode) {
      payload.test_event_code = testEventCode;
    }

    return { payload, eventName, eventId };
  }

  private static async postToMetaWithRetry(
    url: string,
    payload: Record<string, any>,
    maxAttempts = 3,
    perAttemptTimeoutMs = 4000
  ): Promise<{
    ok: boolean;
    httpStatus: number;
    eventsReceived?: number;
    fbtraceId?: string;
    error?: string;
    latencyMs: number;
  }> {
    const start = Date.now();
    let lastStatus = 0;
    let lastError = 'Unknown Meta CAPI error';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), perAttemptTimeoutMs);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        lastStatus = res.status;

        const bodyText = await res.text();
        let parsed: any = {};
        try {
          parsed = bodyText ? JSON.parse(bodyText) : {};
        } catch {
          parsed = { raw: bodyText.slice(0, 300) };
        }

        if (res.ok) {
          return {
            ok: true,
            httpStatus: res.status,
            eventsReceived: parsed.events_received ?? 1,
            fbtraceId: parsed.fbtrace_id,
            latencyMs: Date.now() - start,
          };
        }

        lastError = parsed?.error?.message || `HTTP ${res.status}: ${bodyText.slice(0, 200)}`;
        const retryable = res.status === 429 || res.status >= 500;
        if (!retryable || attempt === maxAttempts) {
          return {
            ok: false,
            httpStatus: res.status,
            fbtraceId: parsed?.error?.fbtrace_id,
            error: lastError,
            latencyMs: Date.now() - start,
          };
        }
      } catch (err: any) {
        clearTimeout(timeout);
        lastError = err?.name === 'AbortError' ? `Timeout after ${perAttemptTimeoutMs}ms` : err?.message || 'Network error';
        if (attempt === maxAttempts) {
          return {
            ok: false,
            httpStatus: lastStatus,
            error: lastError,
            latencyMs: Date.now() - start,
          };
        }
      }

      const backoffMs = 250 * Math.pow(2, attempt - 1);
      await new Promise((r) => setTimeout(r, backoffMs));
    }

    return { ok: false, httpStatus: lastStatus, error: lastError, latencyMs: Date.now() - start };
  }

  public static async ensureSubmissionCapiColumns(): Promise<void> {
    if (this.schemaEnsured) return;
    try {
      await db.$executeRawUnsafe(`
        ALTER TABLE "FormSubmission"
          ADD COLUMN IF NOT EXISTS "eventId" TEXT,
          ADD COLUMN IF NOT EXISTS "fbp" TEXT,
          ADD COLUMN IF NOT EXISTS "fbc" TEXT,
          ADD COLUMN IF NOT EXISTS "eventSourceUrl" TEXT,
          ADD COLUMN IF NOT EXISTS "capiStatus" TEXT,
          ADD COLUMN IF NOT EXISTS "capiEventsReceived" INTEGER,
          ADD COLUMN IF NOT EXISTS "capiError" TEXT,
          ADD COLUMN IF NOT EXISTS "capiLatencyMs" INTEGER;
      `);
      await db.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "FormSubmission_eventId_idx" ON "FormSubmission"("eventId");`
      );
      this.schemaEnsured = true;
    } catch {
      // Non-fatal: columns may already exist or database user lacks DDL permission
    }
  }

  public static async persistSubmissionContext(
    submissionId: string,
    ctx: { eventId?: string; fbp?: string; fbc?: string; eventSourceUrl?: string }
  ): Promise<void> {
    if (!submissionId) return;
    try {
      await this.ensureSubmissionCapiColumns();
      await db.$executeRawUnsafe(
        `UPDATE "FormSubmission"
         SET "eventId" = COALESCE($2, "eventId"),
             "fbp" = COALESCE($3, "fbp"),
             "fbc" = COALESCE($4, "fbc"),
             "eventSourceUrl" = COALESCE($5, "eventSourceUrl")
         WHERE "id" = $1`,
        submissionId,
        ctx.eventId || null,
        ctx.fbp || null,
        ctx.fbc || null,
        ctx.eventSourceUrl ? ctx.eventSourceUrl.slice(0, 1000) : null
      );
    } catch {
      // Non-fatal: keep hot submission path resilient
    }
  }

  public static async recordExternalCapiTelemetry(
    submissionId: string,
    status: 'sent' | 'failed' | 'skipped',
    details: { eventsReceived?: number; error?: string; latencyMs?: number }
  ): Promise<void> {
    await this.updateSubmissionCapiTelemetry(submissionId, status, details, 'FormSubmission');
  }

  private static async updateSubmissionCapiTelemetry(
    submissionId: string,
    status: 'sent' | 'failed' | 'skipped',
    details: { eventsReceived?: number; error?: string; latencyMs?: number },
    persistTelemetryTable: 'FormSubmission' | null = 'FormSubmission'
  ): Promise<void> {
    if (persistTelemetryTable === null) return;
    try {
      await this.ensureSubmissionCapiColumns();
      await db.$executeRawUnsafe(
        `UPDATE "FormSubmission"
         SET "capiStatus" = $2,
             "capiEventsReceived" = $3,
             "capiError" = $4,
             "capiLatencyMs" = $5
         WHERE "id" = $1`,
        submissionId,
        status,
        details.eventsReceived ?? null,
        details.error ? details.error.slice(0, 500) : null,
        details.latencyMs ?? null
      );
    } catch {
      // Column might not be pushed yet; keep non-blocking guarantee
    }
  }

  public static async dispatchSubmissionEvent(input: DispatchFormCapiInput): Promise<CapiDispatchResult> {
    const capiCfg = input.metaCapi || {};
    if (!capiCfg.enabled) {
      return { success: true, skipped: true };
    }

    const pixelId = (capiCfg.pixelId || process.env.META_PIXEL_ID || '').trim();
    const decryptedToken = this.decryptToken(capiCfg.accessTokenEnc);
    const accessToken = (decryptedToken || process.env.META_CAPI_ACCESS_TOKEN || '').trim();

    if (!pixelId || !accessToken) {
      const msg = !pixelId ? 'Missing Meta Pixel ID' : 'Missing Meta CAPI Access Token';
      await this.updateSubmissionCapiTelemetry(input.submissionId, 'failed', { error: msg }, input.persistTelemetryTable);
      return { success: false, error: msg };
    }

    const { payload, eventName, eventId } = this.buildCapiPayload(input);
    const version = this.getGraphApiVersion();
    const endpoint = `${this.GRAPH_API_HOST}/${version}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;

    const res = await this.postToMetaWithRetry(endpoint, payload, 3, 4000);
    await this.updateSubmissionCapiTelemetry(input.submissionId, res.ok ? 'sent' : 'failed', {
      eventsReceived: res.eventsReceived,
      error: res.error,
      latencyMs: res.latencyMs,
    }, input.persistTelemetryTable);

    if (res.ok) {
      console.log(
        `[FormCapiService] Dispatched ${eventName} for form=${input.formId} submission=${input.submissionId} eventId=${eventId} received=${res.eventsReceived} (${res.latencyMs}ms)`
      );
    } else {
      console.warn(
        `[FormCapiService] Delivery failed for form=${input.formId} submission=${input.submissionId} status=${res.httpStatus}: ${res.error}`
      );
    }

    return {
      success: res.ok,
      httpStatus: res.httpStatus,
      eventsReceived: res.eventsReceived,
      fbtraceId: res.fbtraceId,
      eventId,
      eventName,
      latencyMs: res.latencyMs,
      error: res.error,
      usedTestEventCode: Boolean(payload.test_event_code),
    };
  }

  /**
   * Sends an authenticated diagnostic event to Meta Events Manager Test Events.
   * Enforces strict userId tenant ownership before reading encrypted form credentials.
   */
  public static async sendTestEvent(
    formId: string,
    userId: string,
    overrides?: {
      pixelId?: string;
      accessToken?: string;
      testEventCode?: string;
      eventName?: string;
      currency?: string;
      value?: number;
      ipAddress?: string;
      userAgent?: string;
      eventSourceUrl?: string;
    }
  ): Promise<CapiDispatchResult & { hashedKeysSent?: string[] }> {
    if (!userId) {
      throw new Error('Authentication required');
    }

    const form = await db.form.findFirst({
      where: { id: formId, userId },
    });
    if (!form) {
      throw new Error('Form not found or access denied');
    }

    const settings = (form.settings || {}) as Record<string, any>;
    const savedCapi = (settings.metaCapi || {}) as FormMetaCapiSettings;

    const pixelId = (overrides?.pixelId || savedCapi.pixelId || process.env.META_PIXEL_ID || '').replace(/[^0-9]/g, '').trim();
    const overrideToken = overrides?.accessToken && !overrides.accessToken.startsWith('••••') ? overrides.accessToken.trim() : '';
    const decryptedSaved = this.decryptToken(savedCapi.accessTokenEnc);
    const accessToken = overrideToken || decryptedSaved || process.env.META_CAPI_ACCESS_TOKEN || '';

    if (!pixelId || !accessToken) {
      throw new Error(!pixelId ? 'Meta Pixel ID is required to run a test event' : 'Meta CAPI Access Token is required to run a test event');
    }

    const testEventCode = (overrides?.testEventCode ?? savedCapi.testEventCode ?? process.env.META_TEST_EVENT_CODE ?? '').trim();
    const eventName = (overrides?.eventName || savedCapi.eventName || settings.pixelEventName || 'Purchase').trim();
    const currency = (overrides?.currency || savedCapi.currency || 'INR').trim().toUpperCase().slice(0, 3);
    const testValue =
      overrides?.value !== undefined && Number.isFinite(overrides.value)
        ? Number(overrides.value)
        : savedCapi.defaultValue ?? 999;

    const testEventId = `test_${form.id}_${Date.now()}`;
    const { payload } = this.buildCapiPayload({
      formId: form.id,
      submissionId: testEventId,
      formName: form.name,
      metaCapi: {
        ...savedCapi,
        enabled: true,
        pixelId,
        eventName,
        currency,
        defaultValue: testValue,
        testEventCode,
      },
      eventId: testEventId,
      eventSourceUrl: overrides?.eventSourceUrl || `https://180trafficdirector.pro/f/${form.slug}`,
      ipAddress: overrides?.ipAddress || '103.21.124.1',
      userAgent: overrides?.userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      fbp: `fb.1.${Date.now()}.1098273645`,
      fbclid: `IwAR_180TD_Test_${Date.now()}`,
      userData: {
        email: 'emq.verification@180trafficdirector.pro',
        phone: '9876543210',
        firstName: 'Test',
        lastName: 'Buyer',
        city: 'Mumbai',
        state: 'MH',
        postalCode: '400001',
        country: savedCapi.defaultCountry || 'IN',
        externalId: `test_user_${form.id}`,
      },
      customData: {
        currency,
        value: testValue,
        contentName: form.name,
        orderId: `TEST-ORD-${Date.now()}`,
      },
    });

    const version = this.getGraphApiVersion();
    const endpoint = `${this.GRAPH_API_HOST}/${version}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const res = await this.postToMetaWithRetry(endpoint, payload, 2, 5000);

    const hashedKeysSent = Object.keys(payload.data?.[0]?.user_data || {});

    return {
      success: res.ok,
      httpStatus: res.httpStatus,
      eventsReceived: res.eventsReceived,
      fbtraceId: res.fbtraceId,
      eventId: testEventId,
      eventName,
      latencyMs: res.latencyMs,
      error: res.error,
      usedTestEventCode: Boolean(payload.test_event_code),
      hashedKeysSent,
    };
  }
}
