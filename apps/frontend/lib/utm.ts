export interface CustomQueryParam {
  key: string;
  value: string;
}

export interface UtmBuildInput {
  websiteUrl: string;
  utmId?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  customParams?: CustomQueryParam[];
  lowercaseValues?: boolean;
  replaceSpacesWith?: '_' | '-' | '';
}

export interface UtmBuildResult {
  valid: boolean;
  error?: string;
  finalUrl: string;
  queryEntries: Array<{ key: string; value: string; source: 'utm' | 'custom' | 'existing' }>;
}

const STANDARD_UTM_KEYS = new Set([
  'utm_id',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
]);

export function normalizeUtmValue(
  raw: string,
  options: { lowercaseValues?: boolean; replaceSpacesWith?: '_' | '-' | '' } = {}
): string {
  let val = (raw || '').trim();
  if (!val) return '';

  // Preserve dynamic platform macro tokens like {{campaign.id}} or {keyword} untouched
  const isMacroToken = /^(\{\{[^}]+\}\}|\{[^}]+\}|__[A-Z0-9_]+__)$/.test(val);
  if (isMacroToken) return val;

  if (options.replaceSpacesWith) {
    val = val.replace(/\s+/g, options.replaceSpacesWith);
  }
  if (options.lowercaseValues) {
    val = val.toLowerCase();
  }
  return val;
}

export function buildUtmUrl(input: UtmBuildInput): UtmBuildResult {
  const rawBase = (input.websiteUrl || '').trim();
  if (!rawBase) {
    return { valid: false, error: 'Enter a website URL to generate a tracking link', finalUrl: '', queryEntries: [] };
  }

  const withScheme = /^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) {
      return { valid: false, error: 'Enter a valid http/https website domain', finalUrl: '', queryEntries: [] };
    }
  } catch {
    return { valid: false, error: 'Invalid URL syntax', finalUrl: '', queryEntries: [] };
  }

  const opts = {
    lowercaseValues: input.lowercaseValues ?? true,
    replaceSpacesWith: input.replaceSpacesWith ?? '_',
  };

  const utmPairs: Array<[string, string | undefined]> = [
    ['utm_id', input.utmId],
    ['utm_source', input.utmSource],
    ['utm_medium', input.utmMedium],
    ['utm_campaign', input.utmCampaign],
    ['utm_term', input.utmTerm],
    ['utm_content', input.utmContent],
  ];

  for (const [k, rawVal] of utmPairs) {
    const cleanVal = normalizeUtmValue(rawVal || '', opts);
    if (cleanVal) {
      parsed.searchParams.set(k, cleanVal);
    } else {
      parsed.searchParams.delete(k);
    }
  }

  for (const cp of input.customParams || []) {
    const k = (cp.key || '').trim();
    const v = normalizeUtmValue(cp.value || '', opts);
    if (k && v) {
      parsed.searchParams.set(k, v);
    }
  }

  const queryEntries: UtmBuildResult['queryEntries'] = [];
  parsed.searchParams.forEach((value, key) => {
    const source: 'utm' | 'custom' | 'existing' = STANDARD_UTM_KEYS.has(key.toLowerCase())
      ? 'utm'
      : (input.customParams || []).some((c) => c.key.trim().toLowerCase() === key.toLowerCase())
        ? 'custom'
        : 'existing';
    queryEntries.push({ key, value, source });
  });

  // Keep clean readability for dynamic tokens like {{campaign.id}} in UI preview while preserving standard encoding
  const finalUrl = parsed.toString()
    .replace(/%7B%7B([^%]+)%7D%7D/gi, '{{$1}}')
    .replace(/%7B([^%]+)%7D/gi, '{$1}');

  return {
    valid: true,
    finalUrl,
    queryEntries,
  };
}

export function inspectQueryUrl(rawUrl: string): {
  valid: boolean;
  origin: string;
  pathname: string;
  hash: string;
  params: Array<{ key: string; value: string }>;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return { valid: false, origin: '', pathname: '', hash: '', params: [] };
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const params: Array<{ key: string; value: string }> = [];
    url.searchParams.forEach((value, key) => {
      params.push({ key, value });
    });
    return {
      valid: true,
      origin: url.origin,
      pathname: url.pathname,
      hash: url.hash,
      params,
    };
  } catch {
    return { valid: false, origin: '', pathname: '', hash: '', params: [] };
  }
}
