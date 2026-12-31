import crypto from 'crypto';
import { ExtractedSignals } from '../types';
import { AD_NETWORK_CATALOG } from '../catalogs/ad-networks';

export interface AttributionSummary {
  referrerDomain: string;
  trafficChannel: string;
  adNetwork: string;
  clickId: string | null;
  clickIdType: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  utmId: string | null;
  adId: string | null;
  adsetId: string | null;
  campaignId: string | null;
  queryParamsJson: Record<string, string> | null;
}

function cleanStr(val: unknown, maxLen = 200): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function getParamCaseInsensitive(params: Record<string, any>, keys: string[]): string | null {
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      lowerMap.set(k.toLowerCase(), String(v).trim());
    }
  }
  for (const key of keys) {
    const found = lowerMap.get(key.toLowerCase());
    if (found) return found.slice(0, 200);
  }
  return null;
}

function matchedNetworkName(trafficChannel: string, clickIdType: string | null): string {
  if (clickIdType) {
    const byParam = AD_NETWORK_CATALOG.find((net) =>
      net.clickIdParams.some((p) => p.toLowerCase() === clickIdType.toLowerCase())
    );
    if (byParam) return byParam.label;
  }
  const byChannel = AD_NETWORK_CATALOG.find(
    (net) => net.channelName.toLowerCase() === (trafficChannel || '').toLowerCase()
  );
  return byChannel?.label || trafficChannel || 'Direct';
}

export class AttributionClassifier {
  static extractReferrerDomain(referrer?: string): string {
    if (!referrer || !referrer.trim()) return 'Direct';
    try {
      const parsed = new URL(referrer.startsWith('http') ? referrer : `https://${referrer}`);
      return parsed.hostname.replace(/^www\./i, '').toLowerCase() || 'Direct';
    } catch {
      return 'Direct';
    }
  }

  static classifySource(signals: ExtractedSignals): AttributionSummary {
    const q = signals.queryParams || {};
    const referrerDomain = this.extractReferrerDomain(signals.referrer);
    const refLower = referrerDomain.toLowerCase();

    const fbclid = getParamCaseInsensitive(q, ['fbclid']);
    const gclid = getParamCaseInsensitive(q, ['gclid']);
    const wbraid = getParamCaseInsensitive(q, ['wbraid']);
    const gbraid = getParamCaseInsensitive(q, ['gbraid']);
    const dclid = getParamCaseInsensitive(q, ['dclid']);
    const ttclid = getParamCaseInsensitive(q, ['ttclid']);
    const msclkid = getParamCaseInsensitive(q, ['msclkid']);
    const liFatId = getParamCaseInsensitive(q, ['li_fat_id']);
    const twclid = getParamCaseInsensitive(q, ['twclid']);
    const scid = getParamCaseInsensitive(q, ['scid', 'sccid']);
    const epik = getParamCaseInsensitive(q, ['epik']);
    const rdtCid = getParamCaseInsensitive(q, ['rdt_cid']);
    const tblci = getParamCaseInsensitive(q, ['tblci']);
    const obClickId = getParamCaseInsensitive(q, ['ob_click_id', 'oborigurl', 'dicbo']);
    const mgclid = getParamCaseInsensitive(q, ['mgclid', 'cluid']);
    const yclid = getParamCaseInsensitive(q, ['yclid']);
    const qclid = getParamCaseInsensitive(q, ['qclid']);
    const tgWebAppStartParam = getParamCaseInsensitive(q, ['tgWebAppStartParam']);
    const asaClickId = getParamCaseInsensitive(q, ['asa_click_id']);
    const vmcid = getParamCaseInsensitive(q, ['vmcid']);
    const bdVid = getParamCaseInsensitive(q, ['bd_vid']);
    const naverClick = getParamCaseInsensitive(q, ['n_click', 'NaPm']);
    const rcUuid = getParamCaseInsensitive(q, ['rc_uuid']);
    const ntvA = getParamCaseInsensitive(q, ['ntv_a']);
    const aaxCid = getParamCaseInsensitive(q, ['aax_cid']);
    const ttdTdid = getParamCaseInsensitive(q, ['ttd_tdid']);
    const ctoBundle = getParamCaseInsensitive(q, ['cto_bundle']);
    const alClickId = getParamCaseInsensitive(q, ['al_click_id']);
    const unityClickId = getParamCaseInsensitive(q, ['unity_click_id']);
    const isClickId = getParamCaseInsensitive(q, ['is_click_id']);
    const propellerClickId = getParamCaseInsensitive(q, ['propeller_click_id']);
    const exoClickId = getParamCaseInsensitive(q, ['exo_click_id']);
    const emailClickId = getParamCaseInsensitive(q, ['mc_cid', 'klaviyo_id']);
    const s2sClickId = getParamCaseInsensitive(q, ['click_id', 'clickid', 'subid', 'aff_click_id', 'cid']);

    const CLICK_ID_CHECKS: Array<[string | null, string]> = [
      [fbclid, 'fbclid'],
      [gclid, 'gclid'],
      [wbraid, 'wbraid'],
      [gbraid, 'gbraid'],
      [dclid, 'dclid'],
      [ttclid, 'ttclid'],
      [msclkid, 'msclkid'],
      [liFatId, 'li_fat_id'],
      [twclid, 'twclid'],
      [scid, 'scid'],
      [epik, 'epik'],
      [rdtCid, 'rdt_cid'],
      [qclid, 'qclid'],
      [tgWebAppStartParam, 'tgWebAppStartParam'],
      [asaClickId, 'asa_click_id'],
      [tblci, 'tblci'],
      [obClickId, 'ob_click_id'],
      [mgclid, 'mgclid'],
      [vmcid, 'vmcid'],
      [rcUuid, 'rc_uuid'],
      [ntvA, 'ntv_a'],
      [yclid, 'yclid'],
      [bdVid, 'bd_vid'],
      [naverClick, 'n_click'],
      [aaxCid, 'aax_cid'],
      [ttdTdid, 'ttd_tdid'],
      [ctoBundle, 'cto_bundle'],
      [alClickId, 'al_click_id'],
      [unityClickId, 'unity_click_id'],
      [isClickId, 'is_click_id'],
      [propellerClickId, 'propeller_click_id'],
      [exoClickId, 'exo_click_id'],
      [emailClickId, 'mc_cid'],
      [s2sClickId, 'click_id'],
    ];

    let clickId: string | null = null;
    let clickIdType: string | null = null;
    for (const [val, typeName] of CLICK_ID_CHECKS) {
      if (val) {
        clickId = val;
        clickIdType = typeName;
        break;
      }
    }

    const utmSource = getParamCaseInsensitive(q, ['utm_source', 'source']);
    const utmMedium = getParamCaseInsensitive(q, ['utm_medium', 'medium']);
    const utmCampaign = getParamCaseInsensitive(q, ['utm_campaign', 'campaign']);
    const utmContent = getParamCaseInsensitive(q, ['utm_content', 'content']);
    const utmTerm = getParamCaseInsensitive(q, ['utm_term', 'term']);
    const utmId = getParamCaseInsensitive(q, ['utm_id']);

    const adId = getParamCaseInsensitive(q, ['ad_id', 'fb_ad_id', 'hsa_ad', 'adid', 'sub1']);
    const adsetId = getParamCaseInsensitive(q, ['adset_id', 'adgroup_id', 'hsa_grp', 'adsetid', 'sub2']);
    const campaignId = getParamCaseInsensitive(q, ['campaign_id', 'hsa_cam', 'campaignid', 'sub3']);

    const srcLower = (utmSource || '').toLowerCase();
    const browserLower = (signals.browser || '').toLowerCase();
    const isAutomatedTraffic = Boolean(
      signals.isBot ||
      signals.isSpyService ||
      signals.isEmulated ||
      signals.isTor ||
      signals.networkType === 'datacenter'
    );

    let trafficChannel = referrerDomain === 'Direct' && !clickId && !utmSource ? 'Direct' : 'Unknown';

    if (isAutomatedTraffic && !clickId && !utmSource) {
      // Never attribute unverified bots/datacenter scrapers spoofing Facebook/Instagram User-Agents
      // or probing random referrers to paid Meta Ads / Instagram campaigns.
      trafficChannel = 'Bot / Automated Probe';
    } else if (
      refLower.includes('instagram.com') ||
      srcLower === 'ig' ||
      srcLower.includes('instagram') ||
      (!isAutomatedTraffic && browserLower.includes('instagram'))
    ) {
      trafficChannel = 'Instagram';
    } else if (
      clickIdType === 'fbclid' ||
      refLower.includes('facebook.com') ||
      refLower.includes('fb.com') ||
      srcLower === 'fb' ||
      srcLower.includes('facebook') ||
      srcLower.includes('meta') ||
      (!isAutomatedTraffic && browserLower.includes('facebook'))
    ) {
      trafficChannel = 'Meta Ads';
    } else if (
      clickIdType === 'gclid' ||
      clickIdType === 'wbraid' ||
      clickIdType === 'gbraid' ||
      refLower.includes('doubleclick.net') ||
      refLower.includes('googleadservices.com') ||
      srcLower === 'google' ||
      srcLower.includes('adwords')
    ) {
      trafficChannel = 'Google Ads';
    } else if (
      clickIdType === 'ttclid' ||
      refLower.includes('tiktok.com') ||
      srcLower.includes('tiktok') ||
      (!isAutomatedTraffic && browserLower.includes('tiktok'))
    ) {
      trafficChannel = 'TikTok Ads';
    } else {
      const matchedNetwork = AD_NETWORK_CATALOG.find((net) => {
        if (net.id === 'other' || net.id === 'organic_seo' || net.id === 'meta_ads' || net.id === 'instagram_ads' || net.id === 'google_ads' || net.id === 'tiktok_ads') {
          return false;
        }
        if (clickIdType && net.clickIdParams.some((p) => p.toLowerCase() === clickIdType?.toLowerCase())) {
          return true;
        }
        if (!isAutomatedTraffic && net.referrerDomains.some((dom) => refLower === dom || refLower.endsWith(`.${dom}`))) {
          return true;
        }
        if (!isAutomatedTraffic && net.browserHints?.some((hint) => browserLower.includes(hint))) {
          return true;
        }
        if (srcLower && (srcLower === net.id || srcLower === net.utmSourceDefault.toLowerCase())) {
          return true;
        }
        return false;
      });
      if (matchedNetwork) {
        trafficChannel = matchedNetwork.channelName;
      } else if (/^(google|bing|duckduckgo|search\.yahoo|yandex|baidu)\./i.test(refLower)) {
        trafficChannel = 'Organic Search';
      } else if (isAutomatedTraffic) {
        trafficChannel = 'Bot / Automated Probe';
      } else if (referrerDomain !== 'Direct' || utmSource) {
        trafficChannel = 'Referral';
      }
    }

    // Sanitized queryParams snapshot capped <= 2KB
    let queryParamsJson: Record<string, string> | null = null;
    const entries = Object.entries(q);
    if (entries.length > 0) {
      const compact: Record<string, string> = {};
      let approxBytes = 2;
      for (const [k, v] of entries) {
        if (k.startsWith('_td')) continue;
        const valStr = cleanStr(String(v ?? ''), 160);
        if (!valStr) continue;
        const nextBytes = k.length + valStr.length + 6;
        if (approxBytes + nextBytes > 1900) break;
        compact[k] = valStr;
        approxBytes += nextBytes;
      }
      if (Object.keys(compact).length > 0) {
        queryParamsJson = compact;
      }
    }

    return {
      referrerDomain,
      trafficChannel,
      adNetwork: matchedNetworkName(trafficChannel, clickIdType),
      clickId,
      clickIdType,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      utmId,
      adId,
      adsetId,
      campaignId,
      queryParamsJson,
    };
  }

  static computeVisitorHash(linkId: string, ipAddress?: string, userAgent?: string): string {
    const uaFamily = (userAgent || '').split(/\s+/).slice(0, 3).join(' ').toLowerCase();
    const raw = `${linkId}|${(ipAddress || '').trim()}|${uaFamily}`;
    return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
  }

  static computeFraudScore(signals: ExtractedSignals, isHighBurstRepeat = false): number {
    let score = 0;
    if (signals.isWebdriver) score += 50;
    if (signals.isBot) score += 45;
    if (signals.isTor) score += 45;
    if (signals.isSpyService) score += 45;
    if (signals.networkType === 'datacenter') score += 40;
    if (signals.isEmulated) score += 35;
    if (signals.isVpn && !signals.isTor) score += 25;
    if (signals.hasTimezoneDelta) score += 20;
    if (signals.deviceType === 'mobile' && signals.touchPoints === 0) score += 25;
    if (isHighBurstRepeat) score += 15;

    const q = signals.queryParams || {};
    if (q.fbclid || q.gclid || q.ttclid || q.wbraid || q.gbraid) {
      score -= 10;
    }

    return Math.max(0, Math.min(100, score));
  }
}
