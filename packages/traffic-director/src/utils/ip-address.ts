import ipaddr from 'ipaddr.js';

export type SpecialIpRange =
  | 'loopback'
  | 'private'
  | 'linkLocal'
  | 'carrierGradeNat'
  | 'uniqueLocal'
  | 'multicast'
  | 'unspecified'
  | 'broadcast'
  | 'documentation'
  | 'benchmarking'
  | 'reserved'
  | 'transition';

export interface NormalizedIpResult {
  valid: boolean;
  classification: 'VALID' | 'INVALID';
  ip: string;
  rawIp: string;
  version: 4 | 6 | null;
  isIpv4Mapped: boolean;
  zoneId?: string;
  specialRange: SpecialIpRange | null;
  error?: string;
}

export interface CidrValidationResult {
  valid: boolean;
  normalized?: string;
  version?: 4 | 6;
  prefix?: number;
  isSingleIp?: boolean;
  error?: string;
}

export interface CompiledIp {
  valid: boolean;
  ip: string;
  version: 4 | 6 | null;
  ipv4Int?: number;
  ipv6Addr?: ipaddr.IPv6;
}

export interface CompiledCidr {
  valid: boolean;
  raw: string;
  normalized?: string;
  version?: 4 | 6;
  prefix?: number;
  ipv4NetInt?: number;
  ipv4MaskInt?: number;
  ipv6Net?: ipaddr.IPv6;
}

const COMPILED_CIDR_CACHE = new Map<string, CompiledCidr>();
const MAX_COMPILED_CIDR_CACHE = 4096;

const DOC_IPV4_CIDRS: Array<[ipaddr.IPv4, number]> = [
  ipaddr.IPv4.parseCIDR('192.0.2.0/24'),
  ipaddr.IPv4.parseCIDR('198.51.100.0/24'),
  ipaddr.IPv4.parseCIDR('203.0.113.0/24'),
];

const BENCH_IPV4_CIDR: [ipaddr.IPv4, number] = ipaddr.IPv4.parseCIDR('198.18.0.0/15');
const DOC_IPV6_CIDR: [ipaddr.IPv6, number] = ipaddr.IPv6.parseCIDR('2001:db8::/32');
const ZONE_ID_REGEX = /^[a-zA-Z0-9_.-]{1,32}$/;

function stripBracketsAndPort(input: string): { candidate: string; malformed: boolean } {
  const trimmed = input.trim();
  if (!trimmed) return { candidate: '', malformed: true };

  // Bracketed IPv6, optionally with :port (e.g. [::1]:443 or [fe80::1%eth0]:8080)
  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.indexOf(']');
    if (closeIdx === -1) return { candidate: '', malformed: true };
    const inside = trimmed.slice(1, closeIdx);
    const rest = trimmed.slice(closeIdx + 1);
    if (rest && !/^:\d{1,5}$/.test(rest)) {
      return { candidate: '', malformed: true };
    }
    return { candidate: inside, malformed: false };
  }

  // IPv4:port (must contain dots and exactly one colon followed by digits)
  if (trimmed.includes('.') && trimmed.includes(':')) {
    const firstColon = trimmed.indexOf(':');
    const lastColon = trimmed.lastIndexOf(':');
    if (firstColon === lastColon) {
      const host = trimmed.slice(0, firstColon);
      const port = trimmed.slice(firstColon + 1);
      if (/^\d{1,5}$/.test(port)) {
        return { candidate: host, malformed: false };
      }
    }
  }

  return { candidate: trimmed, malformed: false };
}

function classifyIpv4Range(addr: ipaddr.IPv4): SpecialIpRange | null {
  for (const [net, bits] of DOC_IPV4_CIDRS) {
    if (addr.match(net, bits)) return 'documentation';
  }
  if (addr.match(BENCH_IPV4_CIDR[0], BENCH_IPV4_CIDR[1])) {
    return 'benchmarking';
  }

  const r = addr.range();
  switch (r) {
    case 'unicast':
      return null;
    case 'loopback':
    case 'private':
    case 'linkLocal':
    case 'carrierGradeNat':
    case 'multicast':
    case 'unspecified':
    case 'broadcast':
    case 'reserved':
      return r;
    default:
      return 'reserved';
  }
}

function classifyIpv6Range(addr: ipaddr.IPv6): SpecialIpRange | null {
  if (addr.match(DOC_IPV6_CIDR[0], DOC_IPV6_CIDR[1])) {
    return 'documentation';
  }
  const r = addr.range();
  switch (r) {
    case 'unicast':
      return null;
    case 'loopback':
    case 'linkLocal':
    case 'uniqueLocal':
    case 'multicast':
    case 'unspecified':
    case 'reserved':
      return r;
    case '6to4':
    case 'teredo':
    case 'rfc6052':
    case 'rfc6145':
    case 'ipv4Mapped':
      return 'transition';
    default:
      return 'reserved';
  }
}

/**
 * Parses, validates, and normalizes IPv4 and IPv6 addresses according to RFC 4291 / RFC 5952.
 * Distinguishes malformed input (`classification: 'INVALID'`) from valid non-routable ranges.
 */
export function parseAndNormalizeIp(rawIp: string): NormalizedIpResult {
  const raw = typeof rawIp === 'string' ? rawIp.trim() : '';
  if (!raw || raw.includes('/')) {
    return {
      valid: false,
      classification: 'INVALID',
      ip: '',
      rawIp: raw,
      version: null,
      isIpv4Mapped: false,
      specialRange: null,
      error: raw ? 'IP address cannot contain CIDR prefix or be empty' : 'Empty IP address',
    };
  }

  const { candidate, malformed } = stripBracketsAndPort(raw);
  if (malformed || !candidate) {
    return {
      valid: false,
      classification: 'INVALID',
      ip: '',
      rawIp: raw,
      version: null,
      isIpv4Mapped: false,
      specialRange: null,
      error: 'Malformed IP or bracket/port syntax',
    };
  }

  try {
    const parsed = ipaddr.parse(candidate);

    if (parsed.kind() === 'ipv4') {
      if (!ipaddr.IPv4.isValidFourPartDecimal(candidate)) {
        return {
          valid: false,
          classification: 'INVALID',
          ip: '',
          rawIp: raw,
          version: null,
          isIpv4Mapped: false,
          specialRange: null,
          error: 'Non-canonical IPv4 decimal format',
        };
      }
      const ipv4 = parsed as ipaddr.IPv4;
      return {
        valid: true,
        classification: 'VALID',
        ip: ipv4.toNormalizedString(),
        rawIp: raw,
        version: 4,
        isIpv4Mapped: false,
        specialRange: classifyIpv4Range(ipv4),
      };
    }

    const ipv6 = parsed as ipaddr.IPv6;
    if (ipv6.zoneId !== undefined && !ZONE_ID_REGEX.test(ipv6.zoneId)) {
      return {
        valid: false,
        classification: 'INVALID',
        ip: '',
        rawIp: raw,
        version: null,
        isIpv4Mapped: false,
        specialRange: null,
        error: 'Invalid IPv6 zone identifier',
      };
    }

    if (ipv6.isIPv4MappedAddress()) {
      const mappedV4 = ipv6.toIPv4Address();
      return {
        valid: true,
        classification: 'VALID',
        ip: mappedV4.toNormalizedString(),
        rawIp: raw,
        version: 4,
        isIpv4Mapped: true,
        zoneId: ipv6.zoneId,
        specialRange: classifyIpv4Range(mappedV4),
      };
    }

    // Strip zoneId for canonical IP string while preserving it in metadata
    const cleanV6 = ipv6.zoneId
      ? (ipaddr.IPv6.parse(candidate.slice(0, candidate.indexOf('%'))) as ipaddr.IPv6)
      : ipv6;

    return {
      valid: true,
      classification: 'VALID',
      ip: cleanV6.toString(),
      rawIp: raw,
      version: 6,
      isIpv4Mapped: false,
      zoneId: ipv6.zoneId,
      specialRange: classifyIpv6Range(cleanV6),
    };
  } catch {
    return {
      valid: false,
      classification: 'INVALID',
      ip: '',
      rawIp: raw,
      version: null,
      isIpv4Mapped: false,
      specialRange: null,
      error: 'Unparseable IP address',
    };
  }
}

/**
 * Convenience helper returning canonical normalized IP or empty string on invalid input.
 */
export function normalizeIpAddress(rawIp: string): string {
  const res = parseAndNormalizeIp(rawIp);
  return res.valid ? res.ip : '';
}

/**
 * Returns true if the parsed IP belongs to a non-public internal/reserved routing range
 * (loopback, private, link-local, CGNAT, ULA, multicast, unspecified, broadcast).
 * Note: Documentation/benchmarking ranges are classified as specialRange separately
 * and treated as non-malicious metadata.
 */
export function isInternalOrNonRoutableIp(rawIp: string): boolean {
  const parsed = parseAndNormalizeIp(rawIp);
  if (!parsed.valid) return false;
  return (
    parsed.specialRange === 'loopback' ||
    parsed.specialRange === 'private' ||
    parsed.specialRange === 'linkLocal' ||
    parsed.specialRange === 'carrierGradeNat' ||
    parsed.specialRange === 'uniqueLocal' ||
    parsed.specialRange === 'multicast' ||
    parsed.specialRange === 'unspecified' ||
    parsed.specialRange === 'broadcast'
  );
}

/**
 * Validates and normalizes an IPv4 or IPv6 CIDR (or single IP) string.
 */
export function validateCidr(rawCidr: string): CidrValidationResult {
  const cidr = typeof rawCidr === 'string' ? rawCidr.trim() : '';
  if (!cidr) {
    return { valid: false, error: 'Empty CIDR' };
  }

  if (!cidr.includes('/')) {
    const parsedIp = parseAndNormalizeIp(cidr);
    if (!parsedIp.valid || !parsedIp.version) {
      return { valid: false, error: parsedIp.error || 'Invalid IP address' };
    }
    return {
      valid: true,
      normalized: parsedIp.ip,
      version: parsedIp.version,
      prefix: parsedIp.version === 4 ? 32 : 128,
      isSingleIp: true,
    };
  }

  const parts = cidr.split('/');
  if (parts.length !== 2) {
    return { valid: false, error: 'Invalid CIDR slash syntax' };
  }
  const [netStr, prefixStr] = parts;
  if (!/^\d{1,3}$/.test(prefixStr)) {
    return { valid: false, error: 'Invalid CIDR prefix length' };
  }
  const prefix = Number(prefixStr);
  if (!Number.isInteger(prefix) || prefix < 0) {
    return { valid: false, error: 'Invalid CIDR prefix length' };
  }
  if (netStr.includes('%')) {
    return { valid: false, error: 'Zone identifiers are not permitted in CIDR definitions' };
  }

  try {
    const parsedNet = ipaddr.parse(netStr);
    if (parsedNet.kind() === 'ipv4') {
      if (!ipaddr.IPv4.isValidFourPartDecimal(netStr) || prefix > 32) {
        return { valid: false, error: 'Invalid IPv4 CIDR' };
      }
      return {
        valid: true,
        normalized: `${parsedNet.toNormalizedString()}/${prefix}`,
        version: 4,
        prefix,
        isSingleIp: false,
      };
    }

    const ipv6Net = parsedNet as ipaddr.IPv6;
    if (prefix > 128) {
      return { valid: false, error: 'Invalid IPv6 CIDR prefix length' };
    }
    if (ipv6Net.isIPv4MappedAddress()) {
      if (prefix < 96) {
        return { valid: false, error: 'IPv4-mapped IPv6 CIDR prefix must be >= 96' };
      }
      const v4 = ipv6Net.toIPv4Address();
      return {
        valid: true,
        normalized: `${v4.toNormalizedString()}/${prefix - 96}`,
        version: 4,
        prefix: prefix - 96,
        isSingleIp: false,
      };
    }

    return {
      valid: true,
      normalized: `${ipv6Net.toString()}/${prefix}`,
      version: 6,
      prefix,
      isSingleIp: false,
    };
  } catch {
    return { valid: false, error: 'Unparseable CIDR network' };
  }
}

function ipv4OctetsToUint32(octets: number[]): number {
  return (((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0);
}

export function compileIp(rawIp: string): CompiledIp {
  const parsed = parseAndNormalizeIp(rawIp);
  if (!parsed.valid || !parsed.version) {
    return { valid: false, ip: '', version: null };
  }
  if (parsed.version === 4) {
    const v4 = ipaddr.IPv4.parse(parsed.ip);
    return {
      valid: true,
      ip: parsed.ip,
      version: 4,
      ipv4Int: ipv4OctetsToUint32(v4.octets),
    };
  }
  return {
    valid: true,
    ip: parsed.ip,
    version: 6,
    ipv6Addr: ipaddr.IPv6.parse(parsed.ip),
  };
}

export function compileCidr(rawCidr: string): CompiledCidr {
  const key = typeof rawCidr === 'string' ? rawCidr.trim() : '';
  if (!key) return { valid: false, raw: '' };

  const cached = COMPILED_CIDR_CACHE.get(key);
  if (cached) return cached;

  const res = validateCidr(key);
  if (!res.valid || !res.normalized || !res.version || res.prefix === undefined) {
    const invalid: CompiledCidr = { valid: false, raw: key };
    return invalid;
  }

  let compiled: CompiledCidr;
  if (res.version === 4) {
    const netStr = res.isSingleIp ? res.normalized : res.normalized.slice(0, res.normalized.indexOf('/'));
    const v4 = ipaddr.IPv4.parse(netStr);
    const mask = res.prefix === 0 ? 0 : ((~0 << (32 - res.prefix)) >>> 0);
    const netInt = (ipv4OctetsToUint32(v4.octets) & mask) >>> 0;
    compiled = {
      valid: true,
      raw: key,
      normalized: res.normalized,
      version: 4,
      prefix: res.prefix,
      ipv4NetInt: netInt,
      ipv4MaskInt: mask,
    };
  } else {
    const netStr = res.isSingleIp ? res.normalized : res.normalized.slice(0, res.normalized.indexOf('/'));
    compiled = {
      valid: true,
      raw: key,
      normalized: res.normalized,
      version: 6,
      prefix: res.prefix,
      ipv6Net: ipaddr.IPv6.parse(netStr),
    };
  }

  if (COMPILED_CIDR_CACHE.size >= MAX_COMPILED_CIDR_CACHE) {
    const firstKey = COMPILED_CIDR_CACHE.keys().next().value;
    if (firstKey !== undefined) COMPILED_CIDR_CACHE.delete(firstKey);
  }
  COMPILED_CIDR_CACHE.set(key, compiled);
  return compiled;
}

export function matchCompiledCidr(compiledIp: CompiledIp, compiledCidr: CompiledCidr): boolean {
  if (!compiledIp.valid || !compiledCidr.valid || compiledIp.version !== compiledCidr.version) {
    return false;
  }
  if (compiledIp.version === 4) {
    return ((compiledIp.ipv4Int! & compiledCidr.ipv4MaskInt!) >>> 0) === compiledCidr.ipv4NetInt!;
  }
  return compiledIp.ipv6Addr!.match(compiledCidr.ipv6Net!, compiledCidr.prefix!);
}

/**
 * Matches an IPv4 or IPv6 address against an IPv4/IPv6 CIDR (or exact IP).
 * Normalizes IPv4-mapped IPv6 addresses and prevents cross-family false positives.
 * Malformed IPs or CIDRs always return false.
 */
export function isIpInCidr(ip: string, cidr: string): boolean {
  const compiledCidr = compileCidr(cidr);
  if (!compiledCidr.valid) return false;
  const compiledIp = compileIp(ip);
  if (!compiledIp.valid) return false;
  return matchCompiledCidr(compiledIp, compiledCidr);
}
