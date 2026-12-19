import crypto from 'crypto';
import net from 'net';
import { URL } from 'url';

export const ALLOWED_FIELD_TYPES = new Set([
  'TEXT',
  'TEXTAREA',
  'EMAIL',
  'PHONE',
  'NUMBER',
  'URL',
  'DATE',
  'DATETIME',
  'SELECT',
  'RADIO',
  'CHECKBOX',
  'RATING',
  'FILE_UPLOAD',
  'HEADING',
  'PARAGRAPH',
  'DIVIDER',
]);

export const MAX_FORM_FIELDS_PER_FORM = 50;

export class FormValidationError extends Error {
  statusCode: number;
  missingFields: Array<{ key: string; label: string }>;
  invalidFields: Array<{ key: string; label: string; reason: string }>;

  constructor(
    message: string,
    opts?: {
      statusCode?: number;
      missingFields?: Array<{ key: string; label: string }>;
      invalidFields?: Array<{ key: string; label: string; reason: string }>;
    }
  ) {
    super(message);
    this.name = 'FormValidationError';
    this.statusCode = opts?.statusCode ?? 422;
    this.missingFields = opts?.missingFields || [];
    this.invalidFields = opts?.invalidFields || [];
  }
}

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const DANGEROUS_HTML_RE = /<[^>]*>/g;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizeSchemaText(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(CONTROL_CHARS_RE, '')
    .replace(DANGEROUS_HTML_RE, '')
    .replace(/javascript:/gi, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMappingKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 64);
  if (!cleaned || UNSAFE_KEYS.has(cleaned)) return null;
  return cleaned;
}

export function sanitizeFieldOptions(options: unknown): string[] | null {
  if (!options) return null;
  if (!Array.isArray(options)) return null;
  const cleaned = options
    .slice(0, 50)
    .map((item) => {
      if (typeof item === 'string') return sanitizeSchemaText(item, 120);
      if (item && typeof item === 'object') {
        const label = (item as any).label ?? (item as any).value ?? '';
        return sanitizeSchemaText(String(label), 120);
      }
      return '';
    })
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : null;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const octets = ip.split('.').map(Number);
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIp(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  const ver = net.isIP(host);
  if (ver === 4) {
    return isPrivateOrReservedIpv4(host);
  }
  if (ver === 6) {
    if (host === '::' || host === '::1') return true;
    if (host.startsWith('::ffff:')) {
      const mappedV4 = host.slice(7);
      if (net.isIPv4(mappedV4)) return isPrivateOrReservedIpv4(mappedV4);
      return true;
    }
    if (host.startsWith('fc') || host.startsWith('fd')) return true; // Unique local fc00::/7
    if (host.startsWith('fe8') || host.startsWith('fe9') || host.startsWith('fea') || host.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    return false;
  }
  return false;
}

export function validateSafeWebhookUrl(rawUrl: unknown): string | undefined {
  if (rawUrl === undefined) return undefined;
  if (rawUrl === null || rawUrl === '') return '';
  if (typeof rawUrl !== 'string') {
    throw new FormValidationError('Webhook URL must be a valid HTTP(S) URL string.', { statusCode: 400 });
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (CONTROL_CHARS_RE.test(trimmed)) {
    throw new FormValidationError('Webhook URL contains invalid control characters.', { statusCode: 400 });
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new FormValidationError('Webhook URL is malformed.', { statusCode: 400 });
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new FormValidationError('Webhook URL must use https:// or http://.', { statusCode: 400 });
  }
  if (parsed.username || parsed.password) {
    throw new FormValidationError('Webhook URL cannot embed credentials.', { statusCode: 400 });
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new FormValidationError('Webhook URL cannot target internal or localhost addresses.', { statusCode: 400 });
  }
  if (net.isIP(host.replace(/^\[|\]$/g, '').split('%')[0]) !== 0 && isPrivateOrReservedIp(host)) {
    throw new FormValidationError('Webhook URL cannot target private, loopback, or link-local IP ranges.', { statusCode: 400 });
  }
  return parsed.toString();
}

export function isSafeOriginMatch(allowedDomainPattern: string, incomingOriginOrUrl: string): boolean {
  const rawAllowed = String(allowedDomainPattern || '').trim().toLowerCase();
  const rawIncoming = String(incomingOriginOrUrl || '').trim().toLowerCase();
  if (!rawAllowed || !rawIncoming) return false;

  const parseHost = (input: string): string => {
    try {
      const normalized = /^[a-z]+:\/\//i.test(input) ? input : `https://${input}`;
      return new URL(normalized).hostname.toLowerCase();
    } catch {
      return '';
    }
  };

  const allowedHost = parseHost(rawAllowed.replace(/^\*\./, ''));
  const incomingHost = parseHost(rawIncoming);
  if (!allowedHost || !incomingHost) return false;
  return incomingHost === allowedHost || incomingHost.endsWith(`.${allowedHost}`);
}

export function extractNormalizedSubmissionValues(rawBody: unknown): Record<string, any> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {};
  }
  const body = rawBody as Record<string, any>;
  const nestedValues =
    body.values && typeof body.values === 'object' && !Array.isArray(body.values)
      ? (body.values as Record<string, any>)
      : null;

  const skipWrapperKeys = new Set([
    'values',
    'meta',
    '_meta',
    'idempotencyKey',
    'idempotency_key',
  ]);

  const out: Record<string, any> = {};
  if (nestedValues) {
    for (const [k, v] of Object.entries(nestedValues)) {
      if (!UNSAFE_KEYS.has(k)) out[k] = v;
    }
  }
  for (const [k, v] of Object.entries(body)) {
    if (UNSAFE_KEYS.has(k) || skipWrapperKeys.has(k)) continue;
    if (out[k] === undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function normalizeAndValidatePhoneDigits(phone: string): { valid: boolean; digits: string } {
  const digits = String(phone || '').replace(/\D/g, '');
  return {
    valid: digits.length >= 7 && digits.length <= 15,
    digits,
  };
}

export function timingSafeSecretEquals(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
