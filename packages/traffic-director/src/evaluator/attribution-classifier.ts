import crypto from 'crypto';
import { ExtractedSignals } from '../types';

export interface AttributionSummary {
  referrerDomain: string;
  trafficChannel: string;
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
    const ttclid = getParamCaseInsensitive(q, ['ttclid']);
    const msclkid = getParamCaseInsensitive(q, ['msclkid']);
    const liFatId = getParamCaseInsensitive(q, ['li_fat_id']);
    const twclid = getParamCaseInsensitive(q, ['twclid']);
    const scid = getParamCaseInsensitive(q, ['scid', 'sccid']);

    let clickId: string | null = null;
    let clickIdType: string | null = null;
    if (fbclid) {
      clickId = fbclid;
      clickIdType = 'fbclid';
    } else if (gclid) {
      clickId = gclid;
      clickIdType = 'gclid';
    } else if (wbraid) {
      clickId = wbraid;
      clickIdType = 'wbraid';
    } else if (gbraid) {
      clickId = gbraid;
      clickIdType = 'gbraid';
    } else if (ttclid) {
      clickId = ttclid;
      clickIdType = 'ttclid';
    } else if (msclkid) {
      clickId = msclkid;
      clickIdType = 'msclkid';
    } else if (liFatId) {
      clickId = liFatId;
      clickIdType = 'li_fat_id';
    } else if (twclid) {
      clickId = twclid;
      clickIdType = 'twclid';
    } else if (scid) {
      clickId = scid;
      clickIdType = 'scid';
    }

    const utmSource = getParamCaseInsensitive(q, ['utm_source', 'source']);
    const utmMedium = getParamCaseInsensitive(q, ['utm_medium', 'medium']);
    const utmCampaign = getParamCaseInsensitive(q, ['utm_campaign', 'campaign']);
    const utmContent = getParamCaseInsensitive(q, ['utm_content', 'content']);
    const utmTerm = getParamCaseInsensitive(q, ['utm_term', 'term']);
    const utmId = getParamCaseInsensitive(q, ['utm_id', 'campaign_id']);

    const adId = getParamCaseInsensitive(q, ['ad_id', 'fb_ad_id', 'hsa_ad', 'adid', 'sub1']);
    const adsetId = getParamCaseInsensitive(q, ['adset_id', 'adgroup_id', 'hsa_grp', 'adsetid', 'sub2']);
    const campaignId = getParamCaseInsensitive(q, ['campaign_id', 'hsa_cam', 'campaignid', 'sub3']);

    const srcLower = (utmSource || '').toLowerCase();
    const browserLower = (signals.browser || '').toLowerCase();

    let trafficChannel = 'Direct / Dark Social';
    if (
      refLower.includes('instagram.com') ||
      srcLower === 'ig' ||
      srcLower.includes('instagram') ||
      browserLower.includes('instagram')
    ) {
      trafficChannel = 'Instagram';
    } else if (
      clickIdType === 'fbclid' ||
      refLower.includes('facebook.com') ||
      refLower.includes('fb.com') ||
      srcLower === 'fb' ||
      srcLower.includes('facebook') ||
      srcLower.includes('meta') ||
      browserLower.includes('facebook')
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
      browserLower.includes('tiktok')
    ) {
      trafficChannel = 'TikTok Ads';
    } else if (/^(google|bing|duckduckgo|search\.yahoo|yandex|baidu)\./i.test(refLower)) {
      trafficChannel = 'Organic Search';
    } else if (
      (signals.isBot || signals.isSpyService || signals.networkType === 'datacenter') &&
      referrerDomain === 'Direct' &&
      !clickId
    ) {
      trafficChannel = 'Bot / Automated Probe';
    } else if (referrerDomain !== 'Direct' || utmSource) {
      trafficChannel = 'Referral';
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
