import fs from 'fs';
import path from 'path';
import { Reader } from 'mmdb-lib';
import { isInternalOrNonRoutableIp, normalizeIpAddress } from '../utils/ip-address';
import { DatasetManagerService } from './dataset-manager.service';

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
  private static datasetVersion = 'mmdb-uninitialized';

  static getDatasetVersion(): string {
    this.ensureInitialized();
    return this.datasetVersion;
  }

  private static findMmdbInfo(pkgName: string): { mmdbPath: string; version: string } | null {
    try {
      const pkgJsonPath = require.resolve(`${pkgName}/package.json`);
      const pkgMeta = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
      const pkgDir = path.dirname(pkgJsonPath);
      const mmdbFile = fs.readdirSync(pkgDir).find((f) => f.endsWith('.mmdb'));
      return mmdbFile
        ? { mmdbPath: path.join(pkgDir, mmdbFile), version: String(pkgMeta.version || 'unknown') }
        : null;
    } catch {
      return null;
    }
  }

  private static ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;

    const versions: string[] = [];
    const asnInfo = this.findMmdbInfo('@ip-location-db/asn-mmdb');
    if (asnInfo) {
      try {
        const stat = fs.statSync(asnInfo.mmdbPath);
        this.asnReader = new Reader<any>(fs.readFileSync(asnInfo.mmdbPath));
        versions.push(`asn:${asnInfo.version}`);
        DatasetManagerService.registerMetadata({
          datasetKey: 'mmdb_asn',
          version: asnInfo.version,
          source: '@ip-location-db/asn-mmdb',
          loadedAt: stat.mtime.toISOString(),
          recordCount: 1,
          duplicateCount: 0,
          invalidCount: 0,
          status: 'active',
        });
      } catch (err: any) {
        console.warn('[IpIntelligenceService] Failed to load ASN MMDB:', err?.message);
        DatasetManagerService.registerMetadata({
          datasetKey: 'mmdb_asn',
          version: asnInfo.version,
          source: '@ip-location-db/asn-mmdb',
          loadedAt: new Date().toISOString(),
          recordCount: 0,
          duplicateCount: 0,
          invalidCount: 0,
          status: 'failed',
          lastError: err?.message,
        });
      }
    }

    const countryInfo = this.findMmdbInfo('@ip-location-db/geo-whois-asn-country-mmdb');
    if (countryInfo) {
      try {
        const stat = fs.statSync(countryInfo.mmdbPath);
        this.countryReader = new Reader<any>(fs.readFileSync(countryInfo.mmdbPath));
        versions.push(`country:${countryInfo.version}`);
        DatasetManagerService.registerMetadata({
          datasetKey: 'mmdb_country',
          version: countryInfo.version,
          source: '@ip-location-db/geo-whois-asn-country-mmdb',
          loadedAt: stat.mtime.toISOString(),
          recordCount: 1,
          duplicateCount: 0,
          invalidCount: 0,
          status: 'active',
        });
      } catch (err: any) {
        console.warn('[IpIntelligenceService] Failed to load Country MMDB:', err?.message);
        DatasetManagerService.registerMetadata({
          datasetKey: 'mmdb_country',
          version: countryInfo.version,
          source: '@ip-location-db/geo-whois-asn-country-mmdb',
          loadedAt: new Date().toISOString(),
          recordCount: 0,
          duplicateCount: 0,
          invalidCount: 0,
          status: 'failed',
          lastError: err?.message,
        });
      }
    }

    this.datasetVersion = versions.length > 0 ? versions.join('+') : 'mmdb-unavailable';
  }

  /**
   * Normalizes IP strings (strips IPv6 ::ffff: prefix, brackets, and port suffixes).
   * Returns empty string for malformed/unparseable IP addresses.
   */
  static normalizeIp(rawIp: string): string {
    return normalizeIpAddress(rawIp);
  }

  private static isPrivateOrLoopback(ip: string): boolean {
    return isInternalOrNonRoutableIp(ip);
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
