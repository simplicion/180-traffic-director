import { ExtractedSignals } from '../types';
import { TorExitSyncService } from '../services/tor-exit-sync.service';
import { IpIntelligenceService } from '../services/ip-intelligence.service';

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
  static extract(req: any): ExtractedSignals {
    return this.extractFromRequest(req);
  }

  static extractFromRequest(req: any): ExtractedSignals {
    const rawHeaders = req.headers || {};
    const body = req.body || {};
    const bodyHeaders = body.headers && typeof body.headers === 'object' ? body.headers : {};
    const headers: Record<string, any> = { ...rawHeaders };
    for (const [k, v] of Object.entries(bodyHeaders)) {
      if (v !== undefined && v !== null && v !== '') {
        headers[k.toLowerCase()] = v;
      }
    }

    // Merge query params from URL query, body.queryParams, and body.url search string
    const queryFromBodyUrl: Record<string, any> = {};
    if (typeof body.url === 'string' && body.url.includes('?')) {
      try {
        const parsedUrl = new URL(body.url);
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

    const candidateIp =
      (typeof body.clientIp === 'string' && body.clientIp.trim() ? body.clientIp.trim() : '') ||
      (typeof body.ip === 'string' && body.ip.trim() ? body.ip.trim() : '') ||
      (typeof headers['x-td-visitor-ip'] === 'string' ? headers['x-td-visitor-ip'] : '') ||
      (typeof headers['cf-connecting-ip'] === 'string' ? headers['cf-connecting-ip'] : '') ||
      (typeof headers['true-client-ip'] === 'string' ? headers['true-client-ip'] : '') ||
      (typeof headers['x-client-ip'] === 'string' ? headers['x-client-ip'] : '') ||
      (typeof headers['x-real-ip'] === 'string' ? headers['x-real-ip'] : '') ||
      (typeof headers['x-forwarded-for'] === 'string' ? headers['x-forwarded-for'].split(',')[0].trim() : '') ||
      req.ip ||
      req.socket?.remoteAddress ||
      '127.0.0.1';

    const rawIp = IpIntelligenceService.normalizeIp(candidateIp) || candidateIp;
    const ipIntel = IpIntelligenceService.lookup(rawIp);

    const userAgent =
      (typeof body.userAgent === 'string' && body.userAgent.trim() ? body.userAgent : '') ||
      (typeof headers['user-agent'] === 'string' ? headers['user-agent'] : '');
    const referrer =
      (typeof body.referrer === 'string' && body.referrer.trim() ? body.referrer : '') ||
      (typeof headers['referer'] === 'string' ? headers['referer'] : (typeof headers['referrer'] === 'string' ? headers['referrer'] : ''));

    // Country detection (Edge headers -> Offline MMDB lookup -> Fallback)
    const headerCountry =
      (typeof headers['x-td-visitor-country'] === 'string' ? headers['x-td-visitor-country'] : '') ||
      (typeof headers['cf-ipcountry'] === 'string' ? headers['cf-ipcountry'] : '') ||
      (typeof headers['x-country-code'] === 'string' ? headers['x-country-code'] : '') ||
      (typeof headers['x-geo-country'] === 'string' ? headers['x-geo-country'] : '') ||
      (typeof query.country === 'string' ? query.country : '');
    const country = headerCountry && headerCountry.toUpperCase() !== 'XX'
      ? headerCountry
      : (ipIntel.country || 'US');

    const city =
      (typeof headers['x-td-visitor-city'] === 'string' ? headers['x-td-visitor-city'] : '') ||
      (typeof headers['cf-ipcity'] === 'string' ? headers['cf-ipcity'] : '') ||
      (typeof headers['x-geo-city'] === 'string' ? headers['x-geo-city'] : '') ||
      'Unknown';
    const postalCode =
      (typeof headers['x-td-visitor-postal'] === 'string' ? headers['x-td-visitor-postal'] : '') ||
      (typeof headers['cf-postal-code'] === 'string' ? headers['cf-postal-code'] : '') ||
      (typeof headers['x-geo-postal-code'] === 'string' ? headers['x-geo-postal-code'] : '') ||
      (typeof headers['x-postal-code'] === 'string' ? headers['x-postal-code'] : '') ||
      (typeof headers['x-zip-code'] === 'string' ? headers['x-zip-code'] : '') ||
      (typeof query.zip === 'string' ? query.zip : undefined) ||
      (typeof query.postal_code === 'string' ? query.postal_code : undefined);
    const region =
      (typeof headers['x-td-visitor-region'] === 'string' ? headers['x-td-visitor-region'] : '') ||
      (typeof headers['cf-region'] === 'string' ? headers['cf-region'] : '') ||
      (typeof headers['cf-region-code'] === 'string' ? headers['cf-region-code'] : '') ||
      (typeof headers['x-geo-region'] === 'string' ? headers['x-geo-region'] : '') ||
      (typeof query.region === 'string' ? query.region : undefined) ||
      (typeof query.state === 'string' ? query.state : undefined) ||
      undefined;
    const timezone =
      (typeof headers['x-td-visitor-timezone'] === 'string' ? headers['x-td-visitor-timezone'] : '') ||
      (typeof headers['cf-timezone'] === 'string' ? headers['cf-timezone'] : '') ||
      (typeof headers['x-timezone'] === 'string' ? headers['x-timezone'] : '') ||
      (typeof query.tz === 'string' ? query.tz : undefined);
    const language = typeof headers['accept-language'] === 'string' ? headers['accept-language'].split(',')[0]?.split(';')[0]?.trim() || 'en' : 'en';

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

    // Datacenter & ASN classification (Edge headers -> Offline MMDB ASN fallback)
    const rawAsn =
      (headers['x-td-visitor-asn'] as string) ||
      (headers['cf-ipasn'] as string) ||
      (headers['x-asn'] as string) ||
      ipIntel.asn ||
      '';
    const rawAsnOrg = 
      (headers['x-td-visitor-as-org'] as string) ||
      (headers['cf-as-organization'] as string) || 
      (headers['cf-iporganization'] as string) ||
      (headers['x-asn-org'] as string) || 
      (headers['x-ip-org'] as string) ||
      (headers['x-organization'] as string) ||
      ipIntel.asnOrg ||
      '';
    
    let networkType: 'residential' | 'datacenter' | 'cellular' | 'vpn' | 'unknown' = 'residential';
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

    // Tor Network detection (Cloudflare marks Tor with country T1 or via Tor Project exit directory)
    let isTor = false;
    if (
      country === 'T1' || 
      headers['cf-threat-score'] === '100' || 
      TorExitSyncService.isTorExitNode(rawIp) ||
      rawIp.startsWith('185.220.') || 
      rawIp.startsWith('185.246.')
    ) {
      isTor = true;
      networkType = 'vpn';
      isBot = true;
    }

    // Heuristic datacenter detection for common cloud hosting IP ranges
    if (
      rawIp.startsWith('54.') || 
      rawIp.startsWith('52.') || 
      rawIp.startsWith('34.') || 
      rawIp.startsWith('35.') || 
      rawIp.startsWith('104.196.') ||
      rawIp.startsWith('157.240.') ||
      rawIp.startsWith('31.13.') ||
      rawIp.startsWith('69.63.') ||
      rawIp.startsWith('69.171.') ||
      rawIp.startsWith('66.220.')
    ) {
      networkType = 'datacenter';
      if (!asnOrg) asnOrg = 'CLOUD_PROVIDER';
      isBot = true;
    }

    // Device & OS detection
    const { deviceType, os, browser } = this.parseClientCharacteristics(userAgent);

    // Optional telemetry parameters passed from client probe (query or JSON body)
    const finalPostal = postalCode || (body.postalCode as string) || (body.zip as string) || undefined;
    const finalRegion = region || (body.region as string) || undefined;
    const finalTimezone = timezone || (body.timezone as string) || undefined;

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
      os,
      browser,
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
      asn: rawAsn,
      asnOrg,
      touchPoints,
      gpuRenderer,
      batteryLevel,
      isEmulated,
      isWebdriver,
      screenWidth,
      screenHeight,
      secFetchSite,
      secFetchMode,
      secFetchDest,
      entryDomain,
      requestPath,
      integrationMethod,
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

  static parseClientCharacteristics(ua: string): { deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown'; os: string; browser: string } {
    const lower = ua.toLowerCase();
    
    let deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown' = 'desktop';
    if (/tablet|ipad|playbook|silk/i.test(lower)) {
      deviceType = 'tablet';
    } else if (/mobile|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(lower)) {
      deviceType = 'mobile';
    } else if (lower === '' || lower === 'curl' || lower === 'wget') {
      deviceType = 'unknown';
    }

    let os = 'Unknown OS';
    if (/windows nt 10.0/i.test(lower)) os = 'Windows 10/11';
    else if (/windows nt/i.test(lower)) os = 'Windows';
    else if (/iphone|ipad|ipod|os\s+[0-9_]+.*like\s+mac\s+os\s+x/i.test(lower)) os = 'iOS';
    else if (/android/i.test(lower)) os = 'Android';
    else if (/macintosh|mac os x/i.test(lower)) os = 'macOS';
    else if (/linux/i.test(lower)) os = 'Linux';

    let browser = 'Unknown Browser';
    if (/instagram/i.test(lower)) browser = 'Instagram In-App';
    else if (/tiktok|bytedance|musical_ly/i.test(lower)) browser = 'TikTok In-App';
    else if (/fban|fbav|fb_iab/i.test(lower)) browser = 'Facebook In-App';
    else if (/snapchat/i.test(lower)) browser = 'Snapchat In-App';
    else if (/samsungbrowser/i.test(lower)) browser = 'Samsung Browser';
    else if (/brave/i.test(lower)) browser = 'Brave';
    else if (/edg\//i.test(lower)) browser = 'Microsoft Edge';
    else if (/chrome|crios/i.test(lower)) browser = 'Chrome';
    else if (/firefox|fxios/i.test(lower)) browser = 'Firefox';
    else if (/safari/i.test(lower) && !/chrome/i.test(lower)) browser = 'Safari';
    else if (/opera|opr\//i.test(lower)) browser = 'Opera';

    return { deviceType, os, browser };
  }
}
