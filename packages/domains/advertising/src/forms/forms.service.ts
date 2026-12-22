import { prisma, requestContext } from '@workspace/db';
import crypto from 'crypto';
import axios from 'axios';
import { FormCapiService, FormMetaCapiSettings } from './form-capi.service';
import {
  ALLOWED_FIELD_TYPES,
  FormValidationError,
  MAX_FORM_FIELDS_PER_FORM,
  extractNormalizedSubmissionValues,
  isSafeOriginMatch,
  normalizeAndValidatePhoneDigits,
  sanitizeFieldOptions,
  sanitizeMappingKey,
  sanitizeSchemaText,
  timingSafeSecretEquals,
  validateSafeWebhookUrl,
} from './form-security';

const db = prisma as any;

export interface SalesSettings {
  isSalesActivity?: boolean;
  targetStage?: string; // 'Lead' | 'Contacted' | 'Qualified' | 'Demo' | 'Proposal'
  defaultDealValue?: number;
  assignedSalesRepId?: string;
  autoCreateActivity?: boolean;
  tagLabel?: string;
}

export interface FormPage {
  id: string; // e.g., "page_1", "page_2"
  title: string; // e.g., "Step 1: Basic Information"
  description?: string; // e.g., "Tell us about yourself"
  order: number; // 0, 1, 2...
}

export interface FormSettings {
  buttonColor?: string;
  buttonTextColor?: string;
  submitButtonText?: string;
  backgroundColor?: string;
  backgroundType?: 'color' | 'image' | 'default';
  backgroundImage?: string;
  redirectUrl?: string;
  pixelEventName?: string; // e.g. "Lead", "CompleteRegistration", "CustomEvent"
  webhookUrl?: string;
  notificationEmails?: string[];
  customCss?: string;
  successMessage?: string;
  showCompanyLogo?: boolean;
  salesSettings?: SalesSettings;
  isSalesActivity?: boolean;
  allowedDomains?: string[]; // Origin whitelist for Headless Endpoints
  allowAutoSchema?: boolean; // Must be explicitly enabled; defaults to false to prevent unauthenticated schema pollution
  honeypotField?: string; // Custom honeypot field name (e.g. "_gotcha")
  isHeadless?: boolean; // Headless data capture endpoint mode
  pages?: FormPage[]; // Multi-step / Multi-page form sections
  disallowDuplicateSubmissions?: boolean;
  defaultCountryCode?: string;
  linkedTrafficLinkId?: string | null;
  pixelCurrency?: string;
  pixelDefaultValue?: number;
  pixelValueField?: string;
  pixelOrderIdField?: string;
  metaCapi?: FormMetaCapiSettings;
}

export interface SubmissionMeta {
  ipAddress?: string;
  userAgent?: string;
  referrer?: string;
  origin?: string;
  fbp?: string;
  fbc?: string;
  fbclid?: string;
  eventId?: string;
  idempotencyKey?: string;
  hasExplicitEventId?: boolean;
  browserFired?: boolean;
  eventSourceUrl?: string;
  currency?: string;
  value?: number | string;
  orderId?: string;
}

export interface LinkedPixelDispatchInput {
  linkId: string;
  formId: string;
  formSlug: string;
  formTitle: string;
  submissionId: string;
  eventName: string;
  eventId: string;
  eventSourceUrl?: string;
  ipAddress?: string;
  userAgent?: string;
  browserFired: boolean;
  userData: {
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    externalId?: string;
    fbp?: string;
    fbc?: string;
  };
  customData: {
    currency?: string;
    value?: number;
    order_id?: string;
    content_name?: string;
    form_id?: string;
    form_slug?: string;
  };
}

export type LinkedPixelDispatcherFn = (
  input: LinkedPixelDispatchInput
) => Promise<{
  success: boolean;
  capiFired?: boolean;
  eventsReceived?: number;
  latencyMs?: number;
  error?: string;
}>;

export class FormsService {
  private static formCache: Map<string, { form: any; cachedAt: number }> = new Map();
  private static userCreateLocks: Map<string, Promise<unknown>> = new Map();
  private static inFlightIdempotency: Map<string, Promise<any>> = new Map();
  private static completedIdempotency: Map<string, { result: any; cachedAt: number }> = new Map();
  private static linkedPixelDispatcher: LinkedPixelDispatcherFn | null = null;

  static registerLinkedPixelDispatcher(handler: LinkedPixelDispatcherFn | null) {
    this.linkedPixelDispatcher = handler;
  }

  private static async resolveAndValidateLinkedTrafficLink(
    linkedTrafficLinkId: unknown,
    userId: string
  ): Promise<string | null | undefined> {
    if (linkedTrafficLinkId === undefined) return undefined;
    if (linkedTrafficLinkId === null) return null;
    const trimmed = typeof linkedTrafficLinkId === 'string' ? linkedTrafficLinkId.trim() : '';
    if (!trimmed) return null;

    if (!db.trafficLink?.findFirst) {
      return trimmed;
    }
    const owned = await db.trafficLink.findFirst({
      where: { id: trimmed, userId },
      select: { id: true },
    });
    if (!owned) {
      throw new FormValidationError('Linked project link not found or access denied.', { statusCode: 400 });
    }
    return owned.id;
  }

  private static async fetchLinkedProjectsMap(linkIds: string[], userId?: string): Promise<Map<string, any>> {
    const map = new Map<string, any>();
    const uniqueIds = [...new Set(linkIds.filter((id) => typeof id === 'string' && id.trim().length > 0))];
    if (uniqueIds.length === 0 || !db.trafficLink?.findMany) {
      return map;
    }
    try {
      const links = await db.trafficLink.findMany({
        where: {
          id: { in: uniqueIds },
          ...(userId ? { userId } : {}),
        },
        select: {
          id: true,
          name: true,
          slug: true,
          customDomain: true,
          isActive: true,
          pixelConfig: {
            select: {
              activePlatform: true,
              masterPixelId: true,
              backupPixelIds: true,
              enableCapi: true,
              capiTokenEnc: true,
              googleConversionId: true,
              testEventCode: true,
            },
          },
        },
      });
      for (const link of links || []) {
        const cfg = link.pixelConfig;
        map.set(link.id, {
          id: link.id,
          name: link.name,
          slug: link.slug,
          customDomain: link.customDomain || null,
          isActive: Boolean(link.isActive),
          activePlatform: cfg?.activePlatform || 'both',
          masterPixelId: cfg?.masterPixelId || null,
          backupPixelIds: Array.isArray(cfg?.backupPixelIds) ? cfg.backupPixelIds : [],
          hasMetaPixel: Boolean(cfg?.masterPixelId),
          hasCapiToken: Boolean(cfg?.capiTokenEnc),
          enableCapi: cfg ? Boolean(cfg.enableCapi) : false,
          hasGoogleAds: Boolean(cfg?.googleConversionId),
          googleConversionId: cfg?.googleConversionId || null,
          testEventCode: cfg?.testEventCode || null,
        });
      }
    } catch {
      // Non-fatal fallback
    }
    return map;
  }

  private static async getPublicLinkedPixel(linkedTrafficLinkId?: string | null, eventName?: string, currency?: string) {
    if (!linkedTrafficLinkId || !db.trafficLink?.findFirst) return null;
    try {
      const link = await db.trafficLink.findFirst({
        where: { id: linkedTrafficLinkId },
        select: {
          id: true,
          name: true,
          slug: true,
          pixelConfig: {
            select: {
              activePlatform: true,
              masterPixelId: true,
              backupPixelIds: true,
              googleConversionId: true,
              googleConversionLabels: true,
              enableGoogleEnhancedConversions: true,
              enableCapi: true,
            },
          },
        },
      });
      if (!link || !link.pixelConfig) return null;
      const cfg = link.pixelConfig;
      return {
        linkId: link.id,
        linkSlug: link.slug,
        linkName: link.name,
        activePlatform: cfg.activePlatform || 'both',
        masterPixelId: cfg.masterPixelId || null,
        backupPixelIds: Array.isArray(cfg.backupPixelIds) ? cfg.backupPixelIds : [],
        googleConversionId: cfg.googleConversionId || null,
        googleConversionLabels: cfg.googleConversionLabels || null,
        enableGoogleEnhancedConversions: Boolean(cfg.enableGoogleEnhancedConversions),
        enableCapi: Boolean(cfg.enableCapi),
        eventName: FormCapiService.getFormSubmissionEventName(eventName || 'Lead'),
        currency: (currency || 'INR').trim().toUpperCase().slice(0, 3),
      };
    } catch {
      return null;
    }
  }

  /**
   * Serializes form creation per userId inside the current process to complement
   * the PostgreSQL transaction advisory lock (`pg_advisory_xact_lock`).
   */
  static async withUserCreateLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    const key = (userId || '').trim() || '__anonymous__';
    const prev = this.userCreateLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = prev.catch(() => undefined).then(() => gate);
    this.userCreateLocks.set(key, tail);

    await prev.catch(() => undefined);
    try {
      return await fn();
    } finally {
      release();
      if (this.userCreateLocks.get(key) === tail) {
        this.userCreateLocks.delete(key);
      }
    }
  }

  private static getCachedIdempotentResult(cacheKey: string): any | null {
    const entry = this.completedIdempotency.get(cacheKey);
    if (!entry) return null;
    if (Date.now() - entry.cachedAt > 60_000) {
      this.completedIdempotency.delete(cacheKey);
      return null;
    }
    return { ...entry.result, deduplicated: true };
  }

  private static setCachedIdempotentResult(cacheKey: string, result: any) {
    if (this.completedIdempotency.size > 1000) {
      const oldestKey = this.completedIdempotency.keys().next().value;
      if (oldestKey) this.completedIdempotency.delete(oldestKey);
    }
    this.completedIdempotency.set(cacheKey, { result, cachedAt: Date.now() });
  }

  private static resolveUserId(providedUserId?: string): string | undefined {
    return providedUserId || requestContext.getStore()?.userId;
  }

  /**
   * Resolve the acting user id for tenant-scoped operations, throwing when none is
   * available. Authenticated form/submission management must never fall back to an
   * unscoped query (which would expose or mutate another tenant's data).
   */
  private static requireUserId(providedUserId?: string): string {
    const userId = this.resolveUserId(providedUserId);
    if (!userId) {
      throw new Error('Authentication required');
    }
    return userId;
  }

  public static invalidateFormCache(identifier?: string) {
    if (identifier) {
      this.formCache.delete(identifier);
      for (const [key, val] of this.formCache.entries()) {
        if (val.form?.id === identifier || val.form?.slug === identifier || val.form?.formCode === identifier) {
          this.formCache.delete(key);
        }
      }
    } else {
      this.formCache.clear();
    }
  }

  public static async getCachedOrFetchForm(identifier: string) {
    const cached = this.formCache.get(identifier);
    if (cached && Date.now() - cached.cachedAt < 60000) {
      return cached.form;
    }

    const form = await db.form.findFirst({
      where: {
        OR: [{ slug: identifier }, { formCode: identifier }, { id: identifier }]
      },
      include: { fields: true }
    });

    if (form) {
      const entry = { form, cachedAt: Date.now() };
      this.formCache.set(identifier, entry);
      if (form.formCode) this.formCache.set(form.formCode, entry);
      if (form.slug) this.formCache.set(form.slug, entry);
      if (form.id) this.formCache.set(form.id, entry);
    }

    return form;
  }

  private static generateApiKey(): string {
    return `fkey_${crypto.randomBytes(20).toString('hex')}`;
  }

  public static generate10CharId(): string {
    const chars = '23456789abcdefghjkmnpqrstuvwxyz';
    let result = '';
    const bytes = crypto.randomBytes(10);
    for (let i = 0; i < 10; i++) {
      result += chars[bytes[i] % chars.length];
    }
    return result;
  }

  public static normalizeKey(key: string): string {
    return String(key || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  public static readonly FIELD_ALIASES: Record<string, string[]> = {
    name: ['name', 'fullname', 'full_name', 'yourname', 'your_name', 'clientname', 'client_name', 'customername', 'customer_name', 'contactname', 'contact_name', 'first_name', 'last_name', 'fname', 'lname'],
    phone: ['phone', 'phonenumber', 'phone_number', 'mobile', 'mobilenumber', 'mobile_number', 'tel', 'whatsapp', 'yourphone', 'your_phone', 'cell', 'contactnumber', 'contact_number'],
    email: ['email', 'useremail', 'user_email', 'workemail', 'work_email', 'youremail', 'your_email', 'emailaddress', 'email_address'],
    company: ['company', 'companyname', 'company_name', 'organization', 'organizationname', 'organization_name', 'businessname', 'business_name'],
    message: ['message', 'comments', 'comment', 'notes', 'note', 'inquiry', 'details', 'description', 'requirement', 'requirements'],
    budget: ['budget', 'dealvalue', 'deal_value', 'amount', 'price', 'cost', 'quantity']
  };

  public static resolveFieldValueFromObject(field: any, values: Record<string, any>): any {
    if (!values || typeof values !== 'object') return '';

    if (values[field.id] !== undefined && values[field.id] !== null && values[field.id] !== '') return values[field.id];
    if (field.mapping && values[field.mapping] !== undefined && values[field.mapping] !== null && values[field.mapping] !== '') return values[field.mapping];
    if (field.name && values[field.name] !== undefined && values[field.name] !== null && values[field.name] !== '') return values[field.name];
    if (values[field.label] !== undefined && values[field.label] !== null && values[field.label] !== '') return values[field.label];

    const keys = Object.keys(values);
    if (keys.length === 0) return '';

    const fieldMappingNorm = field.mapping ? FormsService.normalizeKey(field.mapping) : '';
    const fieldNameNorm = field.name ? FormsService.normalizeKey(field.name) : '';
    const fieldLabelNorm = field.label ? FormsService.normalizeKey(field.label) : '';

    const leafOf = (k: string) =>
      k.includes('.') ? FormsService.normalizeKey(k.split('.').pop() || '') : FormsService.normalizeKey(k);

    for (const key of keys) {
      const val = values[key];
      if (val === undefined || val === null || val === '') continue;

      const normKey = FormsService.normalizeKey(key);
      const leafKey = leafOf(key);
      if (
        (fieldMappingNorm && (normKey === fieldMappingNorm || leafKey === fieldMappingNorm)) ||
        (fieldNameNorm && (normKey === fieldNameNorm || leafKey === fieldNameNorm)) ||
        (fieldLabelNorm && (normKey === fieldLabelNorm || leafKey === fieldLabelNorm))
      ) {
        return val;
      }
    }

    const fieldType = (field.type || '').toUpperCase();
    const fieldTag = `${field.mapping || ''} ${field.label || ''} ${field.name || ''}`.toLowerCase();

    let targetCategory: string | null = null;
    if (fieldType === 'EMAIL' || fieldTag.includes('email')) targetCategory = 'email';
    else if (fieldType === 'PHONE' || fieldTag.includes('phone') || fieldTag.includes('mobile') || fieldTag.includes('tel')) targetCategory = 'phone';
    else if (fieldTag.includes('company') || fieldTag.includes('org')) targetCategory = 'company';
    else if (fieldTag.includes('name')) targetCategory = 'name';
    else if (fieldTag.includes('message') || fieldTag.includes('note') || fieldTag.includes('comment') || fieldTag.includes('inquiry')) targetCategory = 'message';
    else if (fieldType === 'NUMBER' || fieldTag.includes('budget') || fieldTag.includes('amount') || fieldTag.includes('price')) targetCategory = 'budget';

    if (targetCategory === 'name') {
      let fname = '';
      let lname = '';
      for (const key of keys) {
        const val = values[key];
        if (typeof val !== 'string' || !val.trim()) continue;
        const leafKey = leafOf(key);
        if (!fname && (leafKey === 'firstname' || leafKey === 'fname')) fname = val.trim();
        if (!lname && (leafKey === 'lastname' || leafKey === 'lname')) lname = val.trim();
      }
      if (fname && lname) return `${fname} ${lname}`;
    }

    if (targetCategory && FormsService.FIELD_ALIASES[targetCategory]) {
      const aliases = FormsService.FIELD_ALIASES[targetCategory].map((a) => FormsService.normalizeKey(a));
      for (const key of keys) {
        const val = values[key];
        if (val === undefined || val === null || val === '') continue;
        const normKey = FormsService.normalizeKey(key);
        const leafKey = leafOf(key);
        if (aliases.includes(normKey) || aliases.includes(leafKey)) {
          return val;
        }
      }
    }

    return '';
  }

  private static sanitizePublicFormSettings(settings: any) {
    const clean = FormCapiService.sanitizeSettingsForClient(settings || {});
    if (!clean || typeof clean !== 'object') return {};
    const { webhookUrl: _w, notificationEmails: _n, ...safeRest } = clean;
    if (safeRest.metaCapi) {
      safeRest.metaCapi = {
        enabled: Boolean(safeRest.metaCapi.enabled),
        pixelId: safeRest.metaCapi.pixelId || '',
        eventName: FormCapiService.getFormSubmissionEventName(
          safeRest.metaCapi.eventName || safeRest.pixelEventName || 'Lead'
        ),
        currency: safeRest.metaCapi.currency || 'INR',
      };
    }
    return safeRest;
  }

  private static parseNumericValue(raw: any): number | undefined {
    if (raw === undefined || raw === null || raw === '') return undefined;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : undefined;
    const cleaned = parseFloat(String(raw).replace(/[^0-9.-]/g, ''));
    return Number.isFinite(cleaned) ? cleaned : undefined;
  }

  private static extractCapiUserAndCommerceData(
    fields: any[],
    valuesObj: Record<string, any>,
    meta: SubmissionMeta | undefined,
    settings: FormSettings
  ) {
    let email = '';
    let phone = '';
    let fullName = '';
    let firstName = '';
    let lastName = '';
    let company = '';
    let city = '';
    let state = '';
    let postalCode = '';
    let country = '';
    let currency = '';
    let value: number | undefined = undefined;
    let orderId = '';

    const rawValueField = settings.pixelValueField || settings.metaCapi?.valueField;
    const capiValueFieldNorm = rawValueField
      ? FormsService.normalizeKey(rawValueField)
      : '';
    const rawOrderField = settings.pixelOrderIdField || settings.metaCapi?.orderIdField;
    const capiOrderFieldNorm = rawOrderField
      ? FormsService.normalizeKey(rawOrderField)
      : '';

    const assignByKey = (rawKey: string, rawVal: any, fieldType = '') => {
      if (rawVal === undefined || rawVal === null || rawVal === '') return;
      const strVal =
        typeof rawVal === 'object'
          ? rawVal.name
            ? `${rawVal.name}`
            : JSON.stringify(rawVal)
          : String(rawVal).trim();
      if (!strVal) return;

      const norm = FormsService.normalizeKey(rawKey);
      const lower = rawKey.toLowerCase();

      if (capiValueFieldNorm && norm === capiValueFieldNorm) {
        const parsed = FormsService.parseNumericValue(strVal);
        if (parsed !== undefined) value = parsed;
      }
      if (capiOrderFieldNorm && norm === capiOrderFieldNorm && !orderId) {
        orderId = strVal;
      }

      if (fieldType === 'EMAIL' || norm === 'email' || norm === 'emailaddress' || lower.includes('email')) {
        if (!email) email = strVal;
      } else if (
        fieldType === 'PHONE' ||
        norm === 'phone' ||
        norm === 'phonenumber' ||
        norm === 'mobile' ||
        lower.includes('phone') ||
        lower.includes('mobile') ||
        lower.includes('whatsapp')
      ) {
        if (!phone) phone = strVal;
      } else if (norm === 'firstname' || norm === 'fname' || norm === 'givenname' || lower.includes('first name')) {
        if (!firstName) firstName = strVal;
      } else if (
        norm === 'lastname' ||
        norm === 'lname' ||
        norm === 'surname' ||
        norm === 'familyname' ||
        lower.includes('last name')
      ) {
        if (!lastName) lastName = strVal;
      } else if (norm === 'city' || norm === 'town' || lower.includes('city')) {
        if (!city) city = strVal;
      } else if (norm === 'state' || norm === 'province' || norm === 'region' || lower.includes('state')) {
        if (!state) state = strVal;
      } else if (
        norm === 'zip' ||
        norm === 'zipcode' ||
        norm === 'postalcode' ||
        norm === 'postcode' ||
        norm === 'pincode' ||
        norm === 'pin' ||
        lower.includes('postal') ||
        lower.includes('pincode') ||
        lower.includes('zip')
      ) {
        if (!postalCode) postalCode = strVal;
      } else if (norm === 'country' || norm === 'countrycode' || lower.includes('country')) {
        if (!country) country = strVal;
      } else if (
        norm === 'orderid' ||
        norm === 'transactionid' ||
        norm === 'invoiceid' ||
        lower.includes('order_id') ||
        lower.includes('order id') ||
        lower.includes('transaction id')
      ) {
        if (!orderId) orderId = strVal;
      } else if (norm === 'currency' || norm === 'curr') {
        if (!currency) currency = strVal.toUpperCase().slice(0, 3);
      } else if (
        norm === 'amount' ||
        norm === 'total' ||
        norm === 'ordertotal' ||
        norm === 'subtotal' ||
        norm === 'price' ||
        norm === 'value' ||
        norm === 'revenue' ||
        norm === 'budget' ||
        lower.includes('budget') ||
        lower.includes('amount') ||
        lower.includes('price')
      ) {
        if (value === undefined) {
          const parsed = FormsService.parseNumericValue(strVal);
          if (parsed !== undefined) value = parsed;
        }
      } else if (lower.includes('company') || lower.includes('organization')) {
        if (!company) company = strVal;
      } else if (norm === 'name' || norm === 'fullname' || norm === 'customername' || lower.includes('name')) {
        fullName = fullName ? `${fullName} ${strVal}` : strVal;
      }
    };

    for (const field of fields || []) {
      const val = FormsService.resolveFieldValueFromObject(field, valuesObj);
      assignByKey(`${field.mapping || ''} ${field.label || ''} ${field.name || ''}`, val, field.type);
    }

    for (const [rawKey, rawVal] of Object.entries(valuesObj || {})) {
      if (rawKey.startsWith('_')) continue;
      assignByKey(rawKey, rawVal);
    }

    if ((!firstName || !lastName) && fullName) {
      const split = FormCapiService.splitFullName(fullName);
      if (!firstName) firstName = split.firstName;
      if (!lastName) lastName = split.lastName;
    }

    const metaValue = FormsService.parseNumericValue(meta?.value);
    if (value === undefined && metaValue !== undefined) {
      value = metaValue;
    }
    if (!orderId && meta?.orderId) {
      orderId = String(meta.orderId).trim();
    }
    if (!currency) {
      currency = (meta?.currency || settings.pixelCurrency || settings.metaCapi?.currency || 'INR').trim().toUpperCase().slice(0, 3);
    }

    return {
      email,
      phone,
      fullName: fullName || [firstName, lastName].filter(Boolean).join(' '),
      firstName,
      lastName,
      company,
      city,
      state,
      postalCode,
      country,
      currency,
      value,
      orderId,
    };
  }

  private static queueCapiDispatch(params: {
    form: any;
    submission: any;
    settings: FormSettings;
    meta?: SubmissionMeta;
    capiSignals: ReturnType<typeof FormsService.extractCapiUserAndCommerceData>;
    eventId: string;
    fbclid?: string;
    resolvedFbp?: string;
    resolvedFbc?: string;
    resolvedEventSourceUrl?: string;
    effectiveEventName: string;
  }) {
    const {
      form,
      submission,
      settings,
      meta,
      capiSignals,
      eventId,
      fbclid,
      resolvedFbp,
      resolvedFbc,
      resolvedEventSourceUrl,
      effectiveEventName,
    } = params;

    setImmediate(async () => {
      await FormCapiService.persistSubmissionContext(submission.id, {
        eventId,
        fbp: resolvedFbp,
        fbc: resolvedFbc,
        eventSourceUrl: resolvedEventSourceUrl,
      });

      const resolvedValue = capiSignals.value ?? settings.pixelDefaultValue ?? settings.metaCapi?.defaultValue;

      if (settings.linkedTrafficLinkId && this.linkedPixelDispatcher) {
        try {
          const startedAt = Date.now();
          const result = await this.linkedPixelDispatcher({
            linkId: settings.linkedTrafficLinkId,
            formId: form.id,
            formSlug: form.slug || form.formCode || form.id,
            formTitle: form.title || '180 Form',
            submissionId: submission.id,
            eventName: effectiveEventName,
            eventId,
            eventSourceUrl: resolvedEventSourceUrl,
            ipAddress: meta?.ipAddress,
            userAgent: meta?.userAgent,
            browserFired: Boolean(meta?.browserFired),
            userData: {
              email: capiSignals.email,
              phone: capiSignals.phone,
              firstName: capiSignals.firstName,
              lastName: capiSignals.lastName,
              city: capiSignals.city,
              state: capiSignals.state,
              postalCode: capiSignals.postalCode,
              country: capiSignals.country,
              externalId: submission.id,
              fbp: resolvedFbp,
              fbc: resolvedFbc,
            },
            customData: {
              currency: capiSignals.currency,
              value: resolvedValue,
              order_id: capiSignals.orderId,
              content_name: form.title,
              form_id: form.id,
              form_slug: form.slug || form.formCode || form.id,
            },
          });

          const status: 'sent' | 'failed' | 'skipped' = result?.capiFired
            ? 'sent'
            : result?.success === false
            ? 'failed'
            : 'skipped';
          await FormCapiService.recordExternalCapiTelemetry(submission.id, status, {
            eventsReceived: result?.eventsReceived,
            error: result?.error,
            latencyMs: result?.latencyMs ?? Date.now() - startedAt,
          });
          return;
        } catch (err: any) {
          await FormCapiService.recordExternalCapiTelemetry(submission.id, 'failed', {
            error: err?.message || 'Linked Project Pixel dispatch failed',
          });
          return;
        }
      }

      await FormCapiService.dispatchSubmissionEvent({
        formId: form.id,
        submissionId: submission.id,
        formName: form.title,
        metaCapi: settings.metaCapi
          ? { ...settings.metaCapi, eventName: effectiveEventName }
          : undefined,
        fallbackEventName: effectiveEventName,
        eventId,
        eventTimeUnix: Math.floor(new Date(submission.submittedAt || Date.now()).getTime() / 1000),
        eventSourceUrl: resolvedEventSourceUrl,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        fbp: resolvedFbp,
        fbc: resolvedFbc,
        fbclid,
        userData: {
          email: capiSignals.email,
          phone: capiSignals.phone,
          firstName: capiSignals.firstName,
          lastName: capiSignals.lastName,
          fullName: capiSignals.fullName,
          city: capiSignals.city,
          state: capiSignals.state,
          postalCode: capiSignals.postalCode,
          country: capiSignals.country,
          externalId: submission.id,
        },
        customData: {
          currency: capiSignals.currency,
          value: resolvedValue,
          contentName: form.title,
          orderId: capiSignals.orderId,
        },
      });
    });
  }

  static async createForm(data: {
    title: string;
    description?: string;
    fields?: any[];
    userId?: string;
    companyId?: string;
    formType?: 'GENERAL_SURVEY' | 'SALES_ACTIVITY' | 'HEADLESS_ENDPOINT';
    formCode?: string;
    slug?: string;
    strictSlug?: boolean;
    maxFormsQuota?: number;
    settings?: FormSettings;
  }) {
    const { title, description, fields, formType, formCode, settings } = data;
    const effectiveUserId = this.requireUserId(data.userId);
    if (!effectiveUserId) {
      throw new Error('Authentication required to create a form');
    }

    if (settings?.webhookUrl !== undefined) {
      validateSafeWebhookUrl(settings.webhookUrl);
    }

    let sanitizedSettings = settings ? { ...settings } : undefined;
    if (sanitizedSettings?.linkedTrafficLinkId !== undefined) {
      sanitizedSettings.linkedTrafficLinkId = await this.resolveAndValidateLinkedTrafficLink(
        sanitizedSettings.linkedTrafficLinkId,
        effectiveUserId
      );
    }

    let resolvedFormCode = formCode && formCode.length === 10 ? formCode : this.generate10CharId();
    let slug = data.slug || resolvedFormCode;

    if (data.strictSlug && data.slug) {
      const existing = await db.form.findUnique({ where: { slug }, select: { id: true } });
      if (existing) {
        throw new FormValidationError(`Slug "${slug}" is already in use.`, { statusCode: 409 });
      }
    } else {
      // Guard against slug collisions (slug is unique in the DB). Retry with freshly
      // generated codes a bounded number of times so a rare collision does not surface
      // as a raw unique-constraint error.
      for (let attempt = 0; attempt < 5; attempt++) {
        const existing = await db.form.findUnique({ where: { slug } });
        if (!existing) break;
        resolvedFormCode = this.generate10CharId();
        slug = resolvedFormCode;
      }
    }

    const apiKey = this.generateApiKey();
    const resolvedFormType =
      formType ||
      (settings?.isHeadless
        ? 'HEADLESS_ENDPOINT'
        : settings?.isSalesActivity || settings?.salesSettings?.isSalesActivity
        ? 'SALES_ACTIVITY'
        : 'GENERAL_SURVEY');

    const form = await db.$transaction(
      async (tx: any) => {
        if (typeof tx.$executeRaw === 'function') {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`td_form_create:${effectiveUserId}`}))`;
        }
        if (typeof data.maxFormsQuota === 'number' && data.maxFormsQuota >= 0) {
          const currentCount = await tx.form.count({ where: { userId: effectiveUserId } });
          if (currentCount >= data.maxFormsQuota) {
            throw new Error(
              `SUBSCRIPTION_REQUIRED: Plan form limit reached (${currentCount}/${data.maxFormsQuota} used). Please upgrade your plan to create more forms.`
            );
          }
        }
        if (data.strictSlug && data.slug) {
          const dupCheck = await tx.form.findUnique({ where: { slug }, select: { id: true } });
          if (dupCheck) {
            throw new FormValidationError(`Slug "${slug}" is already in use.`, { statusCode: 409 });
          }
        }

        return await tx.form.create({
          data: {
            userId: effectiveUserId,
            companyId: data.companyId || null,
            title,
            description: description || null,
            slug,
            apiKey,
            formType: resolvedFormType,
            formCode: resolvedFormCode,
            settings: FormCapiService.prepareSettingsForStorage(sanitizedSettings || {}) as any,
            fields: {
              create: (fields || []).map((field, index) => ({
                label: field.label || 'Untitled Field',
                type: field.type || 'TEXT',
                required: field.required || false,
                placeholder: field.placeholder || null,
                description: field.description || null,
                options: field.options || null,
                validation: {
                  ...(typeof field.validation === 'object' && field.validation !== null ? field.validation : {}),
                  pageId: field.pageId || field.validation?.pageId || 'page_1'
                },
                order: index,
                mapping: field.mapping || null
              }))
            }
          },
          include: {
            fields: {
              orderBy: { order: 'asc' }
            }
          }
        });
      },
      { maxWait: 10000, timeout: 15000 }
    );

    const cleanSettings = FormCapiService.sanitizeSettingsForClient(form.settings);
    const linkedProjects = await this.fetchLinkedProjectsMap(
      cleanSettings?.linkedTrafficLinkId ? [cleanSettings.linkedTrafficLinkId] : [],
      effectiveUserId
    );
    const { paymentWebhookSecretEnc: _paymentWebhookSecretEnc, ...safeForm } = form;
    return {
      ...safeForm,
      settings: cleanSettings,
      linkedProject: cleanSettings?.linkedTrafficLinkId
        ? linkedProjects.get(cleanSettings.linkedTrafficLinkId) || null
        : null,
    };
  }

  static async getForms(userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const where: any = { userId: effectiveUserId };

    const forms = await db.form.findMany({
      where,
      include: {
        _count: {
          select: { submissions: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const linkedIds = forms
      .map((f: any) => f?.settings?.linkedTrafficLinkId)
      .filter((id: any): id is string => typeof id === 'string' && id.trim().length > 0);
    const linkedProjects = await this.fetchLinkedProjectsMap(linkedIds, effectiveUserId);

    return forms.map((f: any) => {
      const submissions = f._count?.submissions || 0;
      const views = f.viewsCount || 0;
      const conversionRate = views > 0 ? Number(((submissions / views) * 100).toFixed(1)) : 0;
      const { paymentWebhookSecretEnc, ...safeForm } = f;
      const cleanSettings = FormCapiService.sanitizeSettingsForClient(f.settings);
      return {
        ...safeForm,
        hasPaymentWebhookSecret: Boolean(paymentWebhookSecretEnc),
        settings: cleanSettings,
        linkedProject: cleanSettings?.linkedTrafficLinkId
          ? linkedProjects.get(cleanSettings.linkedTrafficLinkId) || null
          : null,
        conversionRate,
        apiKey: f.apiKey || null
      };
    });
  }

  static async getFormById(id: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const where: any = {
      OR: [{ id }, { slug: id }, { formCode: id }],
      userId: effectiveUserId
    };

    const form = await db.form.findFirst({
      where,
      include: {
        fields: {
          orderBy: { order: 'asc' }
        },
        _count: {
          select: { submissions: true }
        }
      }
    });

    if (!form) {
      throw new Error('No form found with that ID');
    }

    let needsUpdate = false;
    const updateData: any = {};

    if (!form.apiKey) {
      updateData.apiKey = this.generateApiKey();
      form.apiKey = updateData.apiKey;
      needsUpdate = true;
    }

    if (!form.formCode || form.formCode.length !== 10) {
      updateData.formCode = this.generate10CharId();
      form.formCode = updateData.formCode;
      needsUpdate = true;
    }

    if (needsUpdate) {
      await db.form.update({
        where: { id: form.id },
        data: updateData
      });
    }

    const submissions = form._count?.submissions || 0;
    const views = form.viewsCount || 0;
    const conversionRate = views > 0 ? Number(((submissions / views) * 100).toFixed(1)) : 0;

    const mappedFields = form.fields.map((f: any) => ({
      ...f,
      pageId: (f.validation as any)?.pageId || (f.options as any)?.pageId || 'page_1'
    }));

    const cleanSettings = FormCapiService.sanitizeSettingsForClient(form.settings);
    const linkedProjects = await this.fetchLinkedProjectsMap(
      cleanSettings?.linkedTrafficLinkId ? [cleanSettings.linkedTrafficLinkId] : [],
      effectiveUserId
    );
    const { paymentWebhookSecretEnc, ...safeForm } = form;
    return {
      ...safeForm,
      hasPaymentWebhookSecret: Boolean(paymentWebhookSecretEnc),
      settings: cleanSettings,
      linkedProject: cleanSettings?.linkedTrafficLinkId
        ? linkedProjects.get(cleanSettings.linkedTrafficLinkId) || null
        : null,
      fields: mappedFields,
      conversionRate
    };
  }

  static async updateForm(
    id: string,
    data: {
      title?: string;
      description?: string;
      isActive?: boolean;
      formType?: 'GENERAL_SURVEY' | 'SALES_ACTIVITY' | 'HEADLESS_ENDPOINT';
      formCode?: string;
      fields?: any[];
      settings?: FormSettings;
    },
    userId?: string
  ) {
    const { title, description, isActive, formType, formCode, fields, settings } = data;
    const effectiveUserId = this.requireUserId(userId);

    if (settings?.webhookUrl !== undefined) {
      validateSafeWebhookUrl(settings.webhookUrl);
    }

    let sanitizedSettings = settings ? { ...settings } : undefined;
    if (sanitizedSettings?.linkedTrafficLinkId !== undefined) {
      sanitizedSettings.linkedTrafficLinkId = await this.resolveAndValidateLinkedTrafficLink(
        sanitizedSettings.linkedTrafficLinkId,
        effectiveUserId
      );
    }

    const existingForm = await db.form.findFirst({
      where: {
        OR: [{ id }, { slug: id }, { formCode: id }],
        userId: effectiveUserId
      }
    });

    if (!existingForm) {
      throw new Error('No form found with that ID');
    }

    const targetId = existingForm.id;

    const updatedForm = await db.$transaction(async (tx: any) => {
      if (fields) {
        const existingFields = await tx.formField.findMany({
          where: { formId: targetId }
        });
        const existingFieldMap = new Map(existingFields.map((f: any) => [f.id, f]));
        const incomingFieldIds = new Set(fields.map((f: any) => f.id).filter(Boolean));

        const fieldsToDelete = existingFields.filter((f: any) => !incomingFieldIds.has(f.id));
        if (fieldsToDelete.length > 0) {
          await tx.formField.deleteMany({
            where: { id: { in: fieldsToDelete.map((f: any) => f.id) } }
          });
        }

        for (let index = 0; index < fields.length; index++) {
          const field = fields[index];
          const fieldData = {
            label: field.label || 'Untitled Field',
            type: field.type || 'TEXT',
            required: field.required || false,
            placeholder: field.placeholder || null,
            description: field.description || null,
            options: field.options || null,
            validation: {
              ...(typeof field.validation === 'object' && field.validation !== null ? field.validation : {}),
              pageId: field.pageId || field.validation?.pageId || 'page_1'
            },
            order: index,
            mapping: field.mapping || null
          };

          if (field.id && existingFieldMap.has(field.id)) {
            await tx.formField.update({
              where: { id: field.id },
              data: fieldData
            });
          } else {
            await tx.formField.create({
              data: {
                ...(field.id && field.id.length > 10 ? { id: field.id } : {}),
                formId: targetId,
                ...fieldData
              }
            });
          }
        }
      }

      return await tx.form.update({
        where: { id: targetId },
        data: {
          title: title !== undefined ? title : undefined,
          description: description !== undefined ? description : undefined,
          isActive: isActive !== undefined ? isActive : undefined,
          formType: formType !== undefined ? formType : undefined,
          formCode: formCode !== undefined ? formCode : undefined,
          settings:
            sanitizedSettings !== undefined
              ? (FormCapiService.prepareSettingsForStorage(sanitizedSettings, existingForm.settings) as any)
              : undefined
        },
        include: {
          fields: {
            orderBy: { order: 'asc' }
          }
        }
      });
    }, { maxWait: 10000, timeout: 15000 });

    this.invalidateFormCache(targetId);
    if (updatedForm.slug) this.invalidateFormCache(updatedForm.slug);
    if (updatedForm.formCode) this.invalidateFormCache(updatedForm.formCode);

    const cleanSettings = FormCapiService.sanitizeSettingsForClient(updatedForm.settings);
    const linkedProjects = await this.fetchLinkedProjectsMap(
      cleanSettings?.linkedTrafficLinkId ? [cleanSettings.linkedTrafficLinkId] : [],
      effectiveUserId
    );
    const { paymentWebhookSecretEnc, ...safeUpdatedForm } = updatedForm;
    return {
      ...safeUpdatedForm,
      hasPaymentWebhookSecret: Boolean(paymentWebhookSecretEnc),
      settings: cleanSettings,
      linkedProject: cleanSettings?.linkedTrafficLinkId
        ? linkedProjects.get(cleanSettings.linkedTrafficLinkId) || null
        : null,
      fields: updatedForm.fields.map((f: any) => ({
        ...f,
        pageId: (f.validation as any)?.pageId || (f.options as any)?.pageId || 'page_1'
      }))
    };
  }

  static async regenerateApiKey(id: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id }, { slug: id }, { formCode: id }],
        userId: effectiveUserId
      }
    });
    if (!form) {
      throw new Error('No form found with that ID');
    }

    const newApiKey = this.generateApiKey();
    const updated = await db.form.update({
      where: { id: form.id },
      data: { apiKey: newApiKey },
      select: { id: true, apiKey: true }
    });
    this.invalidateFormCache(form.id);
    return updated.apiKey;
  }

  static async rotatePaymentWebhookSecret(id: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id }, { slug: id }, { formCode: id }],
        userId: effectiveUserId
      },
      select: { id: true }
    });
    if (!form) {
      throw new Error('No form found with that ID');
    }

    const secret = `tdpay_${crypto.randomBytes(32).toString('hex')}`;
    await db.form.update({
      where: { id: form.id },
      data: { paymentWebhookSecretEnc: FormCapiService.encryptToken(secret) }
    });
    this.invalidateFormCache(form.id);
    return secret;
  }

  static async getPaymentWebhookSecretForPublicSlug(slug: string) {
    const form = await db.form.findFirst({
      where: { OR: [{ slug }, { formCode: slug }, { id: slug }] },
      select: { id: true, paymentWebhookSecretEnc: true }
    });
    if (!form) {
      throw new Error('Form not found');
    }

    const secret = FormCapiService.decryptToken(form.paymentWebhookSecretEnc);
    if (!secret) {
      throw new Error('Payment webhook is not configured for this form');
    }
    return { formId: form.id, secret };
  }

  static async deleteForm(id: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id }, { slug: id }, { formCode: id }],
        userId: effectiveUserId
      }
    });

    if (!form) {
      throw new Error('No form found with that ID');
    }

    await db.form.delete({
      where: { id: form.id }
    });

    this.invalidateFormCache(form.id);
    return true;
  }

  static async deleteSubmissions(submissionIds: string[], userId?: string) {
    if (!submissionIds || submissionIds.length === 0) return { deletedCount: 0, deletedLeadsCount: 0 };

    const effectiveUserId = this.requireUserId(userId);
    const submissions = await db.formSubmission.findMany({
      where: {
        id: { in: submissionIds },
        form: { userId: effectiveUserId }
      },
      select: { id: true }
    });

    if (submissions.length === 0) return { deletedCount: 0, deletedLeadsCount: 0 };
    const subIds = submissions.map((s: any) => s.id);

    await db.formSubmissionValue.deleteMany({
      where: { submissionId: { in: subIds } }
    });

    const subDeleteResult = await db.formSubmission.deleteMany({
      where: { id: { in: subIds } }
    });

    return {
      deletedCount: subDeleteResult.count,
      deletedLeadsCount: 0
    };
  }

  static async deleteSubmission(submissionId: string, userId?: string) {
    const res = await this.deleteSubmissions([submissionId], userId);
    if (res.deletedCount === 0) {
      throw new Error('Submission not found');
    }
    return res;
  }

  static async deleteAllSubmissions(formId: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id: formId }, { slug: formId }, { formCode: formId }],
        userId: effectiveUserId
      }
    });

    if (!form) {
      throw new Error('No form found with that ID');
    }

    const allSubs = await db.formSubmission.findMany({
      where: { formId: form.id },
      select: { id: true }
    });

    if (allSubs.length === 0) return { deletedCount: 0, deletedLeadsCount: 0 };

    return await this.deleteSubmissions(
      allSubs.map((s: any) => s.id),
      effectiveUserId
    );
  }

  static async getFormSubmissions(id: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id }, { slug: id }, { formCode: id }],
        userId: effectiveUserId
      }
    });

    if (!form) {
      throw new Error('No form found with that ID');
    }

    const submissions = await db.formSubmission.findMany({
      where: { formId: form.id },
      include: {
        values: {
          include: {
            field: true
          }
        }
      },
      orderBy: { submittedAt: 'desc' }
    });

    return submissions.map((sub: any) => ({
      ...sub,
      status: sub.status || 'new',
      lead: null
    }));
  }

  static async updateSubmissionStatus(submissionId: string, status: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const submission = await db.formSubmission.findFirst({
      where: {
        id: submissionId,
        form: { userId: effectiveUserId }
      }
    });

    if (!submission) {
      throw new Error('Submission not found');
    }

    await db.formSubmission.update({
      where: { id: submission.id },
      data: { status }
    });

    return {
      submissionId: submission.id,
      leadId: submission.leadId || null,
      status,
      lead: null
    };
  }

  static async exportSubmissionsCsv(id: string, userId?: string): Promise<{ filename: string; csv: string }> {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id }, { slug: id }, { formCode: id }],
        userId: effectiveUserId
      },
      include: {
        fields: { orderBy: { order: 'asc' } }
      }
    });

    if (!form) throw new Error('No form found with that ID');

    const submissions = await db.formSubmission.findMany({
      where: { formId: form.id },
      include: {
        values: {
          include: { field: true }
        }
      },
      orderBy: { submittedAt: 'desc' }
    });

    const fieldHeaders = form.fields.map((f: any) => f.label.replace(/"/g, '""'));
    const headers = [
      'Submission ID', 'Date & Time', 'Lead Status', ...fieldHeaders,
      'IP Address', 'Referrer', 'Event ID', 'Meta CAPI Status',
      'Payment Status', 'Payment Order ID', 'Payment Provider', 'Payment Amount', 'Payment Currency', 'Paid At'
    ];

    const escapeCsv = (val: any) => {
      let str = String(val ?? '');
      // Neutralize CSV/formula injection: a leading =, +, -, @, tab or CR can be
      // interpreted as a formula by spreadsheet apps (Excel/Sheets) when the export
      // is opened. Prefix such values with a single quote so they render as text.
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = submissions.map((sub: any) => {
      const fieldValues = form.fields.map((f: any) => {
        const match = sub.values.find((v: any) => v.fieldId === f.id);
        if (!match) return '';
        if (match.fileUrl) return `${match.fileName || 'File'}: ${match.fileUrl}`;
        return match.value || '';
      });

      return [
        escapeCsv(sub.id),
        escapeCsv(new Date(sub.submittedAt).toISOString()),
        escapeCsv(sub.status || 'new'),
        ...fieldValues.map(escapeCsv),
        escapeCsv(sub.ipAddress || ''),
        escapeCsv(sub.referrer || ''),
        escapeCsv(sub.eventId || ''),
        escapeCsv(sub.capiStatus || ''),
        escapeCsv(sub.paymentStatus || 'not_started'),
        escapeCsv(sub.paymentOrderId || ''),
        escapeCsv(sub.paymentProvider || ''),
        escapeCsv(sub.paymentAmount?.toString() || ''),
        escapeCsv(sub.paymentCurrency || ''),
        escapeCsv(sub.paidAt ? new Date(sub.paidAt).toISOString() : '')
      ].join(',');
    });

    const csvContent = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const cleanTitle = form.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const filename = `${cleanTitle}_submissions_${Date.now()}.csv`;

    return { filename, csv: csvContent };
  }

  // ─── External REST API for Custom CRMs ───────────────────────────────────

  static async getFormSubmissionsByApiKey(
    formIdOrSlug: string,
    apiKey: string,
    options?: { page?: number; limit?: number; since?: string }
  ) {
    if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('fkey_')) {
      throw new Error('Invalid or missing API key');
    }

    const form = await db.form.findFirst({
      where: {
        OR: [{ id: formIdOrSlug }, { slug: formIdOrSlug }, { formCode: formIdOrSlug }],
      },
      include: {
        fields: { orderBy: { order: 'asc' } }
      }
    });

    if (!form || !form.apiKey || !timingSafeSecretEquals(apiKey, form.apiKey)) {
      throw new Error('Unauthorized: Invalid API key for this form');
    }

    const page = Math.max(1, Number(options?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(options?.limit) || 20));
    const skip = (page - 1) * limit;

    const whereClause: any = { formId: form.id };
    if (options?.since) {
      whereClause.submittedAt = { gte: new Date(options.since) };
    }

    const [total, rawSubmissions] = await Promise.all([
      db.formSubmission.count({ where: whereClause }),
      db.formSubmission.findMany({
        where: whereClause,
        include: {
          values: {
            include: { field: true }
          }
        },
        orderBy: { submittedAt: 'desc' },
        skip,
        take: limit
      })
    ]);

    const formattedSubmissions = rawSubmissions.map((sub: any) => {
      const data: Record<string, any> = {};
      sub.values.forEach((v: any) => {
        const key = v.field.mapping || v.field.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/(^_|_$)/g, '');
        data[key] = v.fileUrl ? { url: v.fileUrl, name: v.fileName, text: v.value } : v.value;
      });

      return {
        id: sub.id,
        status: sub.status || 'new',
        submittedAt: sub.submittedAt,
        ipAddress: sub.ipAddress,
        referrer: sub.referrer,
        eventId: sub.eventId || null,
        capiStatus: sub.capiStatus || null,
        capiEventsReceived: sub.capiEventsReceived ?? null,
        data
      };
    });

    return {
      form: {
        id: form.id,
        title: form.title,
        slug: form.slug,
        formCode: form.formCode,
        formType: form.formType
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      submissions: formattedSubmissions
    };
  }

  // ─── Public Methods for Form Submissions & Views ──────────────────────────

  static async getFormBySlug(slug: string, isViewEvent: boolean = false) {
    const form = await db.form.findFirst({
      where: {
        OR: [{ slug }, { formCode: slug }, { id: slug }]
      },
      include: {
        fields: {
          orderBy: { order: 'asc' }
        }
      }
    });

    if (!form) {
      throw new Error('Form not found');
    }

    if (!form.isActive) {
      throw new Error('This form is currently inactive');
    }

    if (isViewEvent) {
      db.form
        .update({
          where: { id: form.id },
          data: { viewsCount: { increment: 1 } }
        })
        .catch((err: any) => console.error('Failed to increment form views:', err));
    }

    const mappedFields = form.fields.map((f: any) => ({
      ...f,
      pageId: (f.validation as any)?.pageId || (f.options as any)?.pageId || 'page_1'
    }));

    const { paymentWebhookSecretEnc: _paymentWebhookSecretEnc, ...safeForm } = form;
    const sanitizedSettings = this.sanitizePublicFormSettings(form.settings);
    const linkedPixel = await this.getPublicLinkedPixel(
      sanitizedSettings?.linkedTrafficLinkId,
      sanitizedSettings?.pixelEventName || sanitizedSettings?.metaCapi?.eventName || 'Lead',
      sanitizedSettings?.pixelCurrency || sanitizedSettings?.metaCapi?.currency || 'INR'
    );
    return {
      ...safeForm,
      settings: sanitizedSettings,
      linkedPixel,
      fields: mappedFields
    };
  }

  static async findExistingIdempotentSubmission(
    formId: string,
    idempotencyKey?: string
  ): Promise<any | null> {
    if (!idempotencyKey || !idempotencyKey.trim()) return null;
    try {
      const existing = await db.formSubmission.findFirst({
        where: { formId, eventId: idempotencyKey.trim().slice(0, 120) },
        select: { id: true, eventId: true, submittedAt: true },
      });
      return existing || null;
    } catch {
      return null;
    }
  }

  static async submitForm(
    slug: string,
    rawPayload: Record<string, any>,
    meta?: SubmissionMeta
  ) {
    if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
      throw new Error('Invalid submission format');
    }

    const values = extractNormalizedSubmissionValues(rawPayload);

    const form = await db.form.findFirst({
      where: {
        OR: [{ slug }, { formCode: slug }, { id: slug }]
      },
      include: { fields: { orderBy: { order: 'asc' } } }
    });

    if (!form) throw new Error('Form not found');
    if (!form.isActive) throw new Error('This form is currently inactive');

    const settings = (form.settings as FormSettings) || {};

    const allowedDomains = Array.isArray(settings.allowedDomains) ? settings.allowedDomains : [];
    if (allowedDomains.length > 0) {
      const incomingOrigin =
        meta?.origin ||
        (meta?.referrer
          ? (() => {
              try {
                return new URL(meta.referrer).origin;
              } catch {
                return '';
              }
            })()
          : '');
      if (incomingOrigin && !allowedDomains.some((d) => isSafeOriginMatch(d, incomingOrigin))) {
        throw new Error(`Domain origin '${incomingOrigin}' is not authorized to submit to this form`);
      }
    }

    const idempKey = meta?.idempotencyKey || (meta?.hasExplicitEventId ? meta.eventId : undefined);
    const idempCacheKey = idempKey ? `submit:${form.id}:${idempKey}` : '';
    if (idempCacheKey) {
      const cached = this.getCachedIdempotentResult(idempCacheKey);
      if (cached) return cached;

      const inFlight = this.inFlightIdempotency.get(idempCacheKey);
      if (inFlight) {
        const settled = await inFlight;
        return { ...settled, deduplicated: true };
      }
    }

    const executeSubmission = async () => {
      if (idempKey) {
        const existingSub = await this.findExistingIdempotentSubmission(form.id, idempKey);
        if (existingSub) {
          return {
            success: true,
            deduplicated: true,
            submissionId: existingSub.id,
            eventId: existingSub.eventId || idempKey,
            redirectUrl: settings.redirectUrl || null,
            pixelEventName: FormCapiService.getFormSubmissionEventName(
              settings.metaCapi?.enabled && settings.metaCapi?.eventName
                ? settings.metaCapi.eventName
                : settings.pixelEventName || 'Lead'
            ),
            customData: {
              currency: settings.metaCapi?.currency || 'INR',
              value: settings.metaCapi?.defaultValue,
              orderId: undefined,
              contentName: form.title,
            },
            successMessage: settings.successMessage || 'Thank you! Your submission has been received.',
          };
        }
      }

      const resolveFieldValue = (field: any) => FormsService.resolveFieldValueFromObject(field, values);

      const missingFields: Array<{ key: string; label: string }> = [];
      form.fields.forEach((field: any) => {
        if (field.required && !['HEADING', 'PARAGRAPH', 'DIVIDER'].includes(field.type)) {
          const val = resolveFieldValue(field);
          if (val === undefined || val === null || val === '') {
            const preferredKey =
              field.mapping ||
              String(field.label || 'field')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '_')
                .replace(/^_+|_+$/g, '');
            missingFields.push({ key: preferredKey, label: field.label });
          }
        }
      });

      const capiSignals = FormsService.extractCapiUserAndCommerceData(form.fields, values, meta, settings);

      const leadData: Record<string, any> = {
        email: capiSignals.email,
        name: capiSignals.fullName,
        phone: capiSignals.phone,
        company: capiSignals.company,
        budget: capiSignals.value ?? 0,
        source: `Web Form: ${form.title} (${form.formCode || form.id})`
      };

      const invalidFields: Array<{ key: string; label: string; reason: string }> = [];
      if (leadData.email) {
        const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!emailPattern.test(leadData.email.trim())) {
          invalidFields.push({
            key: 'email',
            label: 'Email',
            reason: 'Please enter a valid email address (e.g. user@gmail.com)',
          });
        }
      }

      if (leadData.phone) {
        const phoneCheck = normalizeAndValidatePhoneDigits(leadData.phone);
        if (!phoneCheck.valid) {
          invalidFields.push({
            key: 'phone',
            label: 'Phone',
            reason: 'Please enter a valid phone number (7 to 15 digits)',
          });
        }
      }

      if (missingFields.length > 0 || invalidFields.length > 0) {
        const summaryParts: string[] = [];
        if (missingFields.length > 0) {
          summaryParts.push(
            `Missing required fields: ${missingFields.map((f) => `${f.label} (${f.key})`).join(', ')}`
          );
        }
        if (invalidFields.length > 0) {
          summaryParts.push(
            `Invalid fields: ${invalidFields.map((f) => `${f.label} (${f.reason})`).join('; ')}`
          );
        }
        throw new FormValidationError(summaryParts.join(' | '), {
          statusCode: 422,
          missingFields,
          invalidFields,
        });
      }

      if (settings.disallowDuplicateSubmissions && (leadData.email || leadData.phone)) {
        const duplicateConditions: any[] = [];
        if (leadData.email) {
          duplicateConditions.push({
            value: { equals: leadData.email.trim(), mode: 'insensitive' as const }
          });
        }
        if (leadData.phone) {
          const phoneDigits = leadData.phone.replace(/\D/g, '');
          const last10 = phoneDigits.slice(-10);
          duplicateConditions.push({ value: { equals: leadData.phone.trim() } });
          if (last10.length >= 7) {
            duplicateConditions.push({ value: { contains: last10 } });
            if (last10.length === 10) {
              duplicateConditions.push({ value: { contains: `${last10.slice(0, 5)} ${last10.slice(5)}` } });
              duplicateConditions.push({ value: { contains: `${last10.slice(0, 3)} ${last10.slice(3, 6)} ${last10.slice(6)}` } });
            }
          }
        }

        const existingSubmissionValue = await db.formSubmissionValue.findFirst({
          where: {
            submission: { formId: form.id },
            OR: duplicateConditions
          },
          select: { id: true }
        });

        if (existingSubmissionValue) {
          throw new Error('A submission with this contact information (phone number or email) already exists. Multiple submissions are not allowed for this form.');
        }
      }

      const submissionValues = form.fields
        .filter((f: any) => !['HEADING', 'PARAGRAPH', 'DIVIDER'].includes(f.type))
        .map((field: any) => {
          const val = resolveFieldValue(field);
          let fileUrl: string | null = null;
          let fileName: string | null = null;
          let textValue = '';

          if (typeof val === 'object' && val !== null && val.url) {
            fileUrl = val.url;
            fileName = val.name || 'attachment';
            textValue = val.url;
          } else if (Array.isArray(val)) {
            textValue = val.join(', ');
          } else {
            textValue = String(val ?? '');
          }

          return {
            fieldId: field.id,
            value: textValue,
            fileUrl,
            fileName
          };
        });

      const eventId = (meta?.idempotencyKey || meta?.eventId || '').trim() || crypto.randomUUID();

      const submission = await db.formSubmission.create({
        data: {
          formId: form.id,
          userId: form.userId,
          companyId: form.companyId || null,
          status: 'new',
          ipAddress: meta?.ipAddress || null,
          userAgent: meta?.userAgent || null,
          referrer: meta?.referrer || null,
          eventId,
          paymentOrderId: capiSignals.orderId || null,
          values: {
            create: submissionValues
          }
        },
        select: {
          id: true,
          submittedAt: true
        }
      });

      // Non-blocking outbound webhook dispatch
      if (settings.webhookUrl && typeof settings.webhookUrl === 'string' && settings.webhookUrl.startsWith('http')) {
        const salesSettings = settings.salesSettings || {};
        const isSalesForm = form.formType === 'SALES_ACTIVITY' || settings.isSalesActivity === true || salesSettings.isSalesActivity === true;
        const webhookPayload = {
          event: 'form.submitted',
          formId: form.id,
          formCode: form.formCode || form.id,
          formType: form.formType,
          isSalesActivity: isSalesForm,
          formTitle: form.title,
          submissionId: submission.id,
          submittedAt: submission.submittedAt,
          lead: leadData,
          answers: submissionValues,
          meta: {
            ipAddress: meta?.ipAddress || null,
            userAgent: meta?.userAgent || null,
            referrer: meta?.referrer || null
          }
        };

        setImmediate(() => {
          axios
            .post(settings.webhookUrl!, webhookPayload, {
              headers: {
                'Content-Type': 'application/json',
                'X-180workspace-Event': 'form.submitted',
                'X-180workspace-Form-Id': form.id
              },
              timeout: 5000
            })
            .catch((err: any) => {
              console.warn(`[Webhook Error] Failed to post form submission to ${settings.webhookUrl}:`, err?.message || err);
            });
        });
      }

      const fbclid = meta?.fbclid || (typeof values._fbclid === 'string' ? values._fbclid : typeof values.fbclid === 'string' ? values.fbclid : undefined);
      const resolvedFbc = meta?.fbc || FormCapiService.synthesizeFbc(fbclid);
      const resolvedEventSourceUrl = meta?.eventSourceUrl || meta?.referrer || undefined;
      const effectiveEventName = FormCapiService.getFormSubmissionEventName(
        settings.metaCapi?.enabled && settings.metaCapi?.eventName
          ? settings.metaCapi.eventName
          : settings.pixelEventName || 'Lead'
      );

      this.queueCapiDispatch({
        form,
        submission,
        settings,
        meta,
        capiSignals,
        eventId,
        fbclid,
        resolvedFbp: meta?.fbp,
        resolvedFbc,
        resolvedEventSourceUrl,
        effectiveEventName,
      });

      const responseData = {
        success: true,
        submissionId: submission.id,
        eventId,
        successMessage: settings.successMessage || 'Thank you! Your submission has been received.',
        redirectUrl: settings.redirectUrl || null,
        pixelEventName: effectiveEventName,
        customData: {
          currency: capiSignals.currency,
          value: capiSignals.value ?? settings.pixelDefaultValue ?? settings.metaCapi?.defaultValue,
          orderId: capiSignals.orderId,
          contentName: form.title,
        }
      };
      if (idempCacheKey) {
        this.setCachedIdempotentResult(idempCacheKey, responseData);
      }
      return responseData;
    };

    if (!idempCacheKey) {
      return await executeSubmission();
    }

    const promise = executeSubmission();
    this.inFlightIdempotency.set(idempCacheKey, promise);
    try {
      return await promise;
    } finally {
      this.inFlightIdempotency.delete(idempCacheKey);
    }
  }

  public static flattenPayload(obj: any, prefix = ''): Record<string, any> {
    const result: Record<string, any> = {};
    if (!obj || typeof obj !== 'object') return result;

    for (const [key, value] of Object.entries(obj)) {
      if (key.startsWith('_')) continue;

      const newKey = prefix ? `${prefix}.${key}` : key;
      if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        Object.assign(result, this.flattenPayload(value, newKey));
      } else if (Array.isArray(value)) {
        result[newKey] = value.map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v))).join(', ');
      } else {
        result[newKey] = value;
      }
    }
    return result;
  }

  public static inferFieldType(key: string, value: any): string {
    const lowerKey = key.toLowerCase();
    const strVal = String(value || '').trim();

    if (lowerKey.includes('email') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) return 'EMAIL';
    if (lowerKey.includes('phone') || lowerKey.includes('mobile') || lowerKey.includes('tel') || lowerKey.includes('whatsapp') || /^(\+?\d{1,4}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}$/.test(strVal)) {
      return 'PHONE';
    }
    const isNumericLiteral = strVal !== '' && /^[-+]?\d+(\.\d+)?$/.test(strVal);
    if (
      typeof value === 'number' ||
      (isNumericLiteral && (
        lowerKey.includes('budget') ||
        lowerKey.includes('price') ||
        lowerKey.includes('amount') ||
        lowerKey.includes('cost') ||
        lowerKey.includes('quantity') ||
        lowerKey.includes('deal_value') ||
        lowerKey.includes('dealvalue')
      ))
    ) {
      return 'NUMBER';
    }
    if (lowerKey.includes('date') || lowerKey.includes('dob') || lowerKey.includes('birthday') || (/^\d{4}-\d{2}-\d{2}/.test(strVal) && !isNaN(Date.parse(strVal)))) {
      return 'DATE';
    }
    if (
      strVal.length > 120 ||
      lowerKey.includes('message') ||
      lowerKey.includes('description') ||
      lowerKey.includes('notes') ||
      lowerKey.includes('comment') ||
      lowerKey.includes('bio') ||
      lowerKey.includes('inquiry') ||
      lowerKey.includes('requirement')
    ) {
      return 'TEXTAREA';
    }
    if (typeof value === 'boolean' || strVal === 'true' || strVal === 'false') return 'CHECKBOX';

    return 'TEXT';
  }

  public static humanizeKey(key: string): string {
    return key
      .replace(/[._\-]+/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();
  }

  static async ingestHeadlessSubmission(
    identifier: string,
    rawPayload: any,
    meta?: SubmissionMeta
  ) {
    if (!rawPayload || typeof rawPayload !== 'object') {
      throw new Error('Invalid submission payload format');
    }

    const form = await this.getCachedOrFetchForm(identifier);

    if (!form) throw new Error('Endpoint not found');
    if (!form.isActive) throw new Error('This endpoint is currently inactive');

    const settings = (form.settings as FormSettings) || {};

    const honeypotKeys = ['_gotcha', '_honey', '_bot_check', 'honey_pot', 'spam_check'];
    if (settings.honeypotField) honeypotKeys.push(settings.honeypotField);
    const honeypotTriggered = honeypotKeys.some((k) => {
      const v = rawPayload[k];
      return v !== undefined && v !== null && String(v).trim() !== '';
    });

    if (honeypotTriggered) {
      return {
        success: true,
        quarantined: true,
        submissionId: 'quarantined-bot-submission',
        formCode: form.formCode || form.id,
        dealId: null,
        redirectUrl: null,
        pixelEventName: settings.pixelEventName || 'Lead',
        successMessage: 'Submission received successfully'
      };
    }

    const allowedDomains = settings.allowedDomains || [];
    if (allowedDomains.length > 0) {
      const incomingOrigin =
        meta?.origin ||
        (meta?.referrer
          ? (() => {
              try {
                return new URL(meta.referrer).origin;
              } catch {
                return '';
              }
            })()
          : '');

      if (incomingOrigin) {
        const isAllowed = allowedDomains.some((domain) => isSafeOriginMatch(domain, incomingOrigin));

        if (!isAllowed) {
          throw new Error(`Domain origin '${incomingOrigin}' is not authorized to submit to this endpoint`);
        }
      }
    }

    const idempKey = meta?.idempotencyKey || (meta?.hasExplicitEventId ? meta.eventId : undefined);
    const idempCacheKey = idempKey ? `capture:${form.id}:${idempKey}` : '';
    if (idempCacheKey) {
      const cached = this.getCachedIdempotentResult(idempCacheKey);
      if (cached) return cached;

      const inFlight = this.inFlightIdempotency.get(idempCacheKey);
      if (inFlight) {
        const settled = await inFlight;
        return { ...settled, deduplicated: true };
      }
    }

    const executeCapture = async () => {
      if (idempKey) {
        const existingSub = await this.findExistingIdempotentSubmission(form.id, idempKey);
        if (existingSub) {
          return {
            success: true,
            deduplicated: true,
            submissionId: existingSub.id,
            eventId: existingSub.eventId || idempKey,
            formCode: form.formCode || form.id,
            dealId: null,
            leadId: null,
            clientId: null,
            redirectUrl: rawPayload._next || rawPayload._redirect || settings.redirectUrl || null,
            pixelEventName: FormCapiService.getFormSubmissionEventName(
              settings.metaCapi?.enabled && settings.metaCapi?.eventName
                ? settings.metaCapi.eventName
                : settings.pixelEventName || 'Lead'
            ),
            customData: {
              currency: settings.metaCapi?.currency || 'INR',
              value: settings.metaCapi?.defaultValue,
              orderId: undefined,
              contentName: form.title,
            },
            successMessage: settings.successMessage || 'Thank you! Your submission has been captured.',
            data: this.flattenPayload(rawPayload),
          };
        }
      }

      const normalizedValues = extractNormalizedSubmissionValues(rawPayload);
      const flattened = this.flattenPayload(normalizedValues);
      const discoveredFieldKeys = Object.keys(flattened);

      const currentFields = [...(form.fields || [])];
      const nextOrder = currentFields.length;

      // Schema Lock Security Guard: Unauthenticated public capture endpoints MUST NOT
      // mutate FormField schema rows unless `settings.allowAutoSchema === true`.
      if (settings.allowAutoSchema === true) {
        const allUnmappedKeys = discoveredFieldKeys.filter((key) => {
          if (!sanitizeMappingKey(key)) return false;
          const isAlreadyMapped = currentFields.some((f) => {
            const val = FormsService.resolveFieldValueFromObject(f, { [key]: flattened[key] });
            return val !== undefined && val !== null && val !== '';
          });
          return !isAlreadyMapped;
        });

        const remainingCapacity = Math.max(0, MAX_FORM_FIELDS_PER_FORM - currentFields.length);
        const unmappedKeys = allUnmappedKeys.slice(0, remainingCapacity);
        if (allUnmappedKeys.length > unmappedKeys.length) {
          console.warn(
            `[FormsService.ingestHeadlessSubmission] field cap reached for form ${form.id}: ` +
              `${allUnmappedKeys.length - unmappedKeys.length} key(s) not promoted to schema`
          );
        }

        if (unmappedKeys.length > 0) {
          const createdFields = await Promise.all(
            unmappedKeys.map((key, idx) => {
              const safeMapping = sanitizeMappingKey(key) || key.slice(0, 64);
              const inferredType = ALLOWED_FIELD_TYPES.has(this.inferFieldType(key, flattened[key]))
                ? this.inferFieldType(key, flattened[key])
                : 'TEXT';
              const humanLabel = sanitizeSchemaText(this.humanizeKey(key), 120) || 'Field';
              return db.formField
                .create({
                  data: {
                    formId: form.id,
                    label: humanLabel,
                    type: inferredType,
                    mapping: safeMapping,
                    required: false,
                    order: nextOrder + idx
                  }
                })
                .catch(() => null);
            })
          );
          createdFields.filter(Boolean).forEach((f: any) => {
            currentFields.push(f);
            if (!form.fields.some((ef: any) => ef.id === f.id)) {
              form.fields.push(f);
            }
          });
          this.invalidateFormCache(form.id);
          this.formCache.set(identifier, { form, cachedAt: Date.now() });
        }
      }

      // Structured HTTP 422 validation parity for forms with configured required fields / email / phone
      const missingFields: Array<{ key: string; label: string }> = [];
      currentFields.forEach((field: any) => {
        if (field.required && !['HEADING', 'PARAGRAPH', 'DIVIDER'].includes(field.type)) {
          const matchedVal = FormsService.resolveFieldValueFromObject(field, flattened);
          if (matchedVal === undefined || matchedVal === null || String(matchedVal).trim() === '') {
            const preferredKey =
              field.mapping ||
              String(field.label || 'field')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '_')
                .replace(/^_+|_+$/g, '');
            missingFields.push({ key: preferredKey, label: field.label });
          }
        }
      });

      const capiSignals = FormsService.extractCapiUserAndCommerceData(currentFields, flattened, meta, settings);

      const leadData: Record<string, any> = {
        email: capiSignals.email,
        name: capiSignals.fullName,
        phone: capiSignals.phone,
        company: capiSignals.company,
        budget: capiSignals.value ?? 0,
        source: `Website Capture: ${form.title} (#${form.formCode || form.id})`
      };

      const invalidFields: Array<{ key: string; label: string; reason: string }> = [];
      if (leadData.email) {
        const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!emailPattern.test(leadData.email.trim())) {
          invalidFields.push({
            key: 'email',
            label: 'Email',
            reason: 'Please enter a valid email address (e.g. user@gmail.com)',
          });
        }
      }

      if (leadData.phone) {
        const phoneCheck = normalizeAndValidatePhoneDigits(leadData.phone);
        if (!phoneCheck.valid) {
          invalidFields.push({
            key: 'phone',
            label: 'Phone',
            reason: 'Please enter a valid phone number (7 to 15 digits)',
          });
        }
      }

      if (missingFields.length > 0 || invalidFields.length > 0) {
        const summaryParts: string[] = [];
        if (missingFields.length > 0) {
          summaryParts.push(
            `Missing required fields: ${missingFields.map((f) => `${f.label} (${f.key})`).join(', ')}`
          );
        }
        if (invalidFields.length > 0) {
          summaryParts.push(
            `Invalid fields: ${invalidFields.map((f) => `${f.label} (${f.reason})`).join('; ')}`
          );
        }
        throw new FormValidationError(summaryParts.join(' | '), {
          statusCode: 422,
          missingFields,
          invalidFields,
        });
      }

      /* Lead summary fields are populated above from capiSignals */

      if (settings.disallowDuplicateSubmissions && (leadData.email || leadData.phone)) {
        const duplicateConditions: any[] = [];
        if (leadData.email) {
          duplicateConditions.push({ value: { equals: leadData.email.trim(), mode: 'insensitive' as const } });
        }
        if (leadData.phone) {
          const phoneDigits = leadData.phone.replace(/\D/g, '');
          const last10 = phoneDigits.slice(-10);
          duplicateConditions.push({ value: { equals: leadData.phone.trim() } });
          if (last10.length >= 7) {
            duplicateConditions.push({ value: { contains: last10 } });
          }
        }

        const existingSubmissionValue = await db.formSubmissionValue.findFirst({
          where: {
            submission: { formId: form.id },
            OR: duplicateConditions
          },
          select: { id: true }
        });

        if (existingSubmissionValue) {
          throw new Error('A submission with this contact information (email or phone) already exists. Multiple submissions are not allowed.');
        }
      }

      const submissionValues = currentFields
        .filter((f: any) => !['HEADING', 'PARAGRAPH', 'DIVIDER'].includes(f.type))
        .map((field: any) => {
          const matchedVal = FormsService.resolveFieldValueFromObject(field, flattened);
          const strVal =
            matchedVal !== undefined && matchedVal !== null
              ? typeof matchedVal === 'object'
                ? JSON.stringify(matchedVal)
                : String(matchedVal)
              : '';
          return {
            fieldId: field.id,
            value: strVal,
            fileUrl: null,
            fileName: null
          };
        })
        .filter((sv) => sv.value !== '');

      const eventId =
        (meta?.idempotencyKey && meta.idempotencyKey.trim()) ||
        (meta?.eventId && meta.eventId.trim()) ||
        (typeof rawPayload._event_id === 'string' && rawPayload._event_id.trim()) ||
        (typeof rawPayload.eventId === 'string' && rawPayload.eventId.trim()) ||
        (typeof rawPayload.event_id === 'string' && rawPayload.event_id.trim()) ||
        crypto.randomUUID();

      const submission = await db.formSubmission.create({
        data: {
          formId: form.id,
          userId: form.userId,
          companyId: form.companyId || null,
          status: 'new',
          ipAddress: meta?.ipAddress || null,
          userAgent: meta?.userAgent || null,
          referrer: meta?.referrer || meta?.origin || null,
          eventId,
          values: {
            create: submissionValues
          }
        }
      });

      if (settings.webhookUrl && typeof settings.webhookUrl === 'string' && settings.webhookUrl.startsWith('http')) {
        const webhookPayload = {
          event: 'form.submitted',
          endpointType: 'HEADLESS_ENDPOINT',
          formId: form.id,
          formCode: form.formCode || form.id,
          formTitle: form.title,
          submissionId: submission.id,
          submittedAt: submission.submittedAt,
          lead: leadData,
          data: flattened
        };

        axios
          .post(settings.webhookUrl, webhookPayload, {
            timeout: 5000,
            headers: { 'Content-Type': 'application/json', 'User-Agent': '180workspace-Webhook/1.0' }
          })
          .catch((err: any) => {
            console.error(`Webhook delivery failed for form ${form.id} to ${settings.webhookUrl}:`, err.message);
          });
      }

      const fbclid =
        meta?.fbclid ||
        (typeof rawPayload.fbclid === 'string' ? rawPayload.fbclid : undefined) ||
        (typeof rawPayload._fbclid === 'string' ? rawPayload._fbclid : undefined);
      const resolvedFbp = meta?.fbp || (typeof rawPayload._fbp === 'string' ? rawPayload._fbp : typeof rawPayload.fbp === 'string' ? rawPayload.fbp : undefined);
      const resolvedFbc =
        meta?.fbc ||
        (typeof rawPayload._fbc === 'string' ? rawPayload._fbc : typeof rawPayload.fbc === 'string' ? rawPayload.fbc : undefined) ||
        FormCapiService.synthesizeFbc(fbclid);
      const resolvedEventSourceUrl =
        meta?.eventSourceUrl ||
        (typeof rawPayload._event_source_url === 'string' ? rawPayload._event_source_url : undefined) ||
        meta?.referrer ||
        meta?.origin ||
        undefined;
      const effectiveEventName = FormCapiService.getFormSubmissionEventName(
        settings.metaCapi?.enabled && settings.metaCapi?.eventName
          ? settings.metaCapi.eventName
          : settings.pixelEventName || 'Lead'
      );

      this.queueCapiDispatch({
        form,
        submission,
        settings,
        meta,
        capiSignals,
        eventId,
        fbclid,
        resolvedFbp,
        resolvedFbc,
        resolvedEventSourceUrl,
        effectiveEventName,
      });

      const redirectUrl = rawPayload._next || rawPayload._redirect || settings.redirectUrl || null;

      const responseData = {
        success: true,
        submissionId: submission.id,
        eventId,
        formCode: form.formCode || form.id,
        dealId: null,
        leadId: null,
        clientId: null,
        redirectUrl,
        pixelEventName: effectiveEventName,
        customData: {
          currency: capiSignals.currency,
          value: capiSignals.value ?? settings.pixelDefaultValue ?? settings.metaCapi?.defaultValue,
          orderId: capiSignals.orderId,
          contentName: form.title,
        },
        successMessage: settings.successMessage || 'Thank you! Your submission has been captured.',
        data: flattened
      };
      if (idempCacheKey) {
        this.setCachedIdempotentResult(idempCacheKey, responseData);
      }
      return responseData;
    };

    if (!idempCacheKey) {
      return await executeCapture();
    }

    const promise = executeCapture();
    this.inFlightIdempotency.set(idempCacheKey, promise);
    try {
      return await promise;
    } finally {
      this.inFlightIdempotency.delete(idempCacheKey);
    }
  }

  /**
   * Validates and normalizes a public Services or Courses bottom-sheet inquiry payload.
   */
  static validatePublicVanityInquiryPayload(rawPayload: Record<string, any>) {
    if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
      throw new Error('Invalid inquiry payload format');
    }

    const honeypotKeys = ['_gotcha', '_honey', '_bot_check', 'honey_pot', 'spam_check'];
    const honeypotTriggered = honeypotKeys.some((k) => {
      const v = rawPayload[k];
      return v !== undefined && v !== null && String(v).trim() !== '';
    });

    const trimStr = (val: unknown, maxLen = 500): string =>
      typeof val === 'string' ? val.trim().slice(0, maxLen) : '';

    const offeringType: 'service' | 'course' =
      rawPayload.offeringType === 'course' ? 'course' : 'service';

    const selectedOffering = trimStr(
      rawPayload.selectedOffering || rawPayload.serviceSlug || rawPayload.courseSlug || rawPayload.slug,
      160
    );
    if (!selectedOffering) {
      throw new Error('Please select a service or course before submitting.');
    }

    const fullName = trimStr(rawPayload.fullName || rawPayload.name, 120);
    if (!honeypotTriggered && fullName.length < 2) {
      throw new Error('Please enter your full name (minimum 2 characters).');
    }

    const email = trimStr(rawPayload.email, 180).toLowerCase();
    const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!honeypotTriggered && !emailPattern.test(email)) {
      throw new Error('Please enter a valid work or personal email address.');
    }

    const phoneCheck = normalizeAndValidatePhoneDigits(rawPayload.phone || rawPayload.whatsapp);
    const phone = trimStr(rawPayload.phone || rawPayload.whatsapp, 40);
    if (!honeypotTriggered && !phoneCheck.valid) {
      throw new Error('Please enter a valid mobile or WhatsApp number (7 to 15 digits).');
    }

    const agreedToTerms =
      rawPayload.agreedToTerms === true ||
      rawPayload.agreedToTerms === 'true' ||
      rawPayload.agreedToTerms === 'on';
    if (!honeypotTriggered && !agreedToTerms) {
      throw new Error('Please accept the Terms & Conditions and Privacy Policy to continue.');
    }

    const requestedSlug = trimStr(rawPayload.formSlug, 64);
    const defaultSlug =
      offeringType === 'course'
        ? process.env.PUBLIC_COURSE_INQUIRY_FORM_SLUG || 'ecmxay55mh'
        : process.env.PUBLIC_SERVICE_INQUIRY_FORM_SLUG || 'dashw592sn';
    const targetFormSlug =
      requestedSlug && /^[a-z0-9][a-z0-9-_]{2,63}$/.test(requestedSlug)
        ? requestedSlug
        : defaultSlug;

    return {
      honeypotTriggered,
      targetFormSlug,
      offeringType,
      normalizedPayload: {
        offering_type: offeringType,
        selected_offering: selectedOffering,
        offering_title: trimStr(rawPayload.offeringTitle || rawPayload.serviceTitle, 200) || selectedOffering,
        offering_category: trimStr(rawPayload.category, 100),
        price_tier: trimStr(rawPayload.priceTier, 120),
        source_page: trimStr(rawPayload.sourcePage, 300),
        full_name: fullName,
        email,
        phone,
        company: trimStr(rawPayload.company, 160),
        website_url: trimStr(rawPayload.websiteUrl, 300),
        monthly_budget: trimStr(rawPayload.monthlyBudget, 120),
        experience_level: trimStr(rawPayload.experienceLevel, 120),
        target_vertical: trimStr(rawPayload.targetVertical, 120),
        primary_goal: trimStr(rawPayload.goal, 200),
        requirements_notes: trimStr(rawPayload.notes, 2000),
        agreed_to_terms: agreedToTerms,
        utm_source: trimStr(rawPayload.utmSource, 120),
        utm_medium: trimStr(rawPayload.utmMedium, 120),
        utm_campaign: trimStr(rawPayload.utmCampaign, 160),
        utm_content: trimStr(rawPayload.utmContent, 160),
        utm_term: trimStr(rawPayload.utmTerm, 160),
        fbclid: trimStr(rawPayload.fbclid, 250),
        gclid: trimStr(rawPayload.gclid, 250),
        ttclid: trimStr(rawPayload.ttclid, 250),
        _event_id: trimStr(rawPayload.eventId || rawPayload._event_id, 100),
        _event_source_url: trimStr(rawPayload.eventSourceUrl || rawPayload._event_source_url, 500),
      },
    };
  }

  /**
   * Routes public Services/Courses bottom-sheet inquiries into the configured 180 Forms
   * endpoints (`dashw592sn` for Services / `ecmxay55mh` for Courses, or custom `formSlug`).
   */
  static async submitPublicVanityInquiry(
    rawPayload: Record<string, any>,
    meta?: SubmissionMeta
  ) {
    const validated = this.validatePublicVanityInquiryPayload(rawPayload);

    if (validated.honeypotTriggered) {
      return {
        success: true,
        quarantined: true,
        submissionId: `quarantined-${crypto.randomUUID().slice(0, 8)}`,
        eventId: crypto.randomUUID(),
        formSlug: validated.targetFormSlug,
        offeringType: validated.offeringType,
        selectedOffering: validated.normalizedPayload.selected_offering,
        pixelEventName: 'Lead',
        successMessage: 'Your inquiry has been received. Our specialist team will contact you shortly.',
      };
    }

    let form = await this.getCachedOrFetchForm(validated.targetFormSlug);

    if (!form) {
      let ownerId = (process.env.PUBLIC_INQUIRY_OWNER_ID || '').trim();
      if (!ownerId) {
        const firstUser = await db.user.findFirst({
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        });
        ownerId = firstUser?.id || '';
      }

      if (!ownerId) {
        throw new Error('Inquiry form endpoint is not provisioned yet.');
      }

      const isCourse = validated.offeringType === 'course';
      form = await db.form.upsert({
        where: { slug: validated.targetFormSlug },
        update: { isActive: true },
        create: {
          userId: ownerId,
          title: isCourse
            ? '180 Advertising Masterclass — Course Inquiries'
            : '180 Growth Services — Client Inquiries',
          description: isCourse
            ? 'Automated 180 Forms vanity capture endpoint for public Masterclass course inquiries.'
            : 'Automated 180 Forms vanity capture endpoint for managed growth & tracking services.',
          slug: validated.targetFormSlug,
          formType: 'HEADLESS_ENDPOINT',
          formCode: this.generate10CharId(),
          apiKey: this.generateApiKey(),
          isActive: true,
          settings: {
            pixelEventName: 'Lead',
            successMessage:
              'Thank you! Your inquiry is logged in our team queue. Expect a response on WhatsApp/Email within 4 business hours.',
          },
        },
        include: { fields: true },
      });

      this.invalidateFormCache(form.id);
      this.formCache.set(validated.targetFormSlug, { form, cachedAt: Date.now() });
    }

    // Ensure structured 180 Forms fields exist on `#dashw592sn` (Services) & `#ecmxay55mh` (Courses)
    // so every submission captures full FormSubmissionValue rows without relaxing global schema locks.
    await this.ensureVanityInquiryFields(form, validated.offeringType);

    await db.form
      .update({
        where: { id: form.id },
        data: { viewsCount: { increment: 1 } },
      })
      .catch(() => {});

    const result = await this.ingestHeadlessSubmission(
      validated.targetFormSlug,
      validated.normalizedPayload,
      meta
    );

    return {
      ...result,
      formSlug: validated.targetFormSlug,
      offeringType: validated.offeringType,
      selectedOffering: validated.normalizedPayload.selected_offering,
      sourcePage: validated.normalizedPayload.source_page,
    };
  }

  /**
   * Idempotently ensures the fixed structured allowlist of inquiry fields is provisioned
   * on the dedicated vanity forms (`dashw592sn` / `ecmxay55mh`).
   */
  static async ensureVanityInquiryFields(
    formOrSlug: any,
    offeringType: 'service' | 'course'
  ): Promise<void> {
    const form =
      typeof formOrSlug === 'string'
        ? await this.getCachedOrFetchForm(formOrSlug)
        : formOrSlug;
    if (!form?.id) return;

    const existingFields: any[] = Array.isArray(form.fields)
      ? form.fields
      : await db.formField.findMany({
          where: { formId: form.id },
          orderBy: { order: 'asc' },
        });

    const existingMappings = new Set(
      existingFields
        .map((f: any) => sanitizeMappingKey(String(f.mapping || f.label || '')))
        .filter(Boolean)
    );

    const spec: Array<{
      mapping: string;
      label: string;
      type: string;
      required: boolean;
      order: number;
    }> = [
      { mapping: 'full_name', label: 'Full Name', type: 'TEXT', required: true, order: 0 },
      { mapping: 'email', label: 'Email', type: 'EMAIL', required: true, order: 1 },
      { mapping: 'phone', label: 'WhatsApp / Mobile', type: 'PHONE', required: true, order: 2 },
      { mapping: 'selected_offering', label: 'Selected Offering', type: 'TEXT', required: true, order: 3 },
      { mapping: 'offering_title', label: 'Offering Title', type: 'TEXT', required: false, order: 4 },
      { mapping: 'price_tier', label: 'Package / Price Tier', type: 'TEXT', required: false, order: 5 },
      {
        mapping: 'company',
        label: offeringType === 'course' ? 'Current Role / Brand' : 'Brand / Company Name',
        type: 'TEXT',
        required: false,
        order: 6,
      },
      ...(offeringType === 'course'
        ? [
            { mapping: 'experience_level', label: 'Experience & Seat Type', type: 'TEXT', required: false, order: 7 },
            { mapping: 'primary_goal', label: 'Primary Learning Goal', type: 'TEXT', required: false, order: 8 },
          ]
        : [
            { mapping: 'monthly_budget', label: 'Monthly Ad Budget', type: 'TEXT', required: false, order: 7 },
            { mapping: 'target_vertical', label: 'Business Category', type: 'TEXT', required: false, order: 8 },
          ]),
      { mapping: 'requirements_notes', label: 'Requirements / Notes', type: 'TEXTAREA', required: false, order: 9 },
      { mapping: 'source_page', label: 'Source Page', type: 'TEXT', required: false, order: 10 },
      { mapping: 'utm_source', label: 'UTM Source', type: 'TEXT', required: false, order: 11 },
      { mapping: 'utm_medium', label: 'UTM Medium', type: 'TEXT', required: false, order: 12 },
      { mapping: 'utm_campaign', label: 'UTM Campaign', type: 'TEXT', required: false, order: 13 },
    ];

    const missing = spec.filter((item) => !existingMappings.has(item.mapping));
    if (missing.length === 0) return;

    const created = await Promise.all(
      missing.map((item) =>
        db.formField
          .create({
            data: {
              formId: form.id,
              label: item.label,
              type: item.type,
              mapping: item.mapping,
              required: item.required,
              order: item.order,
            },
          })
          .catch(() => null)
      )
    );

    const createdValid = created.filter(Boolean);
    if (createdValid.length > 0) {
      if (!Array.isArray(form.fields)) form.fields = [];
      form.fields.push(...createdValid);
      this.invalidateFormCache(form.id);
      if (form.slug) {
        this.formCache.set(form.slug, { form, cachedAt: Date.now() });
      }
    }
  }

  // ─── Developer Schema Seeding & Terminal Form API ────────────────────────

  private static buildFormSchemaDto(form: any) {
    const rawSettings = (form.settings as FormSettings) || {};
    return {
      id: form.id,
      slug: form.slug,
      formCode: form.formCode,
      title: form.title,
      description: form.description,
      formType: form.formType,
      isActive: Boolean(form.isActive),
      settings: {
        allowAutoSchema: Boolean(rawSettings.allowAutoSchema),
        allowedDomains: Array.isArray(rawSettings.allowedDomains) ? rawSettings.allowedDomains : [],
        submitButtonText: rawSettings.submitButtonText || 'Submit',
        pixelEventName: rawSettings.pixelEventName || 'Lead',
        defaultCountryCode: rawSettings.defaultCountryCode || undefined,
      },
      fields: (form.fields || []).map((f: any) => ({
        id: f.id,
        label: f.label,
        type: f.type,
        required: Boolean(f.required),
        placeholder: f.placeholder || null,
        description: f.description || null,
        options: f.options || null,
        mapping: f.mapping || sanitizeMappingKey(f.label) || null,
        order: f.order ?? 0,
        pageId: (f.validation as any)?.pageId || (f.options as any)?.pageId || 'page_1',
      })),
      endpoints: {
        submit: `/api/public/forms/${form.slug}/submit`,
        capture: `/api/public/capture/${form.slug}`,
        schema: `/api/public/forms/${form.slug}/api/schema`,
        submissions: `/api/public/forms/${form.slug}/api/submissions`,
      },
    };
  }

  private static normalizeIncomingSchemaFields(rawFields: unknown, requireNonEmpty = true) {
    if (!Array.isArray(rawFields)) {
      throw new FormValidationError('fields must be an array of field definitions.', { statusCode: 400 });
    }
    if (requireNonEmpty && rawFields.length === 0) {
      throw new FormValidationError('fields must contain at least one field definition.', { statusCode: 400 });
    }
    if (rawFields.length > MAX_FORM_FIELDS_PER_FORM) {
      throw new FormValidationError(
        `A form cannot have more than ${MAX_FORM_FIELDS_PER_FORM} fields.`,
        { statusCode: 400 }
      );
    }

    const UNSAFE_RAW_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
    const seenMappings = new Set<string>();
    const normalized: Array<{
      id?: string;
      label: string;
      type: string;
      required: boolean;
      placeholder: string | null;
      description: string | null;
      options: string[] | null;
      mapping: string;
      pageId: string;
    }> = [];

    for (let i = 0; i < rawFields.length; i++) {
      const raw = rawFields[i];
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new FormValidationError(`Invalid field object at index ${i}.`, { statusCode: 400 });
      }

      for (const candidateKey of [raw.mapping, raw.name, raw.key]) {
        if (typeof candidateKey === 'string' && UNSAFE_RAW_KEYS.has(candidateKey.trim().toLowerCase())) {
          throw new FormValidationError(`Reserved key "${candidateKey}" is not allowed.`, { statusCode: 400 });
        }
      }

      const rawType = typeof raw.type === 'string' ? raw.type.trim().toUpperCase() : 'TEXT';
      if (!ALLOWED_FIELD_TYPES.has(rawType)) {
        throw new FormValidationError(
          `Invalid field type "${raw.type}" at index ${i}. Allowed types: ${Array.from(ALLOWED_FIELD_TYPES).join(', ')}`,
          { statusCode: 400 }
        );
      }

      const label = sanitizeSchemaText(raw.label ?? raw.title ?? raw.mapping ?? raw.name, 120);
      if (!label) {
        throw new FormValidationError(`Field at index ${i} must provide a valid non-empty label.`, {
          statusCode: 400,
        });
      }

      const mapping =
        sanitizeMappingKey(raw.mapping ?? raw.name ?? raw.key ?? label) || `field_${i + 1}`;
      if (seenMappings.has(mapping)) {
        throw new FormValidationError(`Duplicate field mapping "${mapping}" in schema payload.`, {
          statusCode: 400,
        });
      }
      seenMappings.add(mapping);

      normalized.push({
        id: typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim().slice(0, 64) : undefined,
        label,
        type: rawType,
        required: Boolean(raw.required),
        placeholder: raw.placeholder ? sanitizeSchemaText(raw.placeholder, 200) : null,
        description: raw.description ? sanitizeSchemaText(raw.description, 300) : null,
        options: sanitizeFieldOptions(raw.options),
        mapping,
        pageId: sanitizeMappingKey(raw.pageId) || 'page_1',
      });
    }

    return normalized;
  }

  private static extractSafeDeveloperSettingsPatch(
    rawSettings: unknown,
    existingSettings: Record<string, any> = {}
  ): FormSettings {
    const merged: Record<string, any> = {
      ...(existingSettings && typeof existingSettings === 'object' ? existingSettings : {}),
    };

    if (!rawSettings || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
      return merged;
    }
    const src = rawSettings as Record<string, any>;

    if (src.allowAutoSchema !== undefined) {
      merged.allowAutoSchema = Boolean(src.allowAutoSchema);
    }

    if (src.allowedDomains !== undefined) {
      if (!Array.isArray(src.allowedDomains)) {
        throw new FormValidationError('settings.allowedDomains must be an array of domains.', {
          statusCode: 400,
        });
      }
      merged.allowedDomains = src.allowedDomains
        .slice(0, 25)
        .map((d: any) => sanitizeSchemaText(String(d || ''), 120).toLowerCase())
        .filter(Boolean);
    }

    if (src.submitButtonText !== undefined) {
      const btn = sanitizeSchemaText(src.submitButtonText, 60);
      if (btn) merged.submitButtonText = btn;
    }

    if (src.successMessage !== undefined) {
      merged.successMessage = sanitizeSchemaText(src.successMessage, 500);
    }

    if (src.defaultCountryCode !== undefined) {
      merged.defaultCountryCode = sanitizeSchemaText(src.defaultCountryCode, 10).toUpperCase();
    }

    if (src.pixelEventName !== undefined) {
      const evt = sanitizeSchemaText(src.pixelEventName, 40);
      if (evt) merged.pixelEventName = evt;
    }

    if (src.linkedTrafficLinkId !== undefined) {
      merged.linkedTrafficLinkId =
        src.linkedTrafficLinkId === null
          ? null
          : sanitizeSchemaText(String(src.linkedTrafficLinkId || ''), 80) || null;
    }

    if (src.pixelCurrency !== undefined) {
      const cur = sanitizeSchemaText(src.pixelCurrency, 3).toUpperCase();
      if (cur) merged.pixelCurrency = cur;
    }

    if (src.isHeadless !== undefined) {
      merged.isHeadless = Boolean(src.isHeadless);
    }

    if (src.redirectUrl !== undefined) {
      const trimmedRedirect = typeof src.redirectUrl === 'string' ? src.redirectUrl.trim() : '';
      if (!trimmedRedirect) {
        merged.redirectUrl = '';
      } else {
        let parsedRedirect: URL;
        try {
          parsedRedirect = new URL(trimmedRedirect);
        } catch {
          throw new FormValidationError('Invalid redirectUrl format.', { statusCode: 400 });
        }
        if (parsedRedirect.protocol !== 'http:' && parsedRedirect.protocol !== 'https:') {
          throw new FormValidationError('redirectUrl must use http:// or https://.', { statusCode: 400 });
        }
        merged.redirectUrl = parsedRedirect.toString();
      }
    }

    if (src.webhookUrl !== undefined) {
      validateSafeWebhookUrl(src.webhookUrl);
      merged.webhookUrl = typeof src.webhookUrl === 'string' ? src.webhookUrl.trim() : '';
    }

    return merged;
  }

  private static async applySchemaUpsert(existingForm: any, payload: any) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new FormValidationError('Invalid schema payload.', { statusCode: 400 });
    }

    const mode = payload.mode === 'replace' ? 'replace' : 'merge';
    const hasFieldsArray = payload.fields !== undefined;
    const incomingFields = hasFieldsArray ? this.normalizeIncomingSchemaFields(payload.fields, true) : [];
    const confirmDeleteData = payload.confirmDeleteData === true;
    const nextTitle =
      typeof payload.title === 'string' ? sanitizeSchemaText(payload.title, 120) : undefined;
    if (payload.title !== undefined && (!nextTitle || nextTitle.length < 2)) {
      throw new FormValidationError('Form title must be between 2 and 120 characters.', { statusCode: 400 });
    }
    const nextDescription =
      typeof payload.description === 'string'
        ? sanitizeSchemaText(payload.description, 400)
        : undefined;
    const nextSettings =
      payload.settings !== undefined
        ? this.extractSafeDeveloperSettingsPatch(payload.settings, existingForm.settings || {})
        : undefined;

    if (nextSettings?.linkedTrafficLinkId !== undefined && existingForm.userId) {
      nextSettings.linkedTrafficLinkId = await this.resolveAndValidateLinkedTrafficLink(
        nextSettings.linkedTrafficLinkId,
        existingForm.userId
      );
    }

    if (!hasFieldsArray && !nextTitle && nextDescription === undefined && nextSettings === undefined) {
      throw new FormValidationError('Schema update payload must specify fields, settings, title, or description.', {
        statusCode: 400,
      });
    }

    let createdCount = 0;
    let updatedCount = 0;
    let deletedCount = 0;

    const updatedForm = await db.$transaction(
      async (tx: any) => {
        if (hasFieldsArray) {
          const existingFields = await tx.formField.findMany({
            where: { formId: existingForm.id },
            orderBy: { order: 'asc' },
          });

          const byId = new Map<string, any>(existingFields.map((f: any) => [f.id, f]));
          const byMapping = new Map<string, any>();
          for (const f of existingFields) {
            const mKey = (f.mapping || sanitizeMappingKey(f.label) || '').toLowerCase();
            if (mKey && !byMapping.has(mKey)) {
              byMapping.set(mKey, f);
            }
          }

          const matchedIds = new Set<string>();
          const operations: Array<{ existing?: any; incoming: (typeof incomingFields)[number]; order: number }> = [];

          incomingFields.forEach((incoming, idx) => {
            const matched =
              (incoming.id ? byId.get(incoming.id) : undefined) ||
              byMapping.get(incoming.mapping.toLowerCase());
            if (matched) {
              matchedIds.add(matched.id);
            }
            operations.push({
              existing: matched,
              incoming,
              order: mode === 'replace' ? idx : matched ? matched.order : existingFields.length + idx,
            });
          });

          if (mode === 'merge') {
            const newCreates = operations.filter((op) => !op.existing).length;
            if (existingFields.length + newCreates > MAX_FORM_FIELDS_PER_FORM) {
              throw new FormValidationError(
                `Resulting form schema would exceed the ${MAX_FORM_FIELDS_PER_FORM} field limit.`,
                { statusCode: 400 }
              );
            }
          }

          if (mode === 'replace') {
            const toDelete = existingFields.filter((f: any) => !matchedIds.has(f.id));
            if (toDelete.length > 0) {
              const deleteIds = toDelete.map((f: any) => f.id);
              if (!confirmDeleteData) {
                const referencedCounts = await tx.formSubmissionValue.groupBy({
                  by: ['fieldId'],
                  where: { fieldId: { in: deleteIds } },
                  _count: { _all: true },
                });
                const referencedIds = new Set(
                  (referencedCounts || [])
                    .filter((r: any) => (r._count?._all || 0) > 0)
                    .map((r: any) => r.fieldId)
                );
                const protectedFields = toDelete.filter((f: any) => referencedIds.has(f.id));
                if (protectedFields.length > 0) {
                  const labels = protectedFields
                    .map((f: any) => f.mapping || f.label)
                    .join(', ');
                  throw new FormValidationError(
                    `Replace mode would delete fields containing historical lead data (${labels}). Use mode: "merge" or pass confirmDeleteData: true.`,
                    { statusCode: 409 }
                  );
                }
              }

              deletedCount = toDelete.length;
              await tx.formField.deleteMany({
                where: { id: { in: deleteIds } },
              });
            }
          }

          for (const op of operations) {
            const { existing, incoming, order } = op;
            if (existing) {
              updatedCount++;
              await tx.formField.update({
                where: { id: existing.id },
                data: {
                  label: incoming.label,
                  type: incoming.type,
                  required: incoming.required,
                  placeholder: incoming.placeholder,
                  description: incoming.description,
                  options: incoming.options ?? existing.options ?? null,
                  mapping: incoming.mapping,
                  validation: {
                    ...(typeof existing.validation === 'object' && existing.validation !== null
                      ? existing.validation
                      : {}),
                    pageId: incoming.pageId,
                  },
                  order,
                },
              });
            } else {
              createdCount++;
              await tx.formField.create({
                data: {
                  formId: existingForm.id,
                  label: incoming.label,
                  type: incoming.type,
                  required: incoming.required,
                  placeholder: incoming.placeholder,
                  description: incoming.description,
                  options: incoming.options ?? null,
                  mapping: incoming.mapping,
                  validation: { pageId: incoming.pageId },
                  order,
                },
              });
            }
          }
        }

        const updateData: any = {};
        if (nextTitle) updateData.title = nextTitle;
        if (nextDescription !== undefined) updateData.description = nextDescription || null;
        if (nextSettings !== undefined) {
          updateData.settings = FormCapiService.prepareSettingsForStorage(
            nextSettings,
            existingForm.settings
          );
        }

        if (Object.keys(updateData).length > 0) {
          return await tx.form.update({
            where: { id: existingForm.id },
            data: updateData,
            include: { fields: { orderBy: { order: 'asc' } } },
          });
        }

        return await tx.form.findUnique({
          where: { id: existingForm.id },
          include: { fields: { orderBy: { order: 'asc' } } },
        });
      },
      { maxWait: 10000, timeout: 15000 }
    );

    this.invalidateFormCache(existingForm.id);
    if (existingForm.slug) this.invalidateFormCache(existingForm.slug);
    if (existingForm.formCode) this.invalidateFormCache(existingForm.formCode);

    return {
      ...this.buildFormSchemaDto(updatedForm),
      mode,
      stats: {
        created: createdCount,
        updated: updatedCount,
        deleted: deletedCount,
        total: (updatedForm?.fields || []).length,
      },
    };
  }

  static async getFormSchemaPublic(formIdOrSlug: string, apiKey: string) {
    if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('fkey_')) {
      throw new FormValidationError('Invalid or missing X-API-Key header.', { statusCode: 401 });
    }

    const form = await db.form.findFirst({
      where: {
        OR: [{ id: formIdOrSlug }, { slug: formIdOrSlug }, { formCode: formIdOrSlug }],
      },
      include: {
        fields: { orderBy: { order: 'asc' } },
      },
    });

    if (!form || !form.apiKey || !timingSafeSecretEquals(apiKey, form.apiKey)) {
      throw new FormValidationError('Unauthorized: Invalid API key for this form.', { statusCode: 401 });
    }

    return this.buildFormSchemaDto(form);
  }

  static async upsertFormSchemaByApiKey(formIdOrSlug: string, apiKey: string, payload: any) {
    if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('fkey_')) {
      throw new FormValidationError('Invalid or missing X-API-Key header.', { statusCode: 401 });
    }

    const form = await db.form.findFirst({
      where: {
        OR: [{ id: formIdOrSlug }, { slug: formIdOrSlug }, { formCode: formIdOrSlug }],
      },
      include: {
        fields: { orderBy: { order: 'asc' } },
      },
    });

    if (!form || !form.apiKey || !timingSafeSecretEquals(apiKey, form.apiKey)) {
      throw new FormValidationError('Unauthorized: Invalid API key for this form.', { statusCode: 401 });
    }

    return this.applySchemaUpsert(form, payload);
  }

  static async getFormSchemaForOwner(formIdOrSlug: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id: formIdOrSlug }, { slug: formIdOrSlug }, { formCode: formIdOrSlug }],
        userId: effectiveUserId,
      },
      include: {
        fields: { orderBy: { order: 'asc' } },
      },
    });

    if (!form) {
      throw new Error('No form found with that ID');
    }

    return this.buildFormSchemaDto(form);
  }

  static async upsertFormSchemaForOwner(formIdOrSlug: string, userId: string, payload: any) {
    const effectiveUserId = this.requireUserId(userId);
    const form = await db.form.findFirst({
      where: {
        OR: [{ id: formIdOrSlug }, { slug: formIdOrSlug }, { formCode: formIdOrSlug }],
        userId: effectiveUserId,
      },
      include: {
        fields: { orderBy: { order: 'asc' } },
      },
    });

    if (!form) {
      throw new Error('No form found with that ID');
    }

    return this.applySchemaUpsert(form, payload);
  }

  static async createDeveloperForm(
    userId: string,
    payload: any,
    options?: { maxFormsQuota?: number }
  ) {
    const effectiveUserId = this.requireUserId(userId);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new FormValidationError('Invalid request payload.', { statusCode: 400 });
    }

    const title = sanitizeSchemaText(payload.title, 120);
    if (!title || title.length < 2) {
      throw new FormValidationError('Form title must be between 2 and 120 characters.', {
        statusCode: 400,
      });
    }

    let customSlug: string | undefined;
    if (payload.slug !== undefined && payload.slug !== null && String(payload.slug).trim() !== '') {
      const candidateSlug = String(payload.slug).trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(candidateSlug)) {
        throw new FormValidationError(
          'Invalid slug format. Use 3-61 lowercase letters, numbers, or hyphens starting with an alphanumeric character.',
          { statusCode: 400 }
        );
      }
      customSlug = candidateSlug;
    }

    const description =
      typeof payload.description === 'string'
        ? sanitizeSchemaText(payload.description, 400) || undefined
        : undefined;

    const ALLOWED_TYPES = new Set(['GENERAL_SURVEY', 'SALES_ACTIVITY', 'HEADLESS_ENDPOINT']);
    const formType =
      typeof payload.formType === 'string' && ALLOWED_TYPES.has(payload.formType.trim().toUpperCase())
        ? (payload.formType.trim().toUpperCase() as
            | 'GENERAL_SURVEY'
            | 'SALES_ACTIVITY'
            | 'HEADLESS_ENDPOINT')
        : 'HEADLESS_ENDPOINT';

    const fields =
      payload.fields !== undefined
        ? this.normalizeIncomingSchemaFields(payload.fields, false)
        : [];

    const safeSettings = this.extractSafeDeveloperSettingsPatch(payload.settings, {
      allowAutoSchema: false,
      isHeadless: formType === 'HEADLESS_ENDPOINT',
    });

    const created = await this.createForm({
      title,
      description,
      slug: customSlug,
      strictSlug: Boolean(customSlug),
      maxFormsQuota: options?.maxFormsQuota,
      formType,
      fields,
      settings: safeSettings,
      userId: effectiveUserId,
    });

    return {
      ...this.buildFormSchemaDto(created),
      apiKey: created.apiKey,
    };
  }
}
