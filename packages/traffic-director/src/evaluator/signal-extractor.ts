import { ExtractedSignals } from '../types';
import { TorExitSyncService } from '../services/tor-exit-sync.service';
import { IpIntelligenceService } from '../services/ip-intelligence.service';
import { NetworkIntelligenceService } from '../services/network-intelligence.service';
import { isIpInCidr } from '../utils/ip-address';
import { TrustedIpResolver } from './trusted-ip-resolver';

const TOR_HEURISTIC_CIDRS = ['185.220.0.0/16', '185.246.0.0/16'];
const CLOUD_DATACENTER_HEURISTIC_CIDRS: Array<{ cidr: string; org: string }> = [
  { cidr: '54.0.0.0/8', org: 'CLOUD_PROVIDER' },
  { cidr: '52.0.0.0/8', org: 'CLOUD_PROVIDER' },
  { cidr: '34.0.0.0/8', org: 'CLOUD_PROVIDER' },
  { cidr: '35.0.0.0/8', org: 'CLOUD_PROVIDER' },
  { cidr: '104.196.0.0/14', org: 'CLOUD_PROVIDER' },
  { cidr: '157.240.0.0/16', org: 'META' },
  { cidr: '31.13.0.0/16', org: 'META' },
  { cidr: '69.63.176.0/20', org: 'META' },
  { cidr: '69.171.224.0/19', org: 'META' },
  { cidr: '66.220.144.0/20', org: 'META' },
  { cidr: '2a03:2880::/32', org: 'META' },
];

const PROTECTED_NETWORK_HEADERS = new Set([
  'x-td-visitor-ip',
  'x-td-visitor-country',
  'x-td-visitor-city',
  'x-td-visitor-postal',
  'x-td-visitor-region',
  'x-td-visitor-timezone',
  'x-td-visitor-asn',
  'x-td-visitor-as-org',
  'x-td-edge-auth',
  'x-td-edge-ts',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ipcity',
  'cf-postal-code',
  'cf-region',
  'cf-region-code',
  'cf-timezone',
  'cf-ipasn',
  'cf-as-organization',
  'cf-iporganization',
  'cf-threat-score',
  'true-client-ip',
  'x-client-ip',
  'x-real-ip',
  'x-forwarded-for',
  'x-asn',
  'x-asn-org',
  'x-ip-org',
  'x-organization',
  'x-country-code',
  'x-geo-country',
  'x-geo-city',
  'x-geo-postal-code',
  'x-geo-region',
]);

const BOT_PATTERNS = [
  { name: 'Googlebot', regex: /googlebot/i },
  { name: 'Bingbot', regex: /bingbot/i },
  { name: 'Baiduspider', regex: /baiduspider/i },
  { name: 'YandexBot', regex: /yandexbot/i },
  { name: 'DuckDuckBot', regex: /duckduckbot/i },
  { name: 'Twitterbot', regex: /twitterbot/i },
  { name: 'FacebookExternalHit', regex: /facebookexternalhit/i },
  { name: 'LinkedInBot', regex: /linkedinbot/i },
  { name: 'Slackbot', regex: /slackbot/i },
  { name: 'TelegramBot', regex: /telegrambot/i },
  { name: 'WhatsApp', regex: /whatsapp/i },
  { name: 'Pinterest', regex: /pinterest/i },
  { name: 'Applebot', regex: /applebot/i },
  { name: 'Discordbot', regex: /discordbot/i },
  { name: 'PythonRequests', regex: /python-requests/i },
  { name: 'cURL', regex: /curl\//i },
  { name: 'Wget', regex: /wget\//i },
  { name: 'Postman', regex: /postmanruntime/i },
  { name: 'HeadlessChrome', regex: /headlesschrome/i },
  { name: 'PhantomJS', regex: /phantomjs/i },
  { name: 'AhrefsBot', regex: /ahrefsbot/i },
  { name: 'SemrushBot', regex: /semrushbot/i }
];

const SPY_SERVICE_PATTERNS = [
  { name: 'AdPlexity', regex: /adplexity/i },
  { name: 'SpyOver', regex: /spyover/i },
  { name: 'Anstrex', regex: /anstrex/i },
  { name: 'Dropispy', regex: /dropispy/i },
  { name: 'BigSpy', regex: /bigspy/i },
  { name: 'PowerAdSpy', regex: /poweradspy/i },
  { name: 'AdHeart', regex: /adheart/i },
  { name: 'Advault', regex: /advault/i },
  { name: 'WhatRunsWhere', regex: /whatrunswhere/i },
  { name: 'NativeAdBuzz', regex: /nativeadbuzz/i },
  { name: 'Adbeat', regex: /adbeat/i },
  { name: 'PikassoScraper', regex: /pikasso|adscraper/i },
  { name: 'PuppeteerStealth', regex: /puppeteer-extra|stealth/i }
];

const CLOUD_ASN_PATTERNS = [
  { org: 'META', regex: /facebook|meta.*platforms/i, asns: ['32934', '63293'] },
  { org: 'BYTEDANCE', regex: /bytedance|tiktok/i, asns: ['138699'] },
  { org: 'AWS', regex: /amazon|aws/i, asns: ['16509', '14618', '8987'] },
  { org: 'GOOGLE_CLOUD', regex: /google.*cloud|google.*llc/i, asns: ['15169', '396982', '36040'] },
  { org: 'AZURE', regex: /microsoft|azure/i, asns: ['8075', '8068', '8069'] },
  { org: 'DIGITALOCEAN', regex: /digitalocean/i, asns: ['14061'] },
  { org: 'HETZNER', regex: /hetzner/i, asns: ['24940', '213230'] },
  { org: 'OVH', regex: /ovh/i, asns: ['16276'] },
  { org: 'ORACLE', regex: /oracle/i, asns: ['31898'] },
  { org: 'CLOUDFLARE', regex: /cloudflare/i, asns: ['13335'] },
  // Common scraper and proxy aggregation networks
  { org: 'PACKETHUB_SPY', name: 'PacketHub Proxy Network', regex: /packethub/i, asns: ['209242'] },
  { org: 'M247_PROXY', name: 'M247 Proxy Network', regex: /m247/i, asns: ['9009'] },
  { org: 'DATACAMP_PROXY', name: 'DataCamp Proxy Pool', regex: /datacamp/i, asns: ['212238'] },
  { org: 'CLOUVIDER_PROXY', name: 'Clouvider Proxy Pool', regex: /clouvider/i, asns: ['62240'] },
  { org: 'CHOOPA_VULTR', name: 'Choopa/Vultr Proxy', regex: /choopa|vultr/i, asns: ['20473'] },
  { org: 'COGENT', regex: /cogent/i, asns: ['174'] },
  { org: 'QUADRANET', regex: /quadranet/i, asns: ['8100'] },
  { org: 'LEASEWEB', regex: /leaseweb/i, asns: ['16265', '60781'] },
  { org: 'HOSTINGER', regex: /hostinger/i, asns: ['47583'] }
];

const ISP_PATTERNS = [
  { name: 'Jio', regex: /reliance.*jio|jio\s*infocomm/i },
  { name: 'Airtel', regex: /bharti.*airtel|airtel/i },
  { name: 'Vodafone', regex: /vodafone|vi\s*india/i },
  { name: 'BSNL', regex: /bharat.*sanchar|bsnl/i },
  { name: 'ACT Fibernet', regex: /atria.*convergence|act.*corp/i },
  { name: 'Comcast', regex: /comcast/i },
  { name: 'Verizon', regex: /verizon|cellco/i },
  { name: 'AT&T', regex: /at&t|att.*services/i },
  { name: 'Charter Spectrum', regex: /charter|spectrum/i },
  { name: 'T-Mobile', regex: /t-mobile/i },
  { name: 'Deutsche Telekom', regex: /deutsche.*telekom/i },
  { name: 'Orange', regex: /orange/i },
  { name: 'Telefonica', regex: /telefonica|o2/i },
  { name: 'BT', regex: /british.*telecom|bt\s*group/i },
  { name: 'Virgin Media', regex: /virgin.*media/i },
  { name: 'Rogers', regex: /rogers.*comm/i },
  { name: 'Bell', regex: /bell.*canada/i },
  { name: 'Telstra', regex: /telstra/i },
  { name: 'Optus', regex: /optus/i },
  { name: 'Starlink', regex: /starlink|spacex/i },
  { name: 'Cox', regex: /cox.*communications/i },
  { name: 'CenturyLink', regex: /centurylink|lumen/i },
];

export class SignalExtractor {
  static extract(req: any, options?: { allowBodyIp?: boolean }): ExtractedSignals {
    return this.extractFromRequest(req, options);
  }

  static extractFromRequest(req: any, options: { allowBodyIp?: boolean } = {}): ExtractedSignals {
    const rawHeaders = req.headers || {};
    const body = req.body || {};
    const bodyHeaders = body.headers && typeof body.headers === 'object' ? body.headers : {};
    const headers: Record<string, any> = { ...rawHeaders };
    for (const [k, v] of Object.entries(bodyHeaders)) {
      const lowerKey = k.toLowerCase();
      if (PROTECTED_NETWORK_HEADERS.has(lowerKey)) continue;
      if (v !== undefined && v !== null && v !== '') {
        headers[lowerKey] = v;
      }
    }

    // Merge query params from URL query, body.queryParams, and body.url search string (bounded length for CPU safety)
    const queryFromBodyUrl: Record<string, any> = {};
    if (typeof body.url === 'string' && body.url.includes('?')) {
      try {
        const parsedUrl = new URL(body.url.slice(0, 2048));
        parsedUrl.searchParams.forEach((v, k) => {
          queryFromBodyUrl[k] = v;
        });
      } catch {}
    }
    const query = {
      ...queryFromBodyUrl,
      ...(body.queryParams && typeof body.queryParams === 'object' ? body.queryParams : {}),
      ...(req.query || {}),
    };

    const hasRealSocket = Boolean(req?.socket && typeof req.socket.remoteAddress === 'string' && req.socket.remoteAddress.trim());
    const allowBodyIp = options.allowBodyIp !== undefined ? options.allowBodyIp : !hasRealSocket;
    const ipResolution = TrustedIpResolver.resolve(req, { allowBodyIp });
    const rawIp = ipResolution.ip;
    const trustNetworkHeaders = ipResolution.trustedProxyHeaders;
    // When S2S /evaluate sends visitor's IP via body.ip, Cloudflare cf-ip* headers on the HTTP POST
    // belong to the merchant's WordPress/PHP server IP rather than body.ip!
    const isS2sBodyIp = ipResolution.trustSource === 'body_eval';
    const trustProxyGeoAsnHeaders = trustNetworkHeaders && !isS2sBodyIp;
    const ipIntel = IpIntelligenceService.lookup(rawIp);

    const rawUserAgent =
      (typeof body.userAgent === 'string' && body.userAgent.trim() ? body.userAgent : '') ||
      (typeof headers['user-agent'] === 'string' ? headers['user-agent'] : '');
    const userAgent = rawUserAgent.slice(0, 512);
    const rawReferrer =
      (typeof body.referrer === 'string' && body.referrer.trim() ? body.referrer : '') ||
      (typeof headers['referer'] === 'string' ? headers['referer'] : (typeof headers['referrer'] === 'string' ? headers['referrer'] : ''));
    const referrer = rawReferrer.slice(0, 1024);

    // Country / Geo / TZ resolution: signed x-td-visitor-* (Edge) -> trusted proxy headers (never merchant server CF headers on S2S) -> Offline MMDB lookup
    const explicitVisitorCountry = trustNetworkHeaders
      ? (typeof headers['x-td-visitor-country'] === 'string' ? headers['x-td-visitor-country'] : '')
      : '';
    const proxyCountry = trustProxyGeoAsnHeaders
      ? ((typeof headers['cf-ipcountry'] === 'string' ? headers['cf-ipcountry'] : '') ||
        (typeof headers['x-country-code'] === 'string' ? headers['x-country-code'] : '') ||
        (typeof headers['x-geo-country'] === 'string' ? headers['x-geo-country'] : ''))
      : '';
    const headerCountry = explicitVisitorCountry || (isS2sBodyIp ? '' : proxyCountry);
    const country = headerCountry && headerCountry.toUpperCase() !== 'XX'
      ? headerCountry
      : (ipIntel.country || 'XX');

    const explicitVisitorCity = trustNetworkHeaders
      ? (typeof headers['x-td-visitor-city'] === 'string' ? headers['x-td-visitor-city'] : '')
      : '';
    const city = explicitVisitorCity ||
      (trustProxyGeoAsnHeaders
        ? ((typeof headers['cf-ipcity'] === 'string' ? headers['cf-ipcity'] : '') ||
          (typeof headers['x-geo-city'] === 'string' ? headers['x-geo-city'] : ''))
        : '') ||
      'Unknown';
    const explicitVisitorPostal = trustNetworkHeaders
      ? (typeof headers['x-td-visitor-postal'] === 'string' ? headers['x-td-visitor-postal'] : '')
      : '';
    const postalCode = explicitVisitorPostal ||
      (trustProxyGeoAsnHeaders
        ? ((typeof headers['cf-postal-code'] === 'string' ? headers['cf-postal-code'] : '') ||
          (typeof headers['x-geo-postal-code'] === 'string' ? headers['x-geo-postal-code'] : '') ||
          (typeof headers['x-postal-code'] === 'string' ? headers['x-postal-code'] : '') ||
          (typeof headers['x-zip-code'] === 'string' ? headers['x-zip-code'] : ''))
        : '') ||
      undefined;
    const explicitVisitorRegion = trustNetworkHeaders
      ? (typeof headers['x-td-visitor-region'] === 'string' ? headers['x-td-visitor-region'] : '')
      : '';
    const region = explicitVisitorRegion ||
      (trustProxyGeoAsnHeaders
        ? ((typeof headers['cf-region'] === 'string' ? headers['cf-region'] : '') ||
          (typeof headers['cf-region-code'] === 'string' ? headers['cf-region-code'] : '') ||
          (typeof headers['x-geo-region'] === 'string' ? headers['x-geo-region'] : ''))
        : '') ||
      undefined;
    const explicitVisitorTimezone = trustNetworkHeaders
      ? (typeof headers['x-td-visitor-timezone'] === 'string' ? headers['x-td-visitor-timezone'] : '')
      : '';
    const timezone = explicitVisitorTimezone ||
      (trustProxyGeoAsnHeaders
        ? ((typeof headers['cf-timezone'] === 'string' ? headers['cf-timezone'] : '') ||
          (typeof headers['x-timezone'] === 'string' ? headers['x-timezone'] : ''))
        : '') ||
      undefined;
    const rawLang =
      (typeof headers['accept-language'] === 'string' && headers['accept-language'].trim() ? headers['accept-language'] : '') ||
      (typeof body.language === 'string' ? body.language : '');
    const language = rawLang ? (rawLang.split(',')[0]?.split(';')[0]?.trim() || '') : '';

    // Fetch Metadata headers (Detect direct scrapers mimicking ad clicks)
    const secFetchSite = (headers['sec-fetch-site'] as string) || undefined;
    const secFetchMode = (headers['sec-fetch-mode'] as string) || undefined;
    const secFetchDest = (headers['sec-fetch-dest'] as string) || undefined;

    // Bot & Crawler detection
    let isBot = false;
    let botName: string | undefined;

    for (const bot of BOT_PATTERNS) {
      if (bot.regex.test(userAgent)) {
        isBot = true;
        botName = bot.name;
        break;
      }
    }

    // Spy Service & Competitive Scraper detection
    let isSpyService = false;
    let spyServiceName: string | undefined;

    for (const spy of SPY_SERVICE_PATTERNS) {
      if (spy.regex.test(userAgent)) {
        isSpyService = true;
        spyServiceName = spy.name;
        isBot = true;
        botName = `Spy Tool: ${spy.name}`;
        break;
      }
    }

    // Datacenter & ASN classification (signed x-td-visitor-asn -> trusted proxy headers -> Offline MMDB ASN lookup)
    const explicitVisitorAsn = trustNetworkHeaders ? (headers['x-td-visitor-asn'] as string) : '';
    const explicitVisitorOrg = trustNetworkHeaders ? (headers['x-td-visitor-as-org'] as string) : '';
    const rawAsnRaw =
      explicitVisitorAsn ||
      (trustProxyGeoAsnHeaders
        ? ((headers['cf-ipasn'] as string) ||
          (headers['x-asn'] as string))
        : '') ||
      ipIntel.asn ||
      '';
    const rawAsn = String(rawAsnRaw).replace(/^AS/i, '').trim();
    const rawAsnOrg =
      explicitVisitorOrg ||
      (trustProxyGeoAsnHeaders
        ? ((headers['cf-as-organization'] as string) ||
          (headers['cf-iporganization'] as string) ||
          (headers['x-asn-org'] as string) ||
          (headers['x-ip-org'] as string) ||
          (headers['x-organization'] as string))
        : '') ||
      ipIntel.asnOrg ||
      '';
    
    let networkType: 'residential' | 'datacenter' | 'cellular' | 'vpn' | 'unknown' =
      (rawAsn || rawAsnOrg) ? 'residential' : 'unknown';
    let asnOrg: string | undefined = undefined;

    for (const cloud of CLOUD_ASN_PATTERNS) {
      if ((rawAsnOrg && cloud.regex.test(rawAsnOrg)) || (rawAsn && cloud.asns.includes(rawAsn))) {
        asnOrg = cloud.org;
        // AS13335 (Cloudflare) carries genuine mobile iCloud Private Relay / WARP users (104.28.x.x);
        // keep asnOrg = 'CLOUDFLARE' for explicit rule targeting without auto-banning real Safari visitors.
        if (cloud.org !== 'CLOUDFLARE') {
          networkType = 'datacenter';
          isBot = true; // Flag cloud datacenter traffic as automated review/scanner traffic
        }
        if (cloud.org.includes('SPY') || cloud.org.includes('PROXY')) {
          isSpyService = true;
          if (!spyServiceName) spyServiceName = (cloud as any).name || cloud.org;
        }
        break;
      }
    }

    // Normalize Consumer ISP name
    const isp = rawAsnOrg ? SignalExtractor.normalizeIspName(rawAsnOrg) : undefined;

    // Tor Network detection (Trusted Cloudflare T1 / threat-score or Tor Project exit directory)
    let isTor = false;
    if (
      (trustNetworkHeaders && (country === 'T1' || headers['cf-threat-score'] === '100')) ||
      TorExitSyncService.isTorExitNode(rawIp) ||
      TOR_HEURISTIC_CIDRS.some((cidr) => isIpInCidr(rawIp, cidr))
    ) {
      isTor = true;
      networkType = 'vpn';
      isBot = true;
    }

    // Heuristic datacenter/crawler IPv4 & IPv6 CIDR detection when ASN headers/MMDB are unavailable
    const matchedCloudCidr = CLOUD_DATACENTER_HEURISTIC_CIDRS.find((entry) => isIpInCidr(rawIp, entry.cidr));
    if (matchedCloudCidr) {
      networkType = 'datacenter';
      if (!asnOrg) asnOrg = matchedCloudCidr.org;
      isBot = true;
    }

    // Device, OS, Browser, Versions & Model detection
    const { deviceType, deviceBrand, deviceModel: parsedModel, os, osVersion: parsedOsVer, browser, browserVersion: parsedBrowserVer } =
      this.parseClientCharacteristics(userAgent);
    const chModelRaw = typeof headers['sec-ch-ua-model'] === 'string' ? headers['sec-ch-ua-model'].replace(/^"|"$/g, '').trim() : '';
    const deviceModel = (typeof body.deviceModel === 'string' && body.deviceModel.trim() ? body.deviceModel.trim().slice(0, 64) : '') || chModelRaw || parsedModel;
    const osVersion = (typeof body.osVersion === 'string' && body.osVersion.trim() ? body.osVersion.trim().slice(0, 32) : '') || parsedOsVer;
    const browserVersion = (typeof body.browserVersion === 'string' && body.browserVersion.trim() ? body.browserVersion.trim().slice(0, 32) : '') || parsedBrowserVer;

    // Optional telemetry parameters passed from client probe (trusted geo only when not S2S query spoofed)
    const finalPostal = postalCode || undefined;
    const finalRegion = region || undefined;
    const finalTimezone = timezone || undefined;

    const touchPoints = typeof query.tp !== 'undefined' 
      ? parseInt(query.tp as string, 10) 
      : (typeof body.touchPoints === 'number' ? body.touchPoints : undefined);

    const gpuRenderer = (query.gpu as string) || (typeof body.gpuRenderer === 'string' ? body.gpuRenderer : undefined);
    const batteryLevel = typeof query.bat !== 'undefined' 
      ? parseFloat(query.bat as string) 
      : (typeof body.batteryLevel === 'number' ? body.batteryLevel : undefined);
    
    let isEmulated = false;
    if (gpuRenderer && /swiftshader|llvmpipe|software rasterizer|virtualbox|vmware/i.test(gpuRenderer)) {
      isEmulated = true;
      isBot = true;
    }
    if (deviceType === 'mobile' && touchPoints === 0) {
      isEmulated = true;
      isBot = true;
    }

    // Client Hints verification (Detect desktop pretending to be mobile)
    const secChUaMobile = headers['sec-ch-ua-mobile'] as string;
    if (secChUaMobile === '?0' && deviceType === 'mobile') {
      isEmulated = true; // User-Agent spoofing detected!
      isBot = true;
    }

    // VPN Heuristics: Client Timezone vs Geo Timezone Delta Anomaly
    const clientTimezone = (body.clientTimezone as string) || (body.client_tz as string) || (query.ctz as string) || (query.client_tz as string) || (query.clientTimezone as string) || undefined;
    let hasTimezoneDelta = false;
    let isVpn = isTor || networkType === 'vpn';
    let vpnReason: string | undefined = isTor ? 'Tor Exit Node' : undefined;

    if (clientTimezone && finalTimezone) {
      const cTz = clientTimezone.toLowerCase();
      const gTz = finalTimezone.toLowerCase();
      // If client reports Asia timezone while IP is in America or Europe, flag proxy/VPN
      const clientRegion = cTz.split('/')[0];
      const geoRegion = gTz.split('/')[0];
      if (clientRegion && geoRegion && clientRegion !== geoRegion && clientRegion !== 'etc') {
        hasTimezoneDelta = true;
        isVpn = true;
        networkType = 'vpn';
        vpnReason = `Timezone mismatch (IP: ${finalTimezone} vs Client: ${clientTimezone})`;
      }
    }

    // WebRTC Leak detection flag passed from client
    if (body.isWebRtcLeak === true || query.webrtc_leak === '1') {
      isVpn = true;
      networkType = 'vpn';
      vpnReason = 'WebRTC Interface Leak Detected';
    }

    const isWebdriver = Boolean(body.isWebdriver || query.wd === '1' || /headlesschrome|phantomjs|puppeteer|playwright|selenium/i.test(userAgent));
    const screenWidth = typeof body.screenWidth === 'number'
      ? body.screenWidth
      : (typeof query.sw === 'string' && /^\d+$/.test(query.sw) ? parseInt(query.sw, 10) : undefined);
    const screenHeight = typeof body.screenHeight === 'number'
      ? body.screenHeight
      : (typeof query.sh === 'string' && /^\d+$/.test(query.sh) ? parseInt(query.sh, 10) : undefined);
    const viewportWidth = typeof body.viewportWidth === 'number' && Number.isFinite(body.viewportWidth) ? Math.round(body.viewportWidth) : undefined;
    const viewportHeight = typeof body.viewportHeight === 'number' && Number.isFinite(body.viewportHeight) ? Math.round(body.viewportHeight) : undefined;
    const devicePixelRatio = typeof body.dpr === 'number' && Number.isFinite(body.dpr) && body.dpr > 0 && body.dpr <= 10 ? Number(body.dpr.toFixed(2)) : undefined;
    const connectionEffectiveType = typeof body.connectionEffectiveType === 'string' && body.connectionEffectiveType.trim()
      ? body.connectionEffectiveType.trim().slice(0, 16)
      : undefined;
    const connectionDownlink = typeof body.downlink === 'number' && Number.isFinite(body.downlink) ? Number(body.downlink.toFixed(2)) : undefined;
    const connectionRtt = typeof body.rtt === 'number' && Number.isFinite(body.rtt) ? Math.round(body.rtt) : undefined;
    const deviceMemory = typeof body.deviceMemory === 'number' && Number.isFinite(body.deviceMemory) ? body.deviceMemory : undefined;
    const hardwareConcurrency = typeof body.hardwareConcurrency === 'number' && Number.isFinite(body.hardwareConcurrency) ? Math.round(body.hardwareConcurrency) : undefined;
    const pageTitle = typeof body.pageTitle === 'string' && body.pageTitle.trim() ? body.pageTitle.trim().slice(0, 200) : undefined;
    const landingUrl = typeof body.url === 'string' && body.url.trim() ? body.url.trim().slice(0, 512) : undefined;
    const purposeHeader = `${String(headers['sec-purpose'] || '')} ${String(headers['purpose'] || '')}`.toLowerCase();
    const isPrefetch = purposeHeader.includes('prefetch') || purposeHeader.includes('prerender');

    let entryDomain: string | undefined;
    let requestPath: string | undefined;
    if (typeof body.url === 'string' && body.url.trim()) {
      try {
        const parsed = new URL(body.url);
        entryDomain = parsed.hostname;
        requestPath = parsed.pathname;
      } catch {}
    }
    if (!entryDomain) {
      const hostHeader = (headers['x-forwarded-host'] as string) || (headers.host as string) || '';
      entryDomain = hostHeader ? hostHeader.split(',')[0].split(':')[0].trim() : undefined;
    }
    if (!requestPath) {
      requestPath = req.path || (typeof req.originalUrl === 'string' ? req.originalUrl.split('?')[0] : undefined);
    }

    const integrationMethod =
      (typeof body.integrationMethod === 'string' && body.integrationMethod.trim()) ||
      (typeof headers['x-td-integration'] === 'string' && headers['x-td-integration'].trim()) ||
      (typeof query._td_src === 'string' && query._td_src.trim()) ||
      (entryDomain && entryDomain.endsWith('.180trafficdirector.pro') ? 'subdomain' : 'direct_route');

    const networkIntelligence = NetworkIntelligenceService.classifySync(rawIp, {
      asn: rawAsn,
      asnOrg: rawAsnOrg || asnOrg,
      isp,
      isTor,
      isVpn,
    });

    const requestType = SignalExtractor.resolveRequestType(integrationMethod);
    const connectionType = SignalExtractor.resolveConnectionType(
      networkType,
      networkIntelligence?.connectionType,
      rawAsnOrg || asnOrg || ''
    );

    return {
      ipAddress: rawIp,
      country: country.toUpperCase(),
      city,
      postalCode: finalPostal,
      region: finalRegion,
      timezone: finalTimezone,
      clientTimezone,
      hasTimezoneDelta,
      deviceType,
      deviceBrand,
      deviceModel,
      os,
      osVersion,
      browser,
      browserVersion,
      userAgent,
      referrer,
      isBot,
      botName,
      isSpyService,
      spyServiceName,
      isVpn,
      vpnReason,
      isTor,
      isp,
      language,
      networkType,
      connectionType,
      connectionEffectiveType,
      connectionDownlink,
      connectionRtt,
      asn: rawAsn,
      asnOrg,
      touchPoints,
      gpuRenderer,
      batteryLevel,
      isEmulated,
      isWebdriver,
      isPrefetch,
      ipTrustSource: ipResolution.trustSource,
      screenWidth,
      screenHeight,
      viewportWidth,
      viewportHeight,
      devicePixelRatio,
      deviceMemory,
      hardwareConcurrency,
      secFetchSite,
      secFetchMode,
      secFetchDest,
      entryDomain,
      requestPath,
      landingUrl,
      pageTitle,
      integrationMethod,
      requestType,
      networkIntelligence,
      headers,
      queryParams: query,
      timestamp: new Date()
    };
  }

  static normalizeIspName(rawAsnOrg: string): string {
    if (!rawAsnOrg) return '';
    for (const ispPattern of ISP_PATTERNS) {
      if (ispPattern.regex.test(rawAsnOrg)) {
        return ispPattern.name;
      }
    }
    return rawAsnOrg;
  }

  static resolveRequestType(integrationMethod?: string): string {
    const m = (integrationMethod || '').toLowerCase();
    if (m.includes('php')) return 'PHP Gateway';
    if (m.includes('wordpress') || m.includes('wp')) return 'WordPress Plugin';
    if (m.includes('cloudflare') || m.includes('worker')) return 'Cloudflare Worker';
    if (m.includes('vercel') || m.includes('edge')) return 'Edge Middleware';
    if (m.includes('js') || m.includes('tag') || m.includes('shield')) return 'JS Client';
    if (m.includes('evaluate') || m.includes('api')) return 'API Eval';
    if (m.includes('subdomain')) return 'Subdomain Edge';
    return 'Direct Edge';
  }

  static resolveConnectionType(
    networkType: string,
    intelConnection?: string,
    org: string = ''
  ): string {
    const lowerOrg = org.toLowerCase();
    if (networkType === 'tor' || intelConnection === 'tor') return 'tor';
    if (networkType === 'vpn' || intelConnection === 'vpn') return 'vpn';
    if (networkType === 'datacenter' || intelConnection === 'hosting') return 'datacenter';
    if (/starlink|hughes|viasat|kuiper|satellite/i.test(lowerOrg)) return 'satellite';
    if (/university|college|edu\b|academic|institute|school/i.test(lowerOrg)) return 'education';
    if (/jio|airtel|vodafone|verizon wireless|t-mobile|cellular|mobile|lte|5g|att mobility/i.test(lowerOrg) || networkType === 'cellular') return 'cellular';
    if (/fiber|ftth|fios|gpon/i.test(lowerOrg)) return 'fiber';
    if (/comcast|charter|spectrum|cox|cable|virgin media|rogers/i.test(lowerOrg)) return 'cable';
    if (/corp|enterprise|llc|inc\.|gmbh|bank|technologies/i.test(lowerOrg)) return 'corporate';
    if (intelConnection && intelConnection !== 'unknown') return intelConnection;
    return networkType || 'unknown';
  }

  static parseClientCharacteristics(ua: string): {
    deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown';
    deviceBrand: string;
    deviceModel?: string;
    os: string;
    osVersion?: string;
    browser: string;
    browserVersion?: string;
  } {
    const lower = ua.toLowerCase();

    let deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown' = 'unknown';
    if (/tablet|ipad|playbook|silk/i.test(lower) || (/android/i.test(lower) && !/mobile/i.test(lower))) {
      deviceType = 'tablet';
    } else if (/mobile|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(lower)) {
      deviceType = 'mobile';
    } else if (/(windows nt|macintosh|mac os x|x11|cros|linux x86_64|ubuntu|fedora)/i.test(lower)) {
      deviceType = 'desktop';
    }

    let deviceBrand = 'Unknown';
    if (/iphone|ipad|ipod|macintosh|mac os x/i.test(lower)) deviceBrand = 'Apple';
    else if (/samsung|sm-[a-z0-9]+|gt-[a-z0-9]+|galaxy/i.test(lower)) deviceBrand = 'Samsung';
    else if (/redmi/i.test(lower)) deviceBrand = 'Redmi';
    else if (/poco/i.test(lower)) deviceBrand = 'POCO';
    else if (/xiaomi|miui|\bmi\s+[0-9]/i.test(lower)) deviceBrand = 'Xiaomi';
    else if (/oneplus|in20[0-9]{2}|le21[0-9]{2}|ne22[0-9]{2}/i.test(lower)) deviceBrand = 'OnePlus';
    else if (/iqoo/i.test(lower)) deviceBrand = 'iQOO';
    else if (/vivo|v2[0-9]{3}/i.test(lower)) deviceBrand = 'Vivo';
    else if (/realme|rmx[0-9]{4}/i.test(lower)) deviceBrand = 'Realme';
    else if (/oppo|cph[0-9]{4}/i.test(lower)) deviceBrand = 'Oppo';
    else if (/pixel/i.test(lower)) deviceBrand = 'Google';
    else if (/honor/i.test(lower)) deviceBrand = 'Honor';
    else if (/huawei|harmonyos/i.test(lower)) deviceBrand = 'Huawei';
    else if (/moto|motorola/i.test(lower)) deviceBrand = 'Motorola';
    else if (/nothing/i.test(lower)) deviceBrand = 'Nothing';
    else if (/infinix/i.test(lower)) deviceBrand = 'Infinix';
    else if (/tecno/i.test(lower)) deviceBrand = 'Tecno';
    else if (/asus|rog/i.test(lower)) deviceBrand = 'Asus';
    else if (/lenovo/i.test(lower)) deviceBrand = 'Lenovo';
    else if (/nokia/i.test(lower)) deviceBrand = 'Nokia';
    else if (/sony|xperia/i.test(lower)) deviceBrand = 'Sony';
    else if (/windows/i.test(lower)) deviceBrand = 'Microsoft / PC';

    let os = 'Unknown OS';
    if (/windows nt 10\.0/i.test(lower)) os = 'Windows 10/11';
    else if (/windows nt 6\.3/i.test(lower)) os = 'Windows 8.1';
    else if (/windows nt 6\.1/i.test(lower)) os = 'Windows 7';
    else if (/windows nt/i.test(lower)) os = 'Windows';
    else if (/iphone|ipad|ipod|os\s+[0-9_]+.*like\s+mac\s+os\s+x/i.test(lower)) os = 'iOS';
    else if (/harmonyos/i.test(lower)) os = 'HarmonyOS';
    else if (/hyperos/i.test(lower)) os = 'HyperOS';
    else if (/aftt|aftm|afts|fireos|silk/i.test(lower)) os = 'Fire OS';
    else if (/android\s*tv|googletv/i.test(lower)) os = 'Android TV';
    else if (/android/i.test(lower)) os = 'Android';
    else if (/cros/i.test(lower)) os = 'ChromeOS';
    else if (/macintosh|mac os x/i.test(lower)) os = 'macOS';
    else if (/ubuntu/i.test(lower)) os = 'Ubuntu';
    else if (/debian/i.test(lower)) os = 'Debian';
    else if (/fedora/i.test(lower)) os = 'Fedora';
    else if (/amzn|amazon linux/i.test(lower)) os = 'Amazon Linux';
    else if (/tizen/i.test(lower)) os = 'Tizen';
    else if (/kaios/i.test(lower)) os = 'KaiOS';
    else if (/linux/i.test(lower)) os = 'Linux';

    let browser = 'Unknown Browser';
    if (/instagram/i.test(lower)) browser = 'Instagram In-App';
    else if (/tiktok|bytedance|musical_ly|trill/i.test(lower)) browser = 'TikTok In-App';
    else if (/fban|fbav|fb_iab/i.test(lower)) browser = 'Facebook In-App';
    else if (/messenger/i.test(lower)) browser = 'Messenger In-App';
    else if (/snapchat/i.test(lower)) browser = 'Snapchat In-App';
    else if (/whatsapp/i.test(lower)) browser = 'WhatsApp In-App';
    else if (/telegram/i.test(lower)) browser = 'Telegram In-App';
    else if (/micromessenger/i.test(lower)) browser = 'WeChat Browser';
    else if (/\bline\//i.test(lower)) browser = 'LINE In-App';
    else if (/kakaotalk/i.test(lower)) browser = 'KakaoTalk In-App';
    else if (/alipay/i.test(lower)) browser = 'Alipay In-App';
    else if (/aliexpress/i.test(lower)) browser = 'AliExpress In-App';
    else if (/pinterest/i.test(lower)) browser = 'Pinterest In-App';
    else if (/linkedinapp/i.test(lower)) browser = 'LinkedIn In-App';
    else if (/headlesschrome/i.test(lower)) browser = 'HeadlessChrome';
    else if (/playwright/i.test(lower)) browser = 'Playwright';
    else if (/puppeteer/i.test(lower)) browser = 'Puppeteer';
    else if (/phantomjs/i.test(lower)) browser = 'PhantomJS';
    else if (/aloha/i.test(lower)) browser = 'Aloha Browser';
    else if (/ucbrowser|ucweb/i.test(lower)) browser = 'UC Browser';
    else if (/miui|xiaomi/i.test(lower)) browser = 'Miui Browser';
    else if (/vivobrowser/i.test(lower)) browser = 'Vivo Browser';
    else if (/heytapbrowser|oppobrowser/i.test(lower)) browser = 'Oppo Browser';
    else if (/samsungbrowser/i.test(lower)) browser = 'Samsung Browser';
    else if (/yabrowser|yandex/i.test(lower)) browser = 'Yandex Browser';
    else if (/duckduckgo/i.test(lower)) browser = 'DuckDuckGo';
    else if (/vivaldi/i.test(lower)) browser = 'Vivaldi';
    else if (/brave/i.test(lower)) browser = 'Brave';
    else if (/edg\//i.test(lower) || /edgios|edga/i.test(lower)) browser = 'Microsoft Edge';
    else if (/opr\//i.test(lower) || /opera/i.test(lower)) browser = 'Opera';
    else if (/chrome|crios/i.test(lower)) browser = 'Chrome';
    else if (/firefox|fxios/i.test(lower)) browser = 'Firefox';
    else if (/safari/i.test(lower) && !/chrome/i.test(lower)) browser = 'Safari';
    else if (/curl\//i.test(lower)) browser = 'cURL';
    else if (/wget\//i.test(lower)) browser = 'Wget';
    else if (/python-requests|python-httpx/i.test(lower)) browser = 'Python HTTP';

    let osVersion: string | undefined;
    const iosVer = ua.match(/OS (\d+[_\.]\d+(?:[_\.]\d+)?)/i);
    const andVer = ua.match(/Android\s+(\d+(?:\.\d+)?(?:\.\d+)?)/i);
    const macVer = ua.match(/Mac OS X\s+(\d+[_\.]\d+(?:[_\.]\d+)?)/i);
    const winVer = ua.match(/Windows NT\s+(\d+\.\d+)/i);
    if (iosVer) osVersion = iosVer[1].replace(/_/g, '.');
    else if (andVer) osVersion = andVer[1];
    else if (macVer) osVersion = macVer[1].replace(/_/g, '.');
    else if (winVer) osVersion = winVer[1] === '10.0' ? '10/11' : winVer[1];

    let browserVersion: string | undefined;
    const brMatch =
      ua.match(/Edg(?:A|iOS)?\/(\d+(?:\.\d+)?)/i) ||
      ua.match(/OPR\/(\d+(?:\.\d+)?)/i) ||
      ua.match(/SamsungBrowser\/(\d+(?:\.\d+)?)/i) ||
      ua.match(/CriOS\/(\d+(?:\.\d+)?)/i) ||
      ua.match(/Chrome\/(\d+(?:\.\d+)?)/i) ||
      ua.match(/Firefox\/(\d+(?:\.\d+)?)/i) ||
      ua.match(/Version\/(\d+(?:\.\d+)?).*Safari/i);
    if (brMatch) browserVersion = brMatch[1];

    let deviceModel: string | undefined;
    if (/iphone/i.test(lower)) deviceModel = 'iPhone';
    else if (/ipad/i.test(lower)) deviceModel = 'iPad';
    else {
      const andModel = ua.match(/Android[^;]*;\s*([^;)\/]{2,40})\s*(?:Build\/|\))/i);
      if (andModel && !/wv|linux|u;/i.test(andModel[1])) {
        deviceModel = andModel[1].trim();
      }
    }

    return { deviceType, deviceBrand, deviceModel, os, osVersion, browser, browserVersion };
  }
}
