import { parseAndNormalizeIp, SpecialIpRange } from '../utils/ip-address';
import { IpIntelligenceService } from './ip-intelligence.service';
import { TorExitSyncService } from './tor-exit-sync.service';

export type NetworkConnectionType =
  | 'residential'
  | 'mobile'
  | 'corporate'
  | 'educational'
  | 'hosting'
  | 'cloud'
  | 'vpn'
  | 'tor'
  | 'proxy'
  | 'unknown';

export interface NetworkIntelligence {
  ip: string;
  ipVersion: 4 | 6 | null;
  specialRange: SpecialIpRange | null;
  asn?: number;
  organization?: string;
  isp?: string;
  connectionType: NetworkConnectionType;
  hosting: boolean | null;
  vpn: boolean | null;
  tor: boolean | null;
  proxy: boolean | null;
  residentialProxy: boolean | null;
  confidence: number;
  sources: string[];
  datasetVersion: string;
  observedAt: string;
}

export interface IpIntelProviderAdapter {
  readonly name: string;
  lookup(ip: string, signal?: AbortSignal): Promise<Partial<NetworkIntelligence> | null>;
}

export interface ProviderHealthState {
  name: string;
  status: 'healthy' | 'degraded' | 'circuit_open';
  consecutiveFailures: number;
  totalCalls: number;
  totalFailures: number;
  circuitOpenUntil: number | null;
  lastError?: string;
  lastLatencyMs?: number;
}

interface CacheEntry {
  value: NetworkIntelligence;
  expiresAt: number;
}

const EDUCATIONAL_REGEX = /university|college|institute of technology|academia|school|edu\b|janet|geant|internet2/i;
const MOBILE_REGEX = /wireless|cellular|mobile|lte|4g|5g|t-mobile|verizon wireless|jio|airtel|vodafone/i;
const HOSTING_CLOUD_REGEX = /amazon|aws|google.*cloud|microsoft|azure|digitalocean|hetzner|ovh|oracle|linode|akamai|vultr|choopa|leaseweb|datacamp|m247|clouvider|packethub|contabo|scaleway/i;
const RESIDENTIAL_ISP_REGEX = /comcast|charter|spectrum|at&t|cox|centurylink|bt\s*group|virgin media|deutsche telekom|orange|rogers|bell canada|telstra|optus|starlink|bsnl|act fibernet|jio|airtel/i;

export class NetworkIntelligenceService {
  private static readonly MAX_CACHE_ENTRIES = 10_000;
  private static readonly CACHE_TTL_MS = 10 * 60 * 1000;
  private static cache = new Map<string, CacheEntry>();
  private static providerHealth = new Map<string, ProviderHealthState>();
  private static customAdapters: IpIntelProviderAdapter[] = [];

  static registerAdapter(adapter: IpIntelProviderAdapter): void {
    this.customAdapters = [
      ...this.customAdapters.filter((a) => a.name !== adapter.name),
      adapter,
    ];
  }

  static clearAdaptersAndCache(): void {
    this.customAdapters = [];
    this.cache.clear();
    this.providerHealth.clear();
  }

  private static getOrInitHealth(name: string): ProviderHealthState {
    let state = this.providerHealth.get(name);
    if (!state) {
      state = {
        name,
        status: 'healthy',
        consecutiveFailures: 0,
        totalCalls: 0,
        totalFailures: 0,
        circuitOpenUntil: null,
      };
      this.providerHealth.set(name, state);
    }
    return state;
  }

  static getProviderHealth(): ProviderHealthState[] {
    // Always surface local MMDB baseline provider status
    this.getOrInitHealth('local_mmdb');
    return Array.from(this.providerHealth.values());
  }

  /**
   * Synchronous zero-latency classification backed by local MMDB + Tor dataset.
   * Never throws and never marks unknown/special ranges as automatically malicious.
   */
  static classifySync(
    rawIp: string,
    hints: { asn?: string | number; asnOrg?: string; isp?: string; isTor?: boolean; isVpn?: boolean } = {}
  ): NetworkIntelligence {
    const parsed = parseAndNormalizeIp(rawIp);
    const observedAt = new Date().toISOString();
    const datasetVersion = IpIntelligenceService.getDatasetVersion();

    if (!parsed.valid) {
      return {
        ip: '',
        ipVersion: null,
        specialRange: null,
        connectionType: 'unknown',
        hosting: null,
        vpn: null,
        tor: null,
        proxy: null,
        residentialProxy: null,
        confidence: 0,
        sources: ['invalid_input'],
        datasetVersion,
        observedAt,
      };
    }

    const ip = parsed.ip;
    const sources: string[] = [];
    const mmdb = IpIntelligenceService.lookup(ip);
    if (mmdb.asn || mmdb.country) {
      sources.push('local_mmdb');
    }
    const mmdbHealth = this.getOrInitHealth('local_mmdb');
    mmdbHealth.totalCalls++;
    mmdbHealth.status = 'healthy';

    const rawAsn = hints.asn ?? mmdb.asn;
    const numericAsn = rawAsn ? parseInt(String(rawAsn).replace(/\D/g, ''), 10) : NaN;
    const asn = Number.isFinite(numericAsn) && numericAsn > 0 ? numericAsn : undefined;
    const org = (hints.asnOrg || mmdb.asnOrg || '').trim() || undefined;
    const isp = (hints.isp || org || '').trim() || undefined;

    const isTor = Boolean(hints.isTor || TorExitSyncService.isTorExitNode(ip));
    if (isTor) sources.push('tor_exit_directory');

    let connectionType: NetworkConnectionType = 'unknown';
    let hosting: boolean | null = null;
    let vpn: boolean | null = hints.isVpn ?? null;
    let proxy: boolean | null = null;
    let confidence = 0.25;

    if (parsed.specialRange) {
      sources.push(`special_range:${parsed.specialRange}`);
      connectionType = 'unknown';
      confidence = 0.9;
    } else if (isTor) {
      connectionType = 'tor';
      vpn = true;
      proxy = true;
      confidence = 0.95;
    } else if (hints.isVpn) {
      connectionType = 'vpn';
      vpn = true;
      confidence = 0.7;
    } else if (org && HOSTING_CLOUD_REGEX.test(org)) {
      connectionType = /amazon|aws|google|azure|oracle|cloudflare/i.test(org) ? 'cloud' : 'hosting';
      hosting = true;
      confidence = 0.85;
    } else if (org && EDUCATIONAL_REGEX.test(org)) {
      connectionType = 'educational';
      hosting = false;
      confidence = 0.8;
    } else if (org && MOBILE_REGEX.test(org)) {
      connectionType = 'mobile';
      hosting = false;
      confidence = 0.75;
    } else if (org && RESIDENTIAL_ISP_REGEX.test(org)) {
      connectionType = 'residential';
      hosting = false;
      confidence = 0.75;
    } else if (org) {
      connectionType = 'corporate';
      confidence = 0.5;
    }

    return {
      ip,
      ipVersion: parsed.version,
      specialRange: parsed.specialRange,
      asn,
      organization: org,
      isp,
      connectionType,
      hosting,
      vpn,
      tor: isTor ? true : false,
      proxy,
      residentialProxy: null,
      confidence,
      sources: sources.length > 0 ? sources : ['none'],
      datasetVersion,
      observedAt,
    };
  }

  /**
   * Asynchronous enrichment with caching, bounded retries, timeout, and circuit breaker
   * over registered external IP intelligence adapters, degrading gracefully to local MMDB.
   */
  static async enrichAsync(
    rawIp: string,
    options: { timeoutMs?: number; maxRetries?: number; bypassCache?: boolean } = {}
  ): Promise<NetworkIntelligence> {
    const baseline = this.classifySync(rawIp);
    if (!baseline.ip || baseline.specialRange) {
      return baseline;
    }

    if (!options.bypassCache) {
      const cached = this.cache.get(baseline.ip);
      if (cached) {
        if (cached.expiresAt > Date.now()) {
          this.cache.delete(baseline.ip);
          this.cache.set(baseline.ip, cached);
          return cached.value;
        }
        this.cache.delete(baseline.ip);
      }
    }

    let merged: NetworkIntelligence = { ...baseline };
    const timeoutMs = options.timeoutMs ?? 800;
    const maxRetries = Math.min(Math.max(options.maxRetries ?? 1, 0), 3);

    for (const adapter of this.customAdapters) {
      const health = this.getOrInitHealth(adapter.name);
      if (health.circuitOpenUntil && Date.now() < health.circuitOpenUntil) {
        continue;
      }

      const start = performance.now();
      let result: Partial<NetworkIntelligence> | null = null;
      let errMsg: string | undefined;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        health.totalCalls++;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          result = await adapter.lookup(baseline.ip, controller.signal);
          clearTimeout(timer);
          errMsg = undefined;
          break;
        } catch (err: any) {
          clearTimeout(timer);
          errMsg = err?.message || 'Provider lookup error';
          health.totalFailures++;
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 50 * Math.pow(2, attempt)));
          }
        }
      }

      health.lastLatencyMs = Math.round(performance.now() - start);

      if (errMsg) {
        health.consecutiveFailures++;
        health.lastError = errMsg;
        if (health.consecutiveFailures >= 3) {
          health.status = 'circuit_open';
          health.circuitOpenUntil = Date.now() + 60_000;
        } else {
          health.status = 'degraded';
        }
        continue;
      }

      health.consecutiveFailures = 0;
      health.circuitOpenUntil = null;
      health.status = 'healthy';
      health.lastError = undefined;

      if (result) {
        merged = {
          ...merged,
          ...result,
          ip: baseline.ip,
          ipVersion: baseline.ipVersion,
          sources: Array.from(new Set([...merged.sources, adapter.name, ...(result.sources || [])])),
        };
      }
    }

    if (this.cache.has(baseline.ip)) {
      this.cache.delete(baseline.ip);
    } else if (this.cache.size >= this.MAX_CACHE_ENTRIES) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    this.cache.set(baseline.ip, {
      value: merged,
      expiresAt: Date.now() + this.CACHE_TTL_MS,
    });

    return merged;
  }
}
