/**
 * Strict URL validation and HTML/Script escaping utilities for redirect & proxy safety.
 */

export interface UrlValidationResult {
  valid: boolean;
  normalized?: string;
  error?: string;
}

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

/**
 * Validates that a destination/fallback URL uses http: or https: and is well-formed.
 * Rejects javascript:, data:, file:, vbscript:, and header-injection control chars.
 */
export function validateHttpDestinationUrl(rawUrl?: string | null): UrlValidationResult {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, error: 'Destination URL is required' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Destination URL cannot be empty' };
  }
  if (CONTROL_CHARS_REGEX.test(trimmed)) {
    return { valid: false, error: 'URL contains invalid control characters' };
  }

  // Reject explicit non-HTTP(S) schemes before auto-prepending https://
  const schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      return { valid: false, error: `Disallowed URL scheme: ${scheme}:` };
    }
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: `Disallowed URL protocol: ${parsed.protocol}` };
    }
    if (!parsed.hostname) {
      return { valid: false, error: 'URL hostname is missing' };
    }
    return { valid: true, normalized: withScheme };
  } catch {
    return { valid: false, error: 'Malformed destination URL' };
  }
}

export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value === undefined ? null : value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
