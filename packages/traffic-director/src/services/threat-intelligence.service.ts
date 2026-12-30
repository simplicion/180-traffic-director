import { ExtractedSignals, DEFAULT_LINK_THREAT_FEEDS, LinkThreatFeedsConfig, CustomThreatEntry } from '../types';
import { getCache, setCache } from '@workspace/backend-infra';
import { TorExitSyncService } from './tor-exit-sync.service';
import { BloomFilter } from '../utils/bloom-filter';
import {
  isIpInCidr,
  parseAndNormalizeIp,
  validateCidr,
  compileIp,
  compileCidr,
  matchCompiledCidr,
  CompiledCidr,
} from '../utils/ip-address';
import { DatasetManagerService } from './dataset-manager.service';

export interface SystemThreatFeed {
  key: string;
  name: string;
  category: 'compliance' | 'spy_tools' | 'anonymizers' | 'datacenter';
  description: string;
  asns: number[];
  cidrs: string[];
  userAgents: string[];
  signatureCount: number;
}

export { CustomThreatEntry, DEFAULT_LINK_THREAT_FEEDS, isIpInCidr };

export class ThreatIntelligenceService {
  private static asnBloom: BloomFilter | null = null;
  private static compiledFeedCidrs = new Map<string, CompiledCidr[]>();
  private static customCidrCache = new Map<string, CompiledCidr>();
  private static readonly MAX_CUSTOM_CIDR_CACHE = 10_000;

  private static getCompiledCidrCached(rawValue: string): CompiledCidr {
    const key = String(rawValue || '').trim();
    const cached = this.customCidrCache.get(key);
    if (cached) {
      this.customCidrCache.delete(key);
      this.customCidrCache.set(key, cached);
      return cached;
    }
    const compiled = compileCidr(key);
    if (this.customCidrCache.size >= this.MAX_CUSTOM_CIDR_CACHE) {
      const oldest = this.customCidrCache.keys().next().value;
      if (oldest !== undefined) this.customCidrCache.delete(oldest);
    }
    this.customCidrCache.set(key, compiled);
    return compiled;
  }

  private static getCompiledFeedCidrs(feedKey: string, cidrs: string[]): CompiledCidr[] {
    let list = this.compiledFeedCidrs.get(feedKey);
    if (!list) {
      list = cidrs.map((c) => compileCidr(c)).filter((c) => c.valid);
      this.compiledFeedCidrs.set(feedKey, list);
    }
    return list;
  }

  private static getAsnBloom(): BloomFilter {
    if (this.asnBloom) return this.asnBloom;
    const bf = new BloomFilter(2048, 0.001);
    for (const feed of Object.values(this.SYSTEM_FEEDS)) {
      for (const asn of feed.asns) {
        bf.add(String(asn));
      }
    }
    this.asnBloom = bf;
    return bf;
  }

  static mightBeSystemThreatAsn(asn?: number | string | null): boolean {
    if (!asn) return false;
    return this.getAsnBloom().mightContain(String(asn));
  }

  // Pre-configured system threat feeds
  private static readonly SYSTEM_FEEDS: Record<string, SystemThreatFeed> = {
    meta_reviewers: {
      key: 'meta_reviewers',
      name: 'Meta Ad Reviewers & Dublin QA',
      category: 'compliance',
      description: 'Internal Meta Platforms review teams, Dublin QA subnets, and automated ad compliance verification crawlers.',
      asns: [32934, 63293],
      cidrs: [
        '157.240.0.0/16',
        '31.13.24.0/21',
        '31.13.64.0/18',
        '57.144.0.0/14',
        '69.63.176.0/20',
        '69.171.224.0/19',
        '173.252.64.0/18',
        '204.15.20.0/22',
        '2a03:2880::/32'
      ],
      userAgents: [
        'facebookexternalhit',
        'meta-externalagent',
        'facebookcatalog',
        'Facebot',
        'Meta-AdsBot'
      ],
      signatureCount: 42
    },
    google_compliance: {
      key: 'google_compliance',
      name: 'Google AdsBot & Policy Scanners',
      category: 'compliance',
      description: 'Google LLC ad destination reviewers, automated landing page policy evaluators, and AdsBot crawlers.',
      asns: [15169, 396982],
      cidrs: [
        '66.249.64.0/19',
        '64.233.160.0/19',
        '72.14.192.0/18',
        '209.85.128.0/17',
        '108.177.0.0/17',
        '74.125.0.0/16'
      ],
      userAgents: [
        'Googlebot',
        'AdsBot-Google',
        'Mediapartners-Google',
        'Google-Adwords',
        'FeedFetcher-Google'
      ],
      signatureCount: 38
    },
    tiktok_qa: {
      key: 'tiktok_qa',
      name: 'TikTok Ads QA Review Team',
      category: 'compliance',
      description: 'ByteDance moderation and compliance teams operating out of Singapore, Dublin, and US testing clusters.',
      asns: [138699, 396986],
      cidrs: [
        '130.44.0.0/16',
        '143.204.0.0/16'
      ],
      userAgents: [
        'Bytespider',
        'TikTokBot',
        'BytedanceBot'
      ],
      signatureCount: 16
    },
    spy_scrapers: {
      key: 'spy_scrapers',
      name: 'Spy Services (AdPlexity, SpyOver, Anstrex)',
      category: 'spy_tools',
      description: 'Hosting networks and automated scrapers dedicated to stealing competitor creatives and cloaked offers.',
      asns: [
        209242, // PacketHub
        9009,   // M247
        212238, // DataCamp
        62240,  // Clouvider
        20473,  // Choopa/Vultr
        174,    // Cogent
        8100,   // QuadraNet
        60781,  // Leaseweb
        49505   // Selectel
      ],
      cidrs: [
        '198.51.100.0/24',
        '185.156.72.0/22',
        '194.26.29.0/24'
      ],
      userAgents: [
        'AdPlexity',
        'SpyOver',
        'Anstrex',
        'Dropispy',
        'BigSpy',
        'PowerAdSpy',
        'AdSpy'
      ],
      signatureCount: 65
    },
    tor_network: {
      key: 'tor_network',
      name: 'Tor Anonymity Exit Nodes',
      category: 'anonymizers',
      description: 'Real-time synchronization with the official Tor Project bulk exit node directory.',
      asns: [],
      cidrs: [],
      userAgents: [],
      signatureCount: 1850
    },
    cloud_datacenters: {
      key: 'cloud_datacenters',
      name: 'Major Cloud Datacenters',
      category: 'datacenter',
      description: 'AWS, GCP, Azure, DigitalOcean, Hetzner, OVH, and Oracle server farm IP blocks.',
      asns: [
        16509, 14618, // AWS
        15169, 396982, // GCP
        8075, 8068,   // Azure
        14061,         // DigitalOcean
        24940, 213230, // Hetzner
        16276,         // OVH
        31898          // Oracle
      ],
      cidrs: [
        '34.0.0.0/11',
        '52.0.0.0/11',
        '54.0.0.0/12'
      ],
      userAgents: [],
      signatureCount: 240
    }
  };

  // User feed toggles: userId -> Set of enabled feed keys
  // By default, if not set, meta_reviewers, google_compliance, tiktok_qa, spy_scrapers, and tor_network are ENABLED.
  private static userEnabledFeeds: Map<string, Set<string>> = new Map();

  // Custom threat lists per user: userId -> CustomThreatEntry[]
  private static userCustomEntries: Map<string, CustomThreatEntry[]> = new Map();
  private static hydratedUsers = new Set<string>();

  private static persistUserThreatState(userId: string): void {
    if (!userId || !process.env.REDIS_URL?.trim()) return;
    const enabledFeeds = this.userEnabledFeeds.has(userId)
      ? Array.from(this.userEnabledFeeds.get(userId)!)
      : null;
    const customEntries = this.userCustomEntries.get(userId) || [];
    setCache(
      `td:threats:user:${userId}`,
      { enabledFeeds, customEntries },
      86400 * 30
    ).catch(() => {});
  }

  static async hydrateUserThreatState(userId: string): Promise<void> {
    if (!userId || this.hydratedUsers.has(userId) || !process.env.REDIS_URL?.trim()) return;
    if (this.hydratedUsers.size >= 10_000) {
      this.hydratedUsers.clear();
    }
    this.hydratedUsers.add(userId);
    try {
      const saved = await getCache(`td:threats:user:${userId}`);
      if (saved && typeof saved === 'object') {
        if (Array.isArray(saved.enabledFeeds) && !this.userEnabledFeeds.has(userId)) {
          this.userEnabledFeeds.set(userId, new Set(saved.enabledFeeds.map(String)));
        }
        if (Array.isArray(saved.customEntries) && !this.userCustomEntries.has(userId)) {
          this.userCustomEntries.set(userId, saved.customEntries);
        }
      }
    } catch {
      // Non-fatal fallback to in-memory defaults
    }
  }

  /**
   * Get all system feeds with status for a user
   */
  static getSystemFeeds(userId?: string) {
    const effectiveUserId = userId || 'default';
    const enabledSet = this.userEnabledFeeds.get(effectiveUserId);

    return Object.values(this.SYSTEM_FEEDS).map(feed => {
      const isEnabled = enabledSet ? enabledSet.has(feed.key) : true; // Enabled by default
      const isTor = feed.key === 'tor_network';
      return {
        ...feed,
        signatureCount: isTor ? TorExitSyncService.getStats().count : feed.signatureCount,
        isEnabled
      };
    });
  }

  /**
   * Toggle a system feed for a user
   */
  static toggleSystemFeed(userId: string, feedKey: string, enabled: boolean) {
    // Normalize aliases (e.g. tor_exit_nodes -> tor_network)
    const normalizedKey = feedKey === 'tor_exit_nodes' ? 'tor_network' : feedKey;
    if (!this.SYSTEM_FEEDS[normalizedKey]) {
      throw new Error(`Invalid threat feed: ${feedKey}`);
    }

    if (!this.userEnabledFeeds.has(userId)) {
      // Initialize with all feeds enabled
      this.userEnabledFeeds.set(userId, new Set(Object.keys(this.SYSTEM_FEEDS)));
    }

    const set = this.userEnabledFeeds.get(userId)!;
    if (enabled) {
      set.add(normalizedKey);
    } else {
      set.delete(normalizedKey);
    }
    this.persistUserThreatState(userId);

    return { success: true, feedKey: normalizedKey, isEnabled: enabled };
  }

  /**
   * Get custom entries for a user
   */
  static getCustomEntries(userId: string): CustomThreatEntry[] {
    return this.userCustomEntries.get(userId) || [];
  }

  /**
   * Add a custom threat entry
   */
  static addCustomEntry(userId: string, entry: Omit<CustomThreatEntry, 'id' | 'userId' | 'createdAt'>): CustomThreatEntry {
    if (!entry.name || !entry.value || !entry.type) {
      throw new Error('Name, type, and value are required');
    }
    const cleanVal = entry.value.trim();
    if (entry.type === 'ip') {
      const parsed = parseAndNormalizeIp(cleanVal);
      if (!parsed.valid) {
        throw new Error(`Invalid IP address for custom threat entry: ${cleanVal}`);
      }
    } else if (entry.type === 'cidr') {
      const checked = validateCidr(cleanVal);
      if (!checked.valid) {
        throw new Error(`Invalid CIDR range for custom threat entry: ${cleanVal}`);
      }
    }

    const newEntry: CustomThreatEntry = {
      id: `threat_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      userId,
      name: entry.name.trim(),
      type: entry.type,
      value: entry.type === 'ip' ? parseAndNormalizeIp(cleanVal).ip : (entry.type === 'cidr' ? validateCidr(cleanVal).normalized! : cleanVal),
      mode: entry.mode || 'blacklist',
      description: entry.description?.trim(),
      createdAt: new Date().toISOString()
    };

    const list = this.userCustomEntries.get(userId) || [];
    list.unshift(newEntry);
    this.userCustomEntries.set(userId, list);
    this.persistUserThreatState(userId);

    return newEntry;
  }

  static getFeedDatasetVersion(): string {
    if (!DatasetManagerService.getSnapshot('system_threat_feeds')) {
      const allCidrs: string[] = [];
      const allAsns: number[] = [];
      for (const feed of Object.values(this.SYSTEM_FEEDS)) {
        allCidrs.push(...feed.cidrs);
        allAsns.push(...feed.asns);
      }
      DatasetManagerService.loadPrefixDataset({
        datasetKey: 'system_threat_feeds',
        version: '2026-12-17.1',
        source: 'internal_system_feeds',
        cidrs: allCidrs,
        asns: allAsns,
      });
    }
    return DatasetManagerService.getSnapshot('system_threat_feeds')?.version || '2026-12-17.1';
  }

  /**
   * Delete a custom threat entry
   */
  static deleteCustomEntry(userId: string, entryId: string): boolean {
    const list = this.userCustomEntries.get(userId) || [];
    const filtered = list.filter(e => e.id !== entryId);
    this.userCustomEntries.set(userId, filtered);
    if (filtered.length < list.length) {
      this.persistUserThreatState(userId);
    }
    return filtered.length < list.length;
  }

  /**
   * Evaluates visitor signals against enabled threat intelligence feeds
   * and custom blacklists/whitelists in < 1ms.
   * Supports per-link configuration (threatFeeds & customThreatList).
   */
  static checkThreat(
    signals: ExtractedSignals,
    threatFeedsOrUserId?: Record<string, boolean> | string | null,
    customThreatList?: CustomThreatEntry[] | null,
    attachedFilterLists?: Array<{
      id?: string;
      name: string;
      listType: string;
      isActive?: boolean;
      ips?: string[];
      isps?: string[];
      asns?: string[];
      userAgents?: string[];
      countries?: string[];
      referrers?: string[];
    }> | null
  ): { isThreat: boolean; isWhitelisted?: boolean; matchedFeed?: string; reason?: string } {
    let isFeedEnabled: (key: string) => boolean;
    let customEntries: CustomThreatEntry[] = [];

    if (typeof threatFeedsOrUserId === 'string') {
      // Legacy global / user-scoped call
      const effectiveUserId = threatFeedsOrUserId || 'default';
      const enabledSet = this.userEnabledFeeds.get(effectiveUserId);
      isFeedEnabled = (key: string) => (enabledSet ? enabledSet.has(key) : true);
      customEntries = this.userCustomEntries.get(effectiveUserId) || [];
    } else {
      // Per-link threat intelligence configuration
      const feeds = (threatFeedsOrUserId || {}) as Record<string, boolean>;
      isFeedEnabled = (key: string) => feeds[key] !== false; // Enabled by default if undefined or true
      customEntries = Array.isArray(customThreatList) ? customThreatList : [];
    }

    const rawIp = signals.ipAddress || '';
    const compiledIp = compileIp(rawIp);
    const ip = compiledIp.valid ? compiledIp.ip : '';
    const ua = signals.userAgent || '';
    const parsedNumericAsn = signals.asn ? parseInt(String(signals.asn).replace(/\D/g, ''), 10) : NaN;
    const parsedOrgDigits = signals.asnOrg ? parseInt(String(signals.asnOrg).replace(/\D/g, ''), 10) : NaN;
    const asn = !Number.isNaN(parsedNumericAsn)
      ? parsedNumericAsn
      : (!Number.isNaN(parsedOrgDigits) ? parsedOrgDigits : undefined);
    const normSigAsn = String(signals.asn || '').toLowerCase().replace(/^as/i, '').trim();
    const normIsp = String(signals.isp || signals.asnOrg || '').toLowerCase();
    const normCountry = String(signals.country || '').toUpperCase().trim();
    const normRef = String(signals.referrer || '').toLowerCase();

    const matchesFilterList = (fl: NonNullable<typeof attachedFilterLists>[number]): string | null => {
      if (fl.isActive === false) return null;
      if (compiledIp.valid && Array.isArray(fl.ips)) {
        for (const ipOrCidr of fl.ips) {
          if (matchCompiledCidr(compiledIp, this.getCompiledCidrCached(ipOrCidr))) {
            return `IP/CIDR ${ipOrCidr}`;
          }
        }
      }
      if (normIsp && Array.isArray(fl.isps)) {
        for (const ispPat of fl.isps) {
          if (ispPat && normIsp.includes(ispPat.toLowerCase())) {
            return `ISP ${ispPat}`;
          }
        }
      }
      if (Array.isArray(fl.asns) && fl.asns.length > 0) {
        for (const rawA of fl.asns) {
          const cleanA = String(rawA).toLowerCase().replace(/^as/i, '').trim();
          if (cleanA && ((normSigAsn && normSigAsn === cleanA) || (asn !== undefined && String(asn) === cleanA))) {
            return `ASN AS${cleanA}`;
          }
        }
      }
      if (ua && Array.isArray(fl.userAgents)) {
        const lowerUa = ua.toLowerCase();
        for (const uaPat of fl.userAgents) {
          if (uaPat && lowerUa.includes(uaPat.toLowerCase())) {
            return `User-Agent ${uaPat}`;
          }
        }
      }
      if (normCountry && Array.isArray(fl.countries) && fl.countries.length > 0) {
        if (fl.countries.some((c) => c.toUpperCase().trim() === normCountry)) {
          return `Country ${normCountry}`;
        }
      }
      if (normRef && Array.isArray(fl.referrers)) {
        for (const rPat of fl.referrers) {
          if (rPat && normRef.includes(rPat.toLowerCase())) {
            return `Referrer ${rPat}`;
          }
        }
      }
      return null;
    };

    const filterLists = Array.isArray(attachedFilterLists) ? attachedFilterLists : [];

    // 1. Check Custom Whitelists & Attached ALLOWLIST datasets first (Bypass firewalls)
    for (const fl of filterLists) {
      if (String(fl.listType).toUpperCase() === 'ALLOWLIST') {
        const matchDetail = matchesFilterList(fl);
        if (matchDetail) {
          return {
            isThreat: false,
            isWhitelisted: true,
            matchedFeed: `Allowlist: ${fl.name}`,
            reason: `${matchDetail} matched attached Allowlist "${fl.name}"`,
          };
        }
      }
    }

    for (const item of customEntries) {
      const isWhitelist = item.mode === 'whitelist' || item.action === 'allow';
      if (isWhitelist) {
        if ((item.type === 'ip' || item.type === 'cidr') && compiledIp.valid && matchCompiledCidr(compiledIp, this.getCompiledCidrCached(item.value))) {
          return {
            isThreat: false,
            isWhitelisted: true,
            matchedFeed: 'Custom Whitelist',
            reason: `${item.type === 'ip' ? 'IP' : 'Subnet'} matched custom whitelist: ${item.name || item.value}`,
          };
        }
        if (item.type === 'user_agent' && ua.toLowerCase().includes(item.value.toLowerCase())) {
          return { isThreat: false, isWhitelisted: true, matchedFeed: 'Custom Whitelist', reason: `User-Agent matched custom whitelist: ${item.name || item.value}` };
        }
        if (item.type === 'asn') {
          const normItemAsn = item.value.toLowerCase().replace(/^as/i, '').trim();
          if (String(signals.asnOrg || '').toLowerCase().includes(item.value.toLowerCase()) || (normSigAsn && normSigAsn === normItemAsn)) {
            return { isThreat: false, isWhitelisted: true, matchedFeed: 'Custom Whitelist', reason: `ASN matched custom whitelist: ${item.name || item.value}` };
          }
        }
      }
    }

    // 2. Check Attached BLACKLIST datasets & Custom Blacklists
    for (const fl of filterLists) {
      if (String(fl.listType).toUpperCase() === 'BLACKLIST') {
        const matchDetail = matchesFilterList(fl);
        if (matchDetail) {
          return {
            isThreat: true,
            matchedFeed: `Filter List: ${fl.name}`,
            reason: `${matchDetail} matched attached Blacklist "${fl.name}"`,
          };
        }
      }
    }

    for (const item of customEntries) {
      const isBlacklist = item.mode === 'blacklist' || item.action === 'block' || (!item.mode && !item.action);
      if (isBlacklist) {
        if ((item.type === 'ip' || item.type === 'cidr') && compiledIp.valid && matchCompiledCidr(compiledIp, this.getCompiledCidrCached(item.value))) {
          return {
            isThreat: true,
            matchedFeed: 'Custom Blacklist',
            reason: `${item.type === 'ip' ? 'IP matched custom blacklist' : 'IP in blacklisted subnet'}: ${item.name || item.value} (${item.value})`,
          };
        }
        if (item.type === 'user_agent' && ua.toLowerCase().includes(item.value.toLowerCase())) {
          return { isThreat: true, matchedFeed: 'Custom Blacklist', reason: `Blacklisted User-Agent signature: ${item.name || item.value}` };
        }
        if (item.type === 'asn') {
          const normItemAsn = item.value.toLowerCase().replace(/^as/i, '').trim();
          if (String(signals.asnOrg || '').toLowerCase().includes(item.value.toLowerCase()) || (normSigAsn && normSigAsn === normItemAsn)) {
            return { isThreat: true, matchedFeed: 'Custom Blacklist', reason: `Blacklisted ASN: ${item.name || item.value}` };
          }
        }
      }
    }

    // 3. Tor Network Feed
    if (isFeedEnabled('tor_network')) {
      if (TorExitSyncService.isTorExitNode(ip) || signals.isTor) {
        return { isThreat: true, matchedFeed: 'Tor Exit Node Feed', reason: `IP ${ip} is an active Tor anonymity network exit node.` };
      }
    }

    // 4. Meta Reviewers Feed
    if (isFeedEnabled('meta_reviewers')) {
      const feed = this.SYSTEM_FEEDS.meta_reviewers;
      if (compiledIp.valid) {
        for (const cidrObj of this.getCompiledFeedCidrs('meta_reviewers', feed.cidrs)) {
          if (matchCompiledCidr(compiledIp, cidrObj)) {
            return { isThreat: true, matchedFeed: feed.name, reason: `IP belongs to Meta Dublin review / compliance subnet (${cidrObj.raw})` };
          }
        }
      }
      for (const uaPat of feed.userAgents) {
        if (ua.toLowerCase().includes(uaPat.toLowerCase())) {
          return { isThreat: true, matchedFeed: feed.name, reason: `User-Agent matches Meta crawler signature (${uaPat})` };
        }
      }
      if (asn && feed.asns.includes(asn)) {
        return { isThreat: true, matchedFeed: feed.name, reason: `ASN belongs to Meta Platforms internal network (AS${asn})` };
      }
    }

    // 5. Google Ads Compliance Feed
    if (isFeedEnabled('google_compliance')) {
      const feed = this.SYSTEM_FEEDS.google_compliance;
      if (compiledIp.valid) {
        for (const cidrObj of this.getCompiledFeedCidrs('google_compliance', feed.cidrs)) {
          if (matchCompiledCidr(compiledIp, cidrObj)) {
            return { isThreat: true, matchedFeed: feed.name, reason: `IP belongs to Google AdsBot inspection subnet (${cidrObj.raw})` };
          }
        }
      }
      for (const uaPat of feed.userAgents) {
        if (ua.toLowerCase().includes(uaPat.toLowerCase())) {
          return { isThreat: true, matchedFeed: feed.name, reason: `User-Agent matches Google AdsBot crawler signature (${uaPat})` };
        }
      }
      if (asn && feed.asns.includes(asn)) {
        return { isThreat: true, matchedFeed: feed.name, reason: `ASN belongs to Google LLC corporate crawler network (AS${asn})` };
      }
    }

    // 6. TikTok QA Feed
    if (isFeedEnabled('tiktok_qa')) {
      const feed = this.SYSTEM_FEEDS.tiktok_qa;
      if (compiledIp.valid) {
        for (const cidrObj of this.getCompiledFeedCidrs('tiktok_qa', feed.cidrs)) {
          if (matchCompiledCidr(compiledIp, cidrObj)) {
            return { isThreat: true, matchedFeed: feed.name, reason: `IP belongs to ByteDance / TikTok QA review cluster (${cidrObj.raw})` };
          }
        }
      }
      for (const uaPat of feed.userAgents) {
        if (ua.toLowerCase().includes(uaPat.toLowerCase())) {
          return { isThreat: true, matchedFeed: feed.name, reason: `User-Agent matches ByteDance compliance crawler (${uaPat})` };
        }
      }
      if (asn && feed.asns.includes(asn)) {
        return { isThreat: true, matchedFeed: feed.name, reason: `ASN belongs to ByteDance network (AS${asn})` };
      }
    }

    // 7. Spy Scrapers Feed
    if (isFeedEnabled('spy_scrapers')) {
      const feed = this.SYSTEM_FEEDS.spy_scrapers;
      if (signals.isSpyService) {
        return { isThreat: true, matchedFeed: feed.name, reason: `Competitor spy service detected: ${signals.spyServiceName || 'Ad Spy Scraper'}` };
      }
      if (asn && feed.asns.includes(asn)) {
        return { isThreat: true, matchedFeed: feed.name, reason: `ASN is dedicated to proxy rotation and spy tools (AS${asn})` };
      }
      for (const uaPat of feed.userAgents) {
        if (ua.toLowerCase().includes(uaPat.toLowerCase())) {
          return { isThreat: true, matchedFeed: feed.name, reason: `User-Agent matches competitive spy tool (${uaPat})` };
        }
      }
    }

    // 8. Cloud Datacenters Feed
    if (isFeedEnabled('cloud_datacenters')) {
      const feed = this.SYSTEM_FEEDS.cloud_datacenters;
      if (signals.networkType === 'datacenter') {
        if ((signals.asnOrg?.includes('Google') || asn === 15169 || asn === 396982) && !isFeedEnabled('google_compliance')) {
          // Permitted because Google compliance was explicitly disabled
        } else if ((signals.asnOrg?.includes('Meta') || asn === 32934 || asn === 63293) && !isFeedEnabled('meta_reviewers')) {
          // Permitted because Meta compliance was explicitly disabled
        } else if ((signals.asnOrg?.includes('ByteDance') || asn === 138699 || asn === 396986) && !isFeedEnabled('tiktok_qa')) {
          // Permitted because TikTok compliance was explicitly disabled
        } else {
          return { isThreat: true, matchedFeed: feed.name, reason: `Request originated from cloud hosting datacenter (${signals.asnOrg || 'Cloud Datacenter'})` };
        }
      }
      if (asn && feed.asns.includes(asn)) {
        if ((asn === 15169 || asn === 396982) && !isFeedEnabled('google_compliance')) {
          // Permitted because Google compliance was explicitly disabled
        } else if ((asn === 32934 || asn === 63293) && !isFeedEnabled('meta_reviewers')) {
          // Permitted because Meta compliance was explicitly disabled
        } else if ((asn === 138699 || asn === 396986) && !isFeedEnabled('tiktok_qa')) {
          // Permitted because TikTok compliance was explicitly disabled
        } else {
          return { isThreat: true, matchedFeed: feed.name, reason: `Datacenter ASN flagged (AS${asn})` };
        }
      }
    }

    return { isThreat: false };
  }
}
