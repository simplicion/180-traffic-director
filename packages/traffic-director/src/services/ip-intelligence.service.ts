import fs from 'fs';
import path from 'path';
import { Reader } from 'mmdb-lib';

export interface IpIntelligenceResult {
  ip: string;
  country?: string;
  asn?: string;
  asnOrg?: string;
}

interface AsnRecord {
  autonomous_system_number?: number;
  autonomous_system_organization?: string;
}

interface CountryRecord {
  country_code?: string;
  country?: { iso_code?: string };
}

/**
 * Offline, sub-millisecond GeoIP & ASN lookup service backed by local MMDB files.
 * Zero external network calls in the critical redirect / evaluation path.
 */
export class IpIntelligenceService {
  private static asnReader: Reader<any> | null = null;
  private static countryReader: Reader<any> | null = null;
  private static initialized = false;

  private static findMmdbPath(pkgName: string): string | null {
    try {
      const pkgJsonPath = require.resolve(`${pkgName}/package.json`);
      const pkgDir = path.dirname(pkgJsonPath);
      const mmdbFile = fs.readdirSync(pkgDir).find((f) => f.endsWith('.mmdb'));
      return mmdbFile ? path.join(pkgDir, mmdbFile) : null;
    } catch {
      return null;
    }
  }

  private static ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;

    const asnPath = this.findMmdbPath('@ip-location-db/asn-mmdb');
    if (asnPath) {
      try {
        this.asnReader = new Reader<any>(fs.readFileSync(asnPath));
      } catch (err: any) {
        console.warn('[IpIntelligenceService] Failed to load ASN MMDB:', err?.message);
      }
    }

    const countryPath = this.findMmdbPath('@ip-location-db/geo-whois-asn-country-mmdb');
    if (countryPath) {
      try {
        this.countryReader = new Reader<any>(fs.readFileSync(countryPath));
      } catch (err: any) {
        console.warn('[IpIntelligenceService] Failed to load Country MMDB:', err?.message);
      }
    }
  }

  /**
   * Normalizes IP strings (strips IPv6 ::ffff: prefix and port suffixes).
   */
  static normalizeIp(rawIp: string): string {
    const trimmed = (rawIp || '').trim();
    if (!trimmed) return '';
    const withoutMapped = trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
    // Strip port on IPv4:port without touching pure IPv6 addresses
    if (withoutMapped.includes('.') && withoutMapped.includes(':')) {
      return withoutMapped.split(':')[0].trim();
    }
    return withoutMapped;
  }

  private static isPrivateOrLoopback(ip: string): boolean {
    if (!ip || ip === '::1' || ip === '127.0.0.1' || ip === '0.0.0.0') return true;
    if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
    if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
    return false;
  }

  /**
   * Synchronously looks up Country ISO code, ASN number, and AS Organization in < 0.1ms.
   */
  static lookup(rawIp: string): IpIntelligenceResult {
    const ip = this.normalizeIp(rawIp);
    if (!ip || this.isPrivateOrLoopback(ip)) {
      return { ip };
    }

    this.ensureInitialized();

    let country: string | undefined;
    let asn: string | undefined;
    let asnOrg: string | undefined;

    try {
      const cRec = this.countryReader?.get(ip);
      const code = cRec?.country_code || cRec?.country?.iso_code;
      if (code && typeof code === 'string') {
        country = code.toUpperCase();
      }
    } catch {
      // Invalid IP format for reader
    }

    try {
      const aRec = this.asnReader?.get(ip);
      if (aRec?.autonomous_system_number) {
        asn = String(aRec.autonomous_system_number);
      }
      if (aRec?.autonomous_system_organization) {
        asnOrg = aRec.autonomous_system_organization;
      }
    } catch {
      // Invalid IP format for reader
    }

    return { ip, country, asn, asnOrg };
  }
}
