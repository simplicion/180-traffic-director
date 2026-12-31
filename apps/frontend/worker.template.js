/**
 * Cloudflare Pages Advanced Mode Worker (_worker.js)
 *
 * Dual-Tier Global Edge Architecture:
 *   1. Edge Autonomous Evaluation (< 5ms POP execution for eligible Smart Links):
 *      - Caches sanitized link rule snapshots & IP MMDB intelligence in `caches.default`
 *      - Evaluates `/evaluate/:slug`, `/api/v1/traffic-director/evaluate/:slug`, & `/r/:slug`
 *        at Cloudflare's nearest anycast POP using `request.cf` + threat/bot/rule parity
 *      - Batches telemetry asynchronously via `ctx.waitUntil` without stalling visitors
 *   2. Seamless Origin Fallback & SPA Routing:
 *      - Complex rules, reverse-proxy HTML rewriting, warmup windows, & API routes
 *        proxy transparently to Express backend with signed `x-td-visitor-ip` telemetry.
 */

const API_ORIGIN = '__API_URL__';

const PROXY_PREFIXES = [
  '/r/',
  '/tag/',
  '/evaluate/',
  '/pixel/',
  '/postback/',
  '/shield/',
  '/stream-proxy/',
  '/asset-proxy/',
  '/api/v1/traffic-director/',
  '/api/v1/developer/',
  '/api/v1/support/',
  '/api/v1/public/',
  '/api/v1/image-manipulation/',
  '/i/',
  '/ws/frames/',
  '/api/v1/advertising/',
  '/api/v1/domains/',
  '/api/v1/ai/',
  '/api/v1/workspace-tools/',
  '/api/forms/',
  '/api/websites/',
  '/api/public/frames/',
  '/api/public/',
  '/api/files/',
  '/uploads/',
  '/oauth/',
];

const PROXY_EXACT_PATHS = new Set([
  '/r',
  '/stream-proxy',
  '/asset-proxy',
  '/api/forms',
  '/api/websites',
  '/api/users',
  '/api/v1/domains',
  '/health',
]);

function shouldProxy(pathname) {
  if (PROXY_EXACT_PATHS.has(pathname)) return true;
  return PROXY_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function getUpstreamTimeoutMs(pathname) {
  if (pathname.startsWith('/evaluate/') || pathname.startsWith('/api/v1/traffic-director/evaluate/')) {
    return 7500;
  }
  if (pathname.startsWith('/r/') || pathname === '/r' || pathname.startsWith('/shield/')) {
    return 8500;
  }
  if (
    pathname.startsWith('/tag/') ||
    pathname.startsWith('/pixel/') ||
    pathname.startsWith('/api/v1/traffic-director/tag/') ||
    pathname.startsWith('/api/v1/traffic-director/pixel/')
  ) {
    return 12000;
  }
  return 25000;
}

// ─── Autonomous Edge Evaluation Helpers (Zero External Dependencies) ──────────
const EDGE_BOT_UA_RE = /facebookexternalhit|facebot|googlebot|adsbot-google|mediapartners-google|google-read-aloud|bingbot|baiduspider|yandexbot|duckduckbot|bytespider|twitterbot|linkedinbot|slackbot|telegrambot|whatsapp|pinterest|applebot|discordbot|python-requests|curl\/|wget\/|postmanruntime|headlesschrome|phantomjs|ahrefsbot|semrushbot|playwright|puppeteer|selenium/i;
const EDGE_SPY_UA_RE = /adplexity|spyover|anstrex|dropispy|bigspy|poweradspy|adheart|advault|whatrunswhere|nativeadbuzz|adbeat|pikasso|adscraper|puppeteer-extra/i;
const EDGE_CLOUD_ASN_SET = new Set([
  '32934', '63293', // Meta
  '138699', // ByteDance / TikTok
  '16509', '14618', '8987', // AWS
  '15169', '396982', '36040', // Google Cloud
  '8075', '8068', '8069', // Microsoft Azure
  '14061', // DigitalOcean
  '24940', '213230', // Hetzner
  '16276', // OVH
  '31898', // Oracle
  '209242', '9009', '212238', '62240', '20473', // Proxy/Scraper datacenters
]);
const EDGE_CLOUD_ORG_RE = /facebook|meta platforms|bytedance|amazon|aws|google.*cloud|microsoft|azure|digitalocean|hetzner|ovh|oracle|linode|vultr|choopa|m247|datacamp|clouvider|packethub/i;

function ipv4ToInt(ip) {
  const parts = String(ip || '').split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (let i = 0; i < 4; i++) {
    const o = Number(parts[i]);
    if (!Number.isInteger(o) || o < 0 || o > 255) return null;
    num = (num << 8) | o;
  }
  return num >>> 0;
}

function ipMatchesPattern(ip, pattern) {
  const cleanIp = String(ip || '').trim().toLowerCase();
  const cleanPat = String(pattern || '').trim().toLowerCase();
  if (!cleanIp || !cleanPat) return false;
  if (cleanIp === cleanPat) return true;
  if (cleanPat.includes('/')) {
    const slash = cleanPat.split('/');
    const base = ipv4ToInt(slash[0]);
    const ipInt = ipv4ToInt(cleanIp);
    const bits = Number(slash[1]);
    if (base !== null && ipInt !== null && Number.isInteger(bits) && bits >= 0 && bits <= 32) {
      const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
      return (base & mask) === (ipInt & mask);
    }
  }
  return false;
}

function parseUserAgentBasic(ua) {
  const s = String(ua || '');
  const lower = s.toLowerCase();
  let deviceType = 'unknown';
  if (s) {
    if (/ipad|tablet|playbook|silk/i.test(lower)) deviceType = 'tablet';
    else if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(lower)) deviceType = 'mobile';
    else if (/android/i.test(lower)) deviceType = 'tablet';
    else deviceType = 'desktop';
  }
  let os = 'Unknown';
  if (/iphone|ipad|ipod/i.test(lower)) os = 'iOS';
  else if (/android/i.test(lower)) os = 'Android';
  else if (/windows/i.test(lower)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(lower)) os = 'macOS';
  else if (/linux/i.test(lower)) os = 'Linux';

  let browser = 'Unknown';
  if (/tiktok|musical_ly|trill/i.test(lower)) browser = 'TikTok In-App';
  else if (/fban|fbav/i.test(lower)) browser = 'Facebook In-App';
  else if (/instagram/i.test(lower)) browser = 'Instagram In-App';
  else if (/edg\//i.test(lower)) browser = 'Edge';
  else if (/firefox\//i.test(lower)) browser = 'Firefox';
  else if (/chrome|crios/i.test(lower)) browser = 'Chrome';
  else if (/safari/i.test(lower)) browser = 'Safari';

  return { deviceType, os, browser };
}

function parseQueryParamsFromUrl(urlStr, fallbackUrlObj, bodyQueryParams) {
  const out = {};
  if (fallbackUrlObj && fallbackUrlObj.searchParams) {
    for (const [k, v] of fallbackUrlObj.searchParams.entries()) {
      out[k] = v;
    }
  }
  if (urlStr) {
    try {
      const parsed = new URL(urlStr, 'https://placeholder.local');
      for (const [k, v] of parsed.searchParams.entries()) {
        out[k] = v;
      }
    } catch {}
  }
  if (bodyQueryParams && typeof bodyQueryParams === 'object') {
    for (const [k, v] of Object.entries(bodyQueryParams)) {
      if (v !== undefined && v !== null) out[k] = String(v);
    }
  }
  return out;
}

function getQueryParamCaseInsensitive(qp, keys) {
  if (!qp || typeof qp !== 'object') return null;
  const lowerMap = new Map();
  for (const [k, v] of Object.entries(qp)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      lowerMap.set(k.toLowerCase(), String(v).trim());
    }
  }
  for (const key of keys) {
    const val = lowerMap.get(String(key).toLowerCase());
    if (val) return val.slice(0, 200);
  }
  return null;
}

function extractReferrerDomainEdge(referrer) {
  if (!referrer || !String(referrer).trim()) return 'Direct';
  try {
    const u = new URL(String(referrer).startsWith('http') ? String(referrer) : `https://${referrer}`);
    return u.hostname.replace(/^www\./i, '').toLowerCase() || 'Direct';
  } catch {
    return 'Direct';
  }
}

function classifyTrafficSourceEdge(qp, referrer, ua) {
  const referrerDomain = extractReferrerDomainEdge(referrer);
  const refLower = referrerDomain.toLowerCase();
  const uaLower = String(ua || '').toLowerCase();
  const utmSource = getQueryParamCaseInsensitive(qp, ['utm_source', 'source']) || '';
  const utmSourceLower = utmSource.toLowerCase();
  const utmMedium = getQueryParamCaseInsensitive(qp, ['utm_medium', 'medium']) || '';
  const utmCampaign = getQueryParamCaseInsensitive(qp, ['utm_campaign', 'campaign']) || '';
  const utmContent = getQueryParamCaseInsensitive(qp, ['utm_content', 'content']) || '';
  const utmTerm = getQueryParamCaseInsensitive(qp, ['utm_term', 'term']) || '';
  const utmId = getQueryParamCaseInsensitive(qp, ['utm_id', 'campaign_id']) || '';

  const checks = [
    [getQueryParamCaseInsensitive(qp, ['fbclid']), 'fbclid'],
    [getQueryParamCaseInsensitive(qp, ['gclid']), 'gclid'],
    [getQueryParamCaseInsensitive(qp, ['wbraid']), 'wbraid'],
    [getQueryParamCaseInsensitive(qp, ['gbraid']), 'gbraid'],
    [getQueryParamCaseInsensitive(qp, ['dclid']), 'dclid'],
    [getQueryParamCaseInsensitive(qp, ['ttclid']), 'ttclid'],
    [getQueryParamCaseInsensitive(qp, ['msclkid']), 'msclkid'],
    [getQueryParamCaseInsensitive(qp, ['li_fat_id']), 'li_fat_id'],
    [getQueryParamCaseInsensitive(qp, ['twclid']), 'twclid'],
    [getQueryParamCaseInsensitive(qp, ['scid', 'sccid']), 'scid'],
    [getQueryParamCaseInsensitive(qp, ['epik']), 'epik'],
    [getQueryParamCaseInsensitive(qp, ['rdt_cid']), 'rdt_cid'],
    [getQueryParamCaseInsensitive(qp, ['tblci']), 'tblci'],
    [getQueryParamCaseInsensitive(qp, ['ob_click_id', 'oborigurl', 'dicbo']), 'ob_click_id'],
    [getQueryParamCaseInsensitive(qp, ['mgclid', 'cluid']), 'mgclid'],
    [getQueryParamCaseInsensitive(qp, ['yclid']), 'yclid'],
    [getQueryParamCaseInsensitive(qp, ['click_id', 'clickid', 'subid', 'aff_click_id']), 'click_id'],
  ];

  let clickId = null;
  let clickIdType = null;
  for (const [val, typeName] of checks) {
    if (val) { clickId = val; clickIdType = typeName; break; }
  }

  let trafficChannel = 'Direct / Dark Social';
  if (clickIdType === 'ttclid' || utmSourceLower === 'tiktok' || refLower.includes('tiktok.com') || uaLower.includes('tiktok') || uaLower.includes('musical_ly') || uaLower.includes('bytedancewebview')) {
    trafficChannel = 'TikTok Ads';
  } else if (clickIdType === 'fbclid' || utmSourceLower === 'instagram' || refLower.includes('instagram.com') || uaLower.includes('instagram')) {
    trafficChannel = (refLower.includes('instagram') || utmSourceLower === 'instagram' || uaLower.includes('instagram')) ? 'Instagram' : 'Meta Ads';
  } else if (utmSourceLower === 'facebook' || utmSourceLower === 'fb' || utmSourceLower === 'meta' || refLower.includes('facebook.com') || uaLower.includes('fban') || uaLower.includes('fbav')) {
    trafficChannel = 'Meta Ads';
  } else if (clickIdType === 'gclid' || clickIdType === 'wbraid' || clickIdType === 'gbraid' || clickIdType === 'dclid' || utmSourceLower === 'google') {
    trafficChannel = 'Google Ads';
  } else if (refLower.includes('google.') && !clickId) {
    trafficChannel = 'Organic Search';
  } else if (clickIdType === 'msclkid' || utmSourceLower === 'bing') {
    trafficChannel = 'Bing Ads';
  } else if (clickIdType === 'li_fat_id' || utmSourceLower === 'linkedin' || refLower.includes('linkedin.com')) {
    trafficChannel = 'LinkedIn Ads';
  } else if (clickIdType === 'twclid' || utmSourceLower === 'twitter' || utmSourceLower === 'x' || refLower.includes('t.co') || refLower.includes('twitter.com') || refLower.includes('x.com')) {
    trafficChannel = 'X (Twitter) Ads';
  } else if (clickIdType === 'scid' || utmSourceLower === 'snapchat' || uaLower.includes('snapchat')) {
    trafficChannel = 'Snapchat Ads';
  } else if (clickIdType === 'epik' || utmSourceLower === 'pinterest') {
    trafficChannel = 'Pinterest Ads';
  } else if (clickIdType === 'rdt_cid' || utmSourceLower === 'reddit') {
    trafficChannel = 'Reddit Ads';
  } else if (clickId) {
    trafficChannel = `Paid (${clickIdType})`;
  } else if (referrerDomain !== 'Direct') {
    trafficChannel = 'Referral';
  }

  return {
    referrerDomain,
    trafficChannel,
    clickId,
    clickIdType,
    utmSource,
    utmMedium,
    utmCampaign,
    utmContent,
    utmTerm,
    utmId,
  };
}

function normalizeEvalVal(val) {
  if (val === undefined || val === null) return '';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  const str = String(val).toLowerCase().trim();
  if (str === 'yes' || str === '1') return 'true';
  if (str === 'no' || str === '0') return 'false';
  return str;
}

function evalConditionOperator(actualVal, op, expectedRaw) {
  const actStr = normalizeEvalVal(actualVal);
  const expStr = normalizeEvalVal(expectedRaw);
  const matchList = (list) => {
    const actNum = parseFloat(actStr);
    return list.some((item) => {
      if (item.endsWith('*')) return actStr.startsWith(item.slice(0, -1));
      if (/^\d+-\d+$/.test(item) && !Number.isNaN(actNum)) {
        const [lo, hi] = item.split('-').map(Number);
        return actNum >= lo && actNum <= hi;
      }
      return item === actStr;
    });
  };
  switch (String(op || 'equals').toLowerCase()) {
    case 'equals':
      if (expStr.includes(',')) return expStr.split(',').map((s) => normalizeEvalVal(s)).includes(actStr);
      return actStr === expStr;
    case 'not_equals':
      if (expStr.includes(',')) return !expStr.split(',').map((s) => normalizeEvalVal(s)).includes(actStr);
      return actStr !== expStr;
    case 'starts_with':
      return actStr.startsWith(expStr.replace(/\*$/, ''));
    case 'contains':
      return Boolean(expStr) && actStr.includes(expStr);
    case 'not_contains':
      return !expStr || !actStr.includes(expStr);
    case 'in': {
      const list = Array.isArray(expectedRaw)
        ? expectedRaw.map((x) => normalizeEvalVal(x))
        : expStr.split(',').map((s) => normalizeEvalVal(s)).filter(Boolean);
      return matchList(list);
    }
    case 'not_in': {
      const list = Array.isArray(expectedRaw)
        ? expectedRaw.map((x) => normalizeEvalVal(x))
        : expStr.split(',').map((s) => normalizeEvalVal(s)).filter(Boolean);
      return !matchList(list);
    }
    case 'exists':
      return actualVal !== undefined && actualVal !== null && actStr !== '';
    case 'not_exists':
      return actualVal === undefined || actualVal === null || actStr === '';
    case 'regex':
      try { return new RegExp(String(expectedRaw || ''), 'i').test(actStr); } catch { return false; }
    default:
      return false;
  }
}

function evaluateSnapshotAtEdge(snap, ctxSignals) {
  const t0 = Date.now();
  const defaultAction = String(snap.defaultAction || 'route_safe').toLowerCase();
  const defaultIsTarget = defaultAction === 'route_target';
  const defaultStatus = defaultAction === 'block_403' ? 403 : (defaultIsTarget ? 302 : 200);

  if (!snap.isActive) {
    return {
      isFallback: true,
      matchedRuleId: null,
      matchedRuleName: 'Link Paused / Inactive',
      destinationUrl: snap.fallbackUrl,
      actionType: 'redirect_302',
      responseStatus: defaultStatus,
      threatBlocked: false,
      threatReason: 'Link paused or inactive subscription',
      latencyMs: Math.max(1, Date.now() - t0),
    };
  }

  // 1. Custom threat list (allowlist & blocklist)
  let isWhitelisted = false;
  let whitelistReason = '';
  for (const entry of snap.customThreatList || []) {
    const type = String(entry.type || '').toLowerCase();
    const act = String(entry.action || entry.mode || '').toLowerCase();
    let matched = false;
    if (type === 'ip' || type === 'cidr') matched = ipMatchesPattern(ctxSignals.ipAddress, entry.value);
    else if (type === 'asn') matched = String(ctxSignals.asn || '').replace(/^AS/i, '') === String(entry.value || '').replace(/^AS/i, '');
    else if (type === 'country') matched = String(ctxSignals.country || '').toUpperCase() === String(entry.value || '').toUpperCase();
    else if (type === 'user_agent') matched = String(ctxSignals.userAgent || '').toLowerCase().includes(String(entry.value || '').toLowerCase());
    if (!matched) continue;
    if (act === 'allow' || act === 'whitelist') {
      isWhitelisted = true;
      whitelistReason = `Whitelist Bypass (${type})`;
      break;
    }
    if (act === 'block' || act === 'blacklist') {
      return {
        isFallback: true,
        matchedRuleId: null,
        matchedRuleName: 'Threat Shield Block',
        destinationUrl: snap.fallbackUrl,
        actionType: 'redirect_302',
        responseStatus: defaultAction === 'block_403' ? 403 : 200,
        threatBlocked: true,
        threatReason: `Custom blocklist match (${type})`,
        latencyMs: Math.max(1, Date.now() - t0),
      };
    }
  }

  // Whitelist priority bypass jumps directly to primary active rule (parity with DecisionEngine)
  if (isWhitelisted && Array.isArray(snap.rules) && snap.rules.length > 0 && snap.rules[0].destinationUrl) {
    const primary = snap.rules[0];
    const act = String(primary.actionType || 'redirect_302').toLowerCase();
    return {
      isFallback: false,
      matchedRuleId: primary.id,
      matchedRuleName: whitelistReason || `IP Whitelist Bypass -> ${primary.name}`,
      destinationUrl: primary.destinationUrl,
      actionType: act,
      responseStatus: act === 'redirect_301' ? 301 : (act === 'redirect_307' ? 307 : 302),
      threatBlocked: false,
      threatReason: null,
      latencyMs: Math.max(1, Date.now() - t0),
    };
  }

  // 2. Threat Shield checks unless explicitly whitelisted
  if (!isWhitelisted) {
    if (snap.blockIpv6 && String(ctxSignals.ipAddress || '').includes(':')) {
      return { isFallback: true, matchedRuleId: null, matchedRuleName: 'IPv6 Firewall Drop', destinationUrl: snap.fallbackUrl, actionType: 'redirect_302', responseStatus: defaultAction === 'block_403' ? 403 : 200, threatBlocked: true, threatReason: 'IPv6 blocked at edge', latencyMs: 1 };
    }
    if (snap.blockWithoutIsp && !String(ctxSignals.asnOrg || '').trim()) {
      return { isFallback: true, matchedRuleId: null, matchedRuleName: 'Missing ISP Firewall Drop', destinationUrl: snap.fallbackUrl, actionType: 'redirect_302', responseStatus: defaultAction === 'block_403' ? 403 : 200, threatBlocked: true, threatReason: 'Missing ISP blocked at edge', latencyMs: 1 };
    }
    if (snap.blockBlankReferrer && !String(ctxSignals.referrer || '').trim()) {
      return { isFallback: true, matchedRuleId: null, matchedRuleName: 'Blank Referrer Firewall Drop', destinationUrl: snap.fallbackUrl, actionType: 'redirect_302', responseStatus: defaultAction === 'block_403' ? 403 : 200, threatBlocked: true, threatReason: 'Blank referrer blocked at edge', latencyMs: 1 };
    }
    if ((ctxSignals.isBot || ctxSignals.isEmulated || ctxSignals.networkType === 'unknown') && snap.blockUnknownBot === true) {
      return { isFallback: true, matchedRuleId: null, matchedRuleName: 'Bot Shield', destinationUrl: snap.fallbackUrl, actionType: 'redirect_302', responseStatus: defaultAction === 'block_403' ? 403 : 200, threatBlocked: true, threatReason: 'Automated crawler blocked at edge', latencyMs: 1 };
    }
    if (ctxSignals.isDatacenter && snap.datacenterBlocked) {
      const tf = snap.threatFeeds || {};
      const asnStr = String(ctxSignals.asn || '').replace(/^AS/i, '');
      const isMeta = asnStr === '32934' || asnStr === '63293' || /meta|facebook/i.test(ctxSignals.asnOrg || '');
      const isGoogle = asnStr === '15169' || asnStr === '396982' || /google/i.test(ctxSignals.asnOrg || '');
      const isTiktok = asnStr === '138699' || /bytedance|tiktok/i.test(ctxSignals.asnOrg || '');
      const exempt = (isMeta && tf.meta_reviewers === false) || (isGoogle && tf.google_compliance === false) || (isTiktok && tf.tiktok_qa === false) || (!isMeta && !isGoogle && !isTiktok && tf.cloud_datacenters === false);
      if (!exempt) {
        return { isFallback: true, matchedRuleId: null, matchedRuleName: 'Datacenter ASN Firewall Drop', destinationUrl: snap.fallbackUrl, actionType: 'redirect_302', responseStatus: defaultAction === 'block_403' ? 403 : 200, threatBlocked: true, threatReason: 'Datacenter ASN blocked at edge', latencyMs: 1 };
      }
    }
    if (ctxSignals.isSpyService && snap.blockSpyServices) {
      return { isFallback: true, matchedRuleId: null, matchedRuleName: 'Spy Service Block', destinationUrl: snap.fallbackUrl, actionType: 'redirect_302', responseStatus: defaultAction === 'block_403' ? 403 : 200, threatBlocked: true, threatReason: 'Spy scraper blocked at edge', latencyMs: 1 };
    }
    if ((ctxSignals.isVpn || ctxSignals.isTor) && snap.blockVpn) {
      return { isFallback: true, matchedRuleId: null, matchedRuleName: 'VPN / Proxy Firewall', destinationUrl: snap.fallbackUrl, actionType: 'redirect_302', responseStatus: defaultAction === 'block_403' ? 403 : 200, threatBlocked: true, threatReason: 'VPN/Tor blocked at edge', latencyMs: 1 };
    }
  }

  // 3. Evaluate priority-ordered rules (AND logic across conditions per rule)
  for (const rule of snap.rules || []) {
    const conds = Array.isArray(rule.conditions) ? rule.conditions : [];
    let allMatch = true;
    for (const c of conds) {
      const type = String(c.type || '').toLowerCase();
      let actual = '';
      if (type === 'traffic_channel') actual = ctxSignals.trafficChannel;
      else if (type === 'click_id') {
        const expClick = String(c.value || '').toLowerCase().trim();
        if (expClick === 'any' || expClick === 'present' || expClick === 'true') {
          const hasId = Boolean(ctxSignals.clickId);
          const isNeg = c.operator === 'not_equals' || c.operator === 'not_in' || c.operator === 'not_exists';
          if (isNeg ? hasId : !hasId) { allMatch = false; break; }
          continue;
        }
        actual = ctxSignals.clickIdType || '';
      }
      else if (type === 'bot_status') actual = ctxSignals.isBot ? 'bot' : 'human';
      else if (type === 'vpn_status') {
        const isVpn = Boolean(ctxSignals.isVpn || ctxSignals.isTor);
        actual = ctxSignals.isTor ? 'tor' : (isVpn ? 'vpn' : 'clean');
      }
      else if (type === 'country' || type === 'geo_country') actual = ctxSignals.country;
      else if (type === 'geo_region') actual = ctxSignals.region || '';
      else if (type === 'geo_city') actual = ctxSignals.city || '';
      else if (type === 'geo_postal_code') actual = ctxSignals.postalCode || '';
      else if (type === 'geo_timezone') actual = ctxSignals.timezone || '';
      else if (type === 'device' || type === 'device_type') actual = ctxSignals.deviceType;
      else if (type === 'os') actual = ctxSignals.os;
      else if (type === 'browser') actual = ctxSignals.browser;
      else if (type === 'referrer') actual = ctxSignals.referrer || '';
      else if (type === 'referrer_domain') actual = ctxSignals.referrerDomain || 'Direct';
      else if (type === 'language') actual = ctxSignals.language || '';
      else if (type === 'network_type') actual = ctxSignals.networkType || 'unknown';
      else if (type === 'utm_source') actual = ctxSignals.utmSource || '';
      else if (type === 'utm_medium') actual = ctxSignals.utmMedium || '';
      else if (type === 'utm_campaign') actual = ctxSignals.utmCampaign || '';
      else if (type === 'utm_content') actual = ctxSignals.utmContent || '';
      else if (type === 'utm_term') actual = ctxSignals.utmTerm || '';
      else if (type === 'utm_id') actual = ctxSignals.utmId || '';
      else if (type === 'ip' || type === 'ip_address') {
        if (String(c.value || '').includes('/')) {
          const items = String(c.value || '').split(',').map((x) => x.trim()).filter(Boolean);
          const ipHit = items.some((pat) => ipMatchesPattern(ctxSignals.ipAddress, pat));
          const isNeg = c.operator === 'not_equals' || c.operator === 'not_in';
          if (isNeg ? ipHit : !ipHit) { allMatch = false; break; }
          continue;
        }
        actual = ctxSignals.ipAddress;
      }
      else if (type === 'isp' || type === 'isp_provider') actual = ctxSignals.asnOrg || '';
      else if (type === 'asn' || type === 'asn_provider') {
        const candidates = [ctxSignals.asnOrg, ctxSignals.asn, ctxSignals.asn ? `AS${ctxSignals.asn}` : ''].filter(Boolean);
        const isNeg = c.operator === 'not_equals' || c.operator === 'not_in' || c.operator === 'not_contains';
        const posOp = c.operator === 'not_equals' ? 'equals' : (c.operator === 'not_in' ? 'in' : (c.operator === 'not_contains' ? 'contains' : c.operator));
        const anyHit = candidates.some((cand) => evalConditionOperator(cand, posOp, c.value));
        if (isNeg ? anyHit : !anyHit) { allMatch = false; break; }
        continue;
      }
      else if (type === 'query_param' || type === 'custom_utm' || type === 'url_param') {
        if (c.key) {
          const tk = String(c.key).toLowerCase();
          const entry = Object.entries(ctxSignals.queryParams || {}).find(([k]) => k.toLowerCase() === tk);
          actual = entry ? entry[1] : undefined;
        } else {
          const paramParts = String(c.value || '').split('=');
          if (paramParts.length === 2) {
            actual = ctxSignals.queryParams[paramParts[0].trim()] || '';
            if (!evalConditionOperator(actual, c.operator, paramParts[1].trim())) { allMatch = false; break; }
            continue;
          }
          actual = Object.keys(ctxSignals.queryParams || {}).includes(String(c.value || '').trim()) ? String(c.value || '').trim() : '';
        }
      } else {
        allMatch = false;
        break;
      }
      if (!evalConditionOperator(actual, c.operator, c.value)) {
        allMatch = false;
        break;
      }
    }

    if (allMatch) {
      const act = String(rule.actionType || 'redirect_302').toLowerCase();
      return {
        isFallback: false,
        matchedRuleId: rule.id,
        matchedRuleName: rule.name,
        destinationUrl: rule.destinationUrl,
        actionType: act,
        responseStatus: act === 'redirect_301' ? 301 : (act === 'redirect_307' ? 307 : 302),
        threatBlocked: false,
        threatReason: null,
        latencyMs: Math.max(1, Date.now() - t0),
      };
    }
  }

  if (defaultIsTarget && Array.isArray(snap.rules) && snap.rules.length > 0 && snap.rules[0].destinationUrl) {
    const firstRule = snap.rules[0];
    const act = String(firstRule.actionType || 'redirect_302').toLowerCase();
    return {
      isFallback: false,
      matchedRuleId: firstRule.id,
      matchedRuleName: `Default Offer Route (${firstRule.name})`,
      destinationUrl: firstRule.destinationUrl,
      actionType: act,
      responseStatus: act === 'redirect_301' ? 301 : (act === 'redirect_307' ? 307 : 302),
      threatBlocked: false,
      threatReason: null,
      latencyMs: Math.max(1, Date.now() - t0),
    };
  }

  return {
    isFallback: true,
    matchedRuleId: null,
    matchedRuleName: 'Safe Fallback',
    destinationUrl: snap.fallbackUrl,
    actionType: snap.defaultAction || 'redirect_302',
    responseStatus: defaultStatus,
    threatBlocked: false,
    threatReason: null,
    latencyMs: Math.max(1, Date.now() - t0),
  };
}

// Per-isolate micro-batch queue for async telemetry without overwhelming Origin at 10k RPS
const pendingTelemetryBySlug = new Map();
const snapshotRefreshLocks = new Set();
let activeTelemetryFlushes = 0;

function queueEdgeTelemetry(ctx, snap, eventPayload, env) {
  if (!snap || !snap.telemetrySig || !ctx || typeof ctx.waitUntil !== 'function') return;
  const slug = snap.slug;
  const edgeSecret = String((env && (env.EDGE_PROXY_SECRET || env.EDGE_SNAPSHOT_SECRET)) || '').trim();
  let queue = pendingTelemetryBySlug.get(slug);
  if (!queue) {
    queue = [];
    pendingTelemetryBySlug.set(slug, queue);
  }
  if (queue.length < 300) {
    queue.push(eventPayload);
  }

  // Keep at most 2 concurrent telemetry flushes per Worker isolate; shed load cleanly under extreme flood
  if (activeTelemetryFlushes < 2 && (queue.length >= 40 || activeTelemetryFlushes === 0)) {
    activeTelemetryFlushes++;
    const flushPromise = (async () => {
      try {
        while (true) {
          const q = pendingTelemetryBySlug.get(slug);
          if (!q || q.length === 0) break;
          const batch = q.splice(0, 100);
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const tid = ctrl ? setTimeout(() => ctrl.abort(), 2500) : null;
          const hdrs = { 'Content-Type': 'application/json' };
          if (edgeSecret) hdrs['x-td-edge-secret'] = edgeSecret;
          try {
            await fetch(`${API_ORIGIN}/api/v1/traffic-director/edge-telemetry/${encodeURIComponent(slug)}`, {
              method: 'POST',
              headers: hdrs,
              body: JSON.stringify({
                linkId: snap.linkId,
                telemetryExp: snap.telemetryExp,
                telemetrySig: snap.telemetrySig,
                events: batch,
              }),
              ...(ctrl ? { signal: ctrl.signal } : {}),
            });
          } finally {
            if (tid) clearTimeout(tid);
          }
        }
      } catch {}
      finally {
        activeTelemetryFlushes = Math.max(0, activeTelemetryFlushes - 1);
      }
    })();
    ctx.waitUntil(flushPromise);
  }
}

function applyEdgeNoStore(headers) {
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  headers.set('CDN-Cache-Control', 'no-store');
  headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
  headers.set('Surrogate-Control', 'no-store');
}

async function refreshSnapshotFromOrigin(edgeCache, cacheReq, originHost, slug, domainHost, env) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tid = ctrl ? setTimeout(() => ctrl.abort(), 3000) : null;
  const edgeSecret = String((env && (env.EDGE_PROXY_SECRET || env.EDGE_SNAPSHOT_SECRET)) || '').trim();
  try {
    const qs = slug === '_domain' && domainHost ? `?domain=${encodeURIComponent(domainHost)}` : '';
    const hdrs = { 'x-forwarded-host': originHost };
    if (edgeSecret) hdrs['x-td-edge-secret'] = edgeSecret;
    const res = await fetch(`${API_ORIGIN}/api/v1/traffic-director/edge-snapshot/${encodeURIComponent(slug)}${qs}`, {
      method: 'GET',
      headers: hdrs,
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (tid) clearTimeout(tid);
    if (res.status === 404 || !res.ok) {
      if (edgeCache && res.status === 404) {
        await edgeCache.delete(cacheReq).catch(() => {});
      }
      return null;
    }
    const json = await res.json();
    if (!json || !json.success) return null;
    const wrapped = { ...json, _edgeCachedAt: Date.now() };
    if (edgeCache) {
      await edgeCache.put(
        cacheReq,
        new Response(JSON.stringify(wrapped), {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
        })
      ).catch(() => {});
    }
    return wrapped;
  } catch {
    if (tid) clearTimeout(tid);
    return null;
  }
}

async function fetchEdgeSnapshot(edgeCache, ctx, originHost, slug, domainHost, env) {
  const lockKey = `${originHost}:${slug}`;
  const key = `https://${originHost}/__td_snapshot_v3__/${encodeURIComponent(slug)}`;
  const cacheReq = new Request(key, { method: 'GET' });
  if (edgeCache) {
    try {
      const hit = await edgeCache.match(cacheReq);
      if (hit) {
        const snap = await hit.json();
        const ageMs = Date.now() - Number(snap._edgeCachedAt || 0);
        // Background Stale-While-Revalidate after 25s without stalling any incoming VUs or stampeding Origin
        if (ageMs > 25_000 && !snapshotRefreshLocks.has(lockKey) && ctx && typeof ctx.waitUntil === 'function') {
          snapshotRefreshLocks.add(lockKey);
          ctx.waitUntil(
            refreshSnapshotFromOrigin(edgeCache, cacheReq, originHost, slug, domainHost, env)
              .finally(() => snapshotRefreshLocks.delete(lockKey))
          );
        }
        return snap;
      }
    } catch {}
  }

  return refreshSnapshotFromOrigin(edgeCache, cacheReq, originHost, slug, domainHost, env);
}

async function resolveEdgeIpIntel(edgeCache, ctx, originHost, snap, ip, cfData, peerIp, env) {
  if (!ip || ip === peerIp) {
    const asnStr = cfData && cfData.asn ? String(cfData.asn) : '';
    const orgStr = cfData && cfData.asOrganization ? String(cfData.asOrganization) : '';
    const isDc = EDGE_CLOUD_ASN_SET.has(asnStr) || EDGE_CLOUD_ORG_RE.test(orgStr);
    return {
      country: (cfData && cfData.country) || 'XX',
      asn: asnStr,
      asnOrg: orgStr,
      networkType: isDc ? 'datacenter' : (asnStr ? 'residential' : 'unknown'),
      isDatacenter: isDc,
      isVpn: false,
      isTor: false,
    };
  }

  // External body IP from PHP server / API client: check 1-hour Edge IP cache backed by Origin MMDB
  const ipCacheKey = new Request(`https://${originHost}/__td_ip_v1__/${encodeURIComponent(ip)}`, { method: 'GET' });
  if (edgeCache) {
    try {
      const hit = await edgeCache.match(ipCacheKey);
      if (hit) return await hit.json();
    } catch {}
  }

  try {
    const edgeSecret = String((env && (env.EDGE_PROXY_SECRET || env.EDGE_SNAPSHOT_SECRET)) || '').trim();
    const hdrs = edgeSecret ? { 'x-td-edge-secret': edgeSecret } : {};
    const res = await fetch(
      `${API_ORIGIN}/api/v1/traffic-director/edge-ip-intel?slug=${encodeURIComponent(snap.slug)}&ip=${encodeURIComponent(ip)}&exp=${snap.telemetryExp}&sig=${encodeURIComponent(snap.ipIntelSig)}`,
      { method: 'GET', headers: hdrs }
    );
    if (res.ok) {
      const txt = await res.text();
      const intel = JSON.parse(txt);
      if (edgeCache && intel && intel.success && ctx && typeof ctx.waitUntil === 'function') {
        ctx.waitUntil(
          edgeCache.put(ipCacheKey, new Response(txt, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } })).catch(() => {})
        );
      }
      return intel;
    }
  } catch {}

  return null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();
    const edgeCache = typeof caches !== 'undefined' && caches.default ? caches.default : null;

    // 0. Autonomous Edge Fast Path for Eligible Smart Links (5k-10k+ RPS Global POP Execution)
    let rawEvalBodyText = null;
    const bypassEdge = url.searchParams.get('edge') === 'origin' || request.headers.get('x-td-edge-bypass') === '1';
    const isEvalRoute = method === 'POST' && (pathname.startsWith('/evaluate/') || pathname.startsWith('/api/v1/traffic-director/evaluate/'));
    const isDirectRedirect = (method === 'GET' || method === 'HEAD') && pathname.startsWith('/r/') && !pathname.startsWith('/r/_proxy/');

    if (!bypassEdge && (isEvalRoute || isDirectRedirect)) {
      const rawSlug = isEvalRoute
        ? pathname.replace('/api/v1/traffic-director/evaluate/', '').replace('/evaluate/', '')
        : pathname.replace('/r/', '');
      const cleanSlug = decodeURIComponent(rawSlug.split('/')[0] || '').replace(/\.js$/, '').trim();
      const hasSubpath = !isEvalRoute && rawSlug.includes('/') && rawSlug.split('/')[1];

      if (cleanSlug && !hasSubpath) {
        let evalBody = {};
        if (isEvalRoute) {
          try {
            rawEvalBodyText = await request.text();
            if (rawEvalBodyText) evalBody = JSON.parse(rawEvalBodyText);
          } catch {
            evalBody = {};
          }
        }

        const snap = await fetchEdgeSnapshot(edgeCache, ctx, url.host, cleanSlug, url.host, env);
        if (snap && snap.edgeEligible) {
          const cfIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || '127.0.0.1';
          const visitorIp = isEvalRoute ? String(evalBody.ip || evalBody.clientIp || cfIp) : cfIp;
          const ipIntel = await resolveEdgeIpIntel(edgeCache, ctx, url.host, snap, visitorIp, request.cf || {}, cfIp, env);

          if (ipIntel) {
            const cf = request.cf || {};
            const ua = isEvalRoute ? String(evalBody.userAgent || request.headers.get('user-agent') || '') : String(request.headers.get('user-agent') || '');
            const referrer = isEvalRoute ? String(evalBody.referrer || request.headers.get('referer') || '') : String(request.headers.get('referer') || '');
            const fullReqUrl = isEvalRoute ? String(evalBody.url || evalBody.requestPath || '') : request.url;
            const queryParams = parseQueryParamsFromUrl(fullReqUrl, isEvalRoute ? null : url, isEvalRoute ? evalBody.queryParams : null);
            const { deviceType, os, browser } = parseUserAgentBasic(ua);
            const attrInfo = classifyTrafficSourceEdge(queryParams, referrer, ua);

            const isBotUa = EDGE_BOT_UA_RE.test(ua);
            const isSpyUa = EDGE_SPY_UA_RE.test(ua);
            const clientObj = evalBody && typeof evalBody.client === 'object' && evalBody.client ? evalBody.client : evalBody;
            const gpuRenderer = String((clientObj && (clientObj.webglRenderer || clientObj.gpuRenderer)) || '').toLowerCase();
            const isSoftwareGpu = /swiftshader|llvmpipe|mesa offscreen|microsoft basic render/i.test(gpuRenderer);
            const isHeadless = Boolean((clientObj && clientObj.isWebdriver) || evalBody.isWebdriver || isSoftwareGpu);
            const ctxSignals = {
              ipAddress: ipIntel.ip || visitorIp,
              country: ipIntel.country || 'XX',
              region: String(cf.region || ''),
              city: String(cf.city || ''),
              postalCode: String(cf.postalCode || ''),
              timezone: String(cf.timezone || ''),
              language: String((clientObj && clientObj.language) || request.headers.get('accept-language') || ''),
              asn: ipIntel.asn || '',
              asnOrg: ipIntel.asnOrg || '',
              networkType: ipIntel.networkType || 'unknown',
              isDatacenter: Boolean(ipIntel.isDatacenter),
              isVpn: Boolean(ipIntel.isVpn),
              isTor: Boolean(ipIntel.isTor),
              isBot: isBotUa || isHeadless,
              isEmulated: isSoftwareGpu,
              isSpyService: isSpyUa,
              userAgent: ua,
              deviceType,
              os,
              browser,
              referrer,
              referrerDomain: attrInfo.referrerDomain,
              queryParams,
              trafficChannel: attrInfo.trafficChannel,
              clickId: attrInfo.clickId,
              clickIdType: attrInfo.clickIdType,
              utmSource: attrInfo.utmSource,
              utmMedium: attrInfo.utmMedium,
              utmCampaign: attrInfo.utmCampaign,
              utmContent: attrInfo.utmContent,
              utmTerm: attrInfo.utmTerm,
              utmId: attrInfo.utmId,
            };

            const verdict = evaluateSnapshotAtEdge(snap, ctxSignals);
            // Fall through to Origin proxy if /r/:slug matched a js_replace action (cannot run JS redirect via 302 headers)
            if (!isDirectRedirect || verdict.actionType !== 'js_replace') {
              queueEdgeTelemetry(ctx, snap, {
                ipAddress: ctxSignals.ipAddress,
                userAgent: ua,
                referrer,
                url: fullReqUrl,
                queryParams,
                entryDomain: url.host,
                integrationMethod: isEvalRoute ? 'cloudflare_edge_evaluate' : 'cloudflare_edge_redirect',
                country: ctxSignals.country,
                asn: ctxSignals.asn,
                asnOrg: ctxSignals.asnOrg,
                networkType: ctxSignals.networkType,
                isBot: ctxSignals.isBot,
                isVpn: ctxSignals.isVpn,
                isTor: ctxSignals.isTor,
                destinationUrl: verdict.destinationUrl,
                isFallback: verdict.isFallback,
                matchedRuleId: verdict.matchedRuleId,
                matchedRuleName: verdict.matchedRuleName,
                actionType: verdict.actionType,
                responseStatus: verdict.responseStatus,
                threatBlocked: verdict.threatBlocked,
                threatReason: verdict.threatReason,
                latencyMs: verdict.latencyMs,
              }, env);

              if (isEvalRoute) {
                const h = new Headers({
                  'Content-Type': 'application/json',
                  'Access-Control-Allow-Origin': '*',
                  'Access-Control-Allow-Headers': 'Content-Type',
                  'X-TD-Edge-Eval': 'HIT',
                });
                applyEdgeNoStore(h);
                return new Response(
                  JSON.stringify({
                    success: true,
                    route: verdict.isFallback ? 'fallback' : 'target',
                    defaultAction: snap.defaultAction || 'route_safe',
                    responseStatus: verdict.responseStatus || 200,
                    destinationUrl: verdict.destinationUrl,
                    safePageSourceMode: 'url',
                    safePageLocalPath: null,
                    safePageHostedUrl: null,
                    targetSourceMode: 'url',
                    targetLocalPath: null,
                    targetHostedUrl: null,
                    actionType: verdict.actionType,
                    matchedRule: verdict.matchedRuleName,
                    filterSummary: 'edge-fast-path',
                    isBot: Boolean(ctxSignals.isBot || ctxSignals.isDatacenter || ctxSignals.isEmulated),
                    latencyMs: verdict.latencyMs,
                  }),
                  { status: 200, headers: h }
                );
              } else {
                // Direct /r/:slug redirect at Edge preserving any #fragment cleanly
                let dest = verdict.destinationUrl;
                const qsRaw = url.search || '';
                if (qsRaw && dest) {
                  const hashIdx = dest.indexOf('#');
                  const basePart = hashIdx >= 0 ? dest.slice(0, hashIdx) : dest;
                  const hashPart = hashIdx >= 0 ? dest.slice(hashIdx) : '';
                  dest = `${basePart}${basePart.includes('?') ? '&' : '?'}${qsRaw.slice(1)}${hashPart}`;
                }
                const h = new Headers({ 'X-TD-Edge-Eval': 'HIT' });
                applyEdgeNoStore(h);
                if (verdict.responseStatus === 403 || (snap.defaultAction === 'block_403' && verdict.isFallback)) {
                  return new Response('Access Denied', { status: 403, headers: h });
                }
                const redirectCode = (verdict.responseStatus === 301 || verdict.responseStatus === 307) ? verdict.responseStatus : 302;
                h.set('Location', dest);
                return new Response(null, { status: redirectCode, headers: h });
              }
            }
          }
        }
      }
    }

    // 1. Reverse proxy public edge routing & backend APIs to Express backend
    if (shouldProxy(pathname)) {
      const targetUrl = new URL(pathname + url.search, API_ORIGIN);
      const headers = new Headers(request.headers);

      // Let fetch compute upstream Host/SNI while preserving original host/proto
      headers.delete('host');
      headers.set('x-forwarded-host', url.host);
      headers.set('x-forwarded-proto', url.protocol.replace(':', ''));

      // Forward real visitor telemetry so upstream Cloudflare edge hops do not mask it
      const visitorIp =
        request.headers.get('cf-connecting-ip') ||
        request.headers.get('x-real-ip') ||
        '';
      if (visitorIp) {
        headers.set('x-td-visitor-ip', visitorIp);
        headers.set('x-real-ip', visitorIp);
        const existingXff = request.headers.get('x-forwarded-for');
        headers.set(
          'x-forwarded-for',
          existingXff ? `${existingXff}, ${visitorIp}` : visitorIp
        );

        // Cryptographically sign edge-forwarded visitor IP when EDGE_PROXY_SECRET is configured
        if (env && env.EDGE_PROXY_SECRET && typeof crypto !== 'undefined' && crypto.subtle) {
          const ts = String(Date.now());
          const enc = new TextEncoder();
          const key = await crypto.subtle.importKey(
            'raw',
            enc.encode(env.EDGE_PROXY_SECRET),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
          );
          const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(`${visitorIp}|${url.host}|${ts}`));
          const sigHex = Array.from(new Uint8Array(sigBuf))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
          headers.set('x-td-edge-ts', ts);
          headers.set('x-td-edge-auth', sigHex);
        }
      }

      const cf = request.cf || {};
      if (cf.country) headers.set('x-td-visitor-country', String(cf.country));
      if (cf.city) headers.set('x-td-visitor-city', String(cf.city));
      if (cf.postalCode) headers.set('x-td-visitor-postal', String(cf.postalCode));
      if (cf.region) headers.set('x-td-visitor-region', String(cf.region));
      if (cf.timezone) headers.set('x-td-visitor-timezone', String(cf.timezone));
      if (cf.asn) headers.set('x-td-visitor-asn', String(cf.asn));
      if (cf.asOrganization) {
        headers.set('x-td-visitor-as-org', String(cf.asOrganization));
      }

      const hasBody = method !== 'GET' && method !== 'HEAD';
      const isEdgeScriptCacheable =
        method === 'GET' &&
        (
          pathname.startsWith('/tag/') ||
          pathname.startsWith('/pixel/') ||
          pathname.startsWith('/api/v1/traffic-director/tag/') ||
          pathname.startsWith('/api/v1/traffic-director/pixel/')
        ) &&
        !headers.has('authorization');

      const cacheKeyReq = isEdgeScriptCacheable
        ? new Request(`https://${url.host}/__td_edge_cache__${pathname}${url.search}`, { method: 'GET' })
        : null;

      if (edgeCache && cacheKeyReq) {
        try {
          const hit = await edgeCache.match(cacheKeyReq);
          if (hit) {
            const cachedHeaders = new Headers(hit.headers);
            cachedHeaders.set('X-TD-Edge-Cache', 'HIT');
            return new Response(hit.body, {
              status: hit.status,
              statusText: hit.statusText,
              headers: cachedHeaders,
            });
          }
        } catch {}
      }

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutMs = getUpstreamTimeoutMs(pathname);
      const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

      try {
        const upstreamBody = hasBody ? (rawEvalBodyText !== null ? rawEvalBodyText : request.body) : undefined;
        const upstreamRes = await fetch(targetUrl.toString(), {
          method: request.method,
          headers,
          body: upstreamBody,
          redirect: 'manual',
          ...(controller ? { signal: controller.signal } : {}),
        });
        if (timeoutId) clearTimeout(timeoutId);

        const respHeaders = new Headers(upstreamRes.headers);
        respHeaders.set('X-TD-Edge-Cache', isEdgeScriptCacheable ? 'MISS' : 'BYPASS');
        if (!isEdgeScriptCacheable && (pathname.startsWith('/r/') || pathname === '/r' || pathname.startsWith('/evaluate/') || pathname.startsWith('/api/v1/traffic-director/') || pathname.startsWith('/shield/'))) {
          applyEdgeNoStore(respHeaders);
        }

        if (edgeCache && cacheKeyReq && upstreamRes.status === 200) {
          try {
            const clonedForCache = new Response(upstreamRes.clone().body, {
              status: 200,
              headers: {
                'Content-Type': upstreamRes.headers.get('Content-Type') || 'application/javascript; charset=utf-8',
                'Cache-Control': 'public, max-age=30',
              },
            });
            const putPromise = edgeCache.put(cacheKeyReq, clonedForCache).catch(() => {});
            if (ctx && typeof ctx.waitUntil === 'function') {
              ctx.waitUntil(putPromise);
            }
          } catch {}
        }

        return new Response(upstreamRes.body, {
          status: upstreamRes.status,
          statusText: upstreamRes.statusText,
          headers: respHeaders,
        });
      } catch (upstreamErr) {
        if (timeoutId) clearTimeout(timeoutId);
        // Fail-open JSON response for /evaluate so WordPress/PHP origins keep rendering normally if backend restarts
        if (pathname.startsWith('/evaluate/') || pathname.startsWith('/api/v1/traffic-director/evaluate/')) {
          return new Response(
            JSON.stringify({ success: false, route: 'fallback', failOpen: true, error: 'Edge upstream timeout' }),
            { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-TD-Edge-Cache': 'FAILOPEN' } }
          );
        }
        return new Response('Edge upstream temporarily unavailable', {
          status: 502,
          headers: { 'Cache-Control': 'no-store' },
        });
      }
    }

    // 2. SPA rewrites for dynamic routes (Smart Links, 180 Forms, Website Builder, Public Forms & Sites)
    const rewriteAsset = (targetPath) => {
      const rewriteUrl = new URL(url.toString());
      rewriteUrl.pathname = targetPath;
      return env.ASSETS.fetch(new Request(rewriteUrl.toString(), request));
    };

    if (
      pathname.startsWith('/traffic-director/links/') &&
      pathname !== '/traffic-director/links/' &&
      !pathname.startsWith('/traffic-director/links/default')
    ) {
      return rewriteAsset(
        pathname.endsWith('.txt')
          ? '/traffic-director/links/default.txt'
          : '/traffic-director/links/default'
      );
    }

    if (
      pathname.startsWith('/forms/') &&
      pathname !== '/forms/' &&
      !pathname.startsWith('/forms/default')
    ) {
      return rewriteAsset(
        pathname.endsWith('.txt') ? '/forms/default.txt' : '/forms/default'
      );
    }

    if (/^\/website-builder\/[^\/]+\/edit(\.txt)?\/?$/.test(pathname) && !pathname.startsWith('/website-builder/default/edit')) {
      return rewriteAsset(
        pathname.endsWith('.txt')
          ? '/website-builder/default/edit.txt'
          : '/website-builder/default/edit'
      );
    }

    if (
      pathname.startsWith('/website-builder/') &&
      pathname !== '/website-builder/' &&
      !pathname.startsWith('/website-builder/default')
    ) {
      return rewriteAsset(
        pathname.endsWith('.txt') ? '/website-builder/default.txt' : '/website-builder/default'
      );
    }

    if (/^\/advertising\/[^\/]+\/edit(\.txt)?\/?$/.test(pathname) && !pathname.startsWith('/advertising/default/edit')) {
      return rewriteAsset(
        pathname.endsWith('.txt')
          ? '/advertising/default/edit.txt'
          : '/advertising/default/edit'
      );
    }

    if (
      pathname.startsWith('/advertising/') &&
      pathname !== '/advertising/' &&
      !pathname.startsWith('/advertising/default')
    ) {
      return rewriteAsset(
        pathname.endsWith('.txt') ? '/advertising/default.txt' : '/advertising/default'
      );
    }

    if (
      pathname.startsWith('/f/') &&
      pathname !== '/f/' &&
      !pathname.startsWith('/f/default')
    ) {
      return rewriteAsset(
        pathname.endsWith('.txt') ? '/f/default.txt' : '/f/default'
      );
    }

    if (
      pathname.startsWith('/sites/') &&
      pathname !== '/sites/' &&
      !pathname.startsWith('/sites/default')
    ) {
      return rewriteAsset(
        pathname.endsWith('.txt') ? '/sites/default.txt' : '/sites/default'
      );
    }

    // 3. Fallback to Cloudflare Pages static assets
    return env.ASSETS.fetch(request);
  },
};
