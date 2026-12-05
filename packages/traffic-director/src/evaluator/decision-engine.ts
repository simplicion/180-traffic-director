import { EvaluationResult, ExtractedSignals, RuleCondition, TrafficActionType } from '../types';
import { ThreatIntelligenceService, isIpInCidr } from '../services/threat-intelligence.service';
import { AttributionClassifier } from './attribution-classifier';

export interface EvaluatableRule {
  id: string;
  name: string;
  priority: number;
  isActive: boolean;
  destinationUrl: string;
  actionType: string;
  conditions: any; // RuleCondition[] or stringified JSON
  weight?: number;
  expiresAt?: Date | string | null;
}

export interface EvaluatableLink {
  id: string;
  fallbackUrl: string;
  isActive: boolean;
  reviewMode?: boolean;
  safePageHtml?: string | null;
  warmupUntil?: Date | string | null;
  rampUpEnabled?: boolean;
  rampUpDurationHours?: number;
  datacenterBlocked?: boolean;
  blockSpyServices?: boolean;
  blockVpn?: boolean;
  safePageProxyMode?: boolean;
  threatFeeds?: any;
  customThreatList?: any;
  createdAt?: Date | string | null;
  rules: EvaluatableRule[];
}

function ensureAbsoluteUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export class DecisionEngine {
  static evaluate(link: EvaluatableLink, signals: ExtractedSignals): EvaluationResult {
    const startTime = performance.now();
    const fallbackAction = link.safePageProxyMode === true ? 'proxy_safe_page' : 'redirect_302';
    const safeFallbackUrl = ensureAbsoluteUrl(link.fallbackUrl);

    if (!link.isActive) {
      const elapsed = Math.round(performance.now() - startTime);
      return {
        matchedRuleId: null,
        matchedRuleName: null,
        destinationUrl: safeFallbackUrl,
        actionType: fallbackAction,
        isFallback: true,
        evaluationLatencyMs: elapsed,
        signals
      };
    }

    const now = Date.now();

    // 0. Enterprise Custom IP Whitelist Priority Bypass:
    // Explicitly whitelisted IPs / CIDRs (action: 'allow') bypass Warmup, Review Lock,
    // Datacenter/VPN/Spy firewalls, and tracking conditions (e.g. fbclid) and route
    // straight to the primary active target rule for instant QA/operator verification.
    const earlyThreatCheck = ThreatIntelligenceService.checkThreat(
      signals,
      (link as any).threatFeeds,
      (link as any).customThreatList
    );
    if (earlyThreatCheck.isWhitelisted) {
      const sortedRules = [...link.rules]
        .filter((r) => r.isActive && (!r.expiresAt || new Date(r.expiresAt).getTime() > now))
        .sort((a, b) => a.priority - b.priority);
      const primaryRule = sortedRules[0];
      if (primaryRule) {
        const elapsed = Math.round(performance.now() - startTime);
        return {
          matchedRuleId: primaryRule.id,
          matchedRuleName: earlyThreatCheck.reason || `IP Whitelist Bypass -> ${primaryRule.name}`,
          destinationUrl: ensureAbsoluteUrl(primaryRule.destinationUrl),
          actionType: (primaryRule.actionType as TrafficActionType) || 'redirect_302',
          isFallback: false,
          evaluationLatencyMs: elapsed,
          signals,
        };
      }
    }

    // 1. Temporal Warmup Check (Serve 100% clean fallback during ad QA review window)
    if (link.warmupUntil) {
      const warmupTime = new Date(link.warmupUntil).getTime();
      if (now < warmupTime) {
        const elapsed = Math.round(performance.now() - startTime);
        return {
          matchedRuleId: null,
          matchedRuleName: 'Temporal Warmup Safe Mode',
          destinationUrl: safeFallbackUrl,
          actionType: fallbackAction,
          isFallback: true,
          warmupBlocked: true,
          evaluationLatencyMs: elapsed,
          signals
        };
      }
    }

    // 1b. 1-Click Ad Review Lock: force all non-whitelisted traffic to the Safe Page
    if (link.reviewMode) {
      const elapsed = Math.round(performance.now() - startTime);
      return {
        matchedRuleId: null,
        matchedRuleName: 'Ad Review Lock (Safe Mode)',
        destinationUrl: safeFallbackUrl,
        actionType: fallbackAction,
        isFallback: true,
        threatBlocked: false,
        threatReason: 'Ad Review Lock active (only whitelisted operator IPs see target)',
        evaluationLatencyMs: elapsed,
        signals,
      };
    }

    // 2. 1-Click Datacenter ASN Firewall (Respects explicit Threat Feed exemptions e.g. Google Search Safe)
    if (link.datacenterBlocked && signals.networkType === 'datacenter') {
      const linkFeeds = (link as any).threatFeeds as Record<string, boolean> | undefined;
      const exemptMeta = signals.asnOrg === 'META' && linkFeeds?.meta_reviewers === false;
      const exemptGoogle = signals.asnOrg === 'GOOGLE_CLOUD' && linkFeeds?.google_compliance === false;
      const exemptTiktok = signals.asnOrg === 'BYTEDANCE' && linkFeeds?.tiktok_qa === false;
      const exemptGenericCloud = !['META', 'GOOGLE_CLOUD', 'BYTEDANCE'].includes(signals.asnOrg || '') && linkFeeds?.cloud_datacenters === false;

      if (!exemptMeta && !exemptGoogle && !exemptTiktok && !exemptGenericCloud) {
        const elapsed = Math.round(performance.now() - startTime);
        return {
          matchedRuleId: null,
          matchedRuleName: 'Datacenter ASN Firewall Drop',
          destinationUrl: safeFallbackUrl,
          actionType: fallbackAction,
          isFallback: true,
          datacenterBlocked: true,
          evaluationLatencyMs: elapsed,
          signals
        };
      }
    }

    // 3. 1-Click Spy Service Firewall (Instantly drop AdPlexity, SpyOver, Anstrex, Dropispy, etc.)
    if (link.blockSpyServices && signals.isSpyService) {
      const elapsed = Math.round(performance.now() - startTime);
      return {
        matchedRuleId: null,
        matchedRuleName: `Spy Service Block (${signals.spyServiceName || 'Ad Intelligence'})`,
        destinationUrl: safeFallbackUrl,
        actionType: fallbackAction,
        isFallback: true,
        evaluationLatencyMs: elapsed,
        signals
      };
    }

    // 4. 1-Click VPN / Proxy / Tor Firewall
    if (link.blockVpn && (signals.isVpn || signals.isTor)) {
      const elapsed = Math.round(performance.now() - startTime);
      return {
        matchedRuleId: null,
        matchedRuleName: `VPN / Proxy Firewall (${signals.vpnReason || 'VPN Detected'})`,
        destinationUrl: safeFallbackUrl,
        actionType: fallbackAction,
        isFallback: true,
        evaluationLatencyMs: elapsed,
        signals
      };
    }

    // 5. Per-Link Threat Intelligence & Cloaking Check (Meta Dublin QA, Google Policy Scanners, TikTok QA, Tor, Datacenters, Custom Blacklists)
    const threatCheck = ThreatIntelligenceService.checkThreat(
      signals,
      (link as any).threatFeeds as Record<string, boolean> | undefined,
      (link as any).customThreatList as any[] | undefined
    );
    if (threatCheck.isThreat) {
      const elapsed = Math.round(performance.now() - startTime);
      return {
        matchedRuleId: null,
        matchedRuleName: `Global Threat Defense (${threatCheck.matchedFeed || 'Blacklisted Threat'})`,
        destinationUrl: safeFallbackUrl,
        actionType: fallbackAction,
        isFallback: true,
        evaluationLatencyMs: elapsed,
        signals
      };
    }

    // 6. Stealth Traffic Ramp-Up Weight Calculation
    let rampFactor = 1.0;
    if (link.rampUpEnabled) {
      const rampStartTime = link.warmupUntil 
        ? new Date(link.warmupUntil).getTime() 
        : (link.createdAt ? new Date(link.createdAt).getTime() : now);
      
      const rampDurationHours = Math.max(1, link.rampUpDurationHours || 24);
      const rampDurationMs = rampDurationHours * 3600 * 1000;
      const timeSinceRampStart = now - rampStartTime;

      if (timeSinceRampStart >= 0 && timeSinceRampStart < rampDurationMs) {
        // Linear scale 10% -> 100% over the duration window
        rampFactor = 0.10 + (0.90 * (timeSinceRampStart / rampDurationMs));
        const roll = Math.random();
        if (roll > rampFactor) {
          const elapsed = Math.round(performance.now() - startTime);
          return {
            matchedRuleId: null,
            matchedRuleName: `Stealth Ramp-Up (${Math.round(rampFactor * 100)}%)`,
            destinationUrl: safeFallbackUrl,
            actionType: fallbackAction,
            isFallback: true,
            rampUpApplied: true,
            evaluationLatencyMs: elapsed,
            signals
          };
        }
      }
    }

    // Sort active rules by priority ascending (0 = highest priority)
    const activeRules = [...(link.rules || [])]
      .filter(r => r.isActive)
      .sort((a, b) => a.priority - b.priority);

    for (const rule of activeRules) {
      let conditions: RuleCondition[] = [];
      try {
        conditions = typeof rule.conditions === 'string' ? JSON.parse(rule.conditions) : (rule.conditions || []);
      } catch (e) {
        conditions = [];
      }

      // Check if ALL conditions match (AND logic)
      const allMatched = conditions.length === 0 || conditions.every(cond => this.evaluateCondition(cond, signals, link));

      if (allMatched) {
        // Weighted check if weight is specified (< 100)
        if (rule.weight !== undefined && rule.weight < 100) {
          const rand = Math.floor(Math.random() * 100) + 1;
          if (rand > rule.weight) {
            continue; // Skip this rule this time, let next rule or fallback handle
          }
        }

        const elapsed = Math.round(performance.now() - startTime);
        const rawAction = (rule.actionType as any) || (rule as any).action || 'redirect_302';
        return {
          matchedRuleId: rule.id,
          matchedRuleName: rule.name,
          destinationUrl: ensureAbsoluteUrl(rule.destinationUrl || (rule as any).targetUrl),
          actionType: String(rawAction).toLowerCase().trim() as TrafficActionType,
          isFallback: false,
          evaluationLatencyMs: elapsed,
          signals
        };
      }
    }

    // No rule matched -> Fallback
    const elapsed = Math.round(performance.now() - startTime);
    return {
      matchedRuleId: null,
      matchedRuleName: null,
      destinationUrl: safeFallbackUrl,
      actionType: String(fallbackAction).toLowerCase().trim() as TrafficActionType,
      isFallback: true,
      evaluationLatencyMs: elapsed,
      signals
    };
  }

  static evaluateCondition(cond: RuleCondition, signals: ExtractedSignals, link?: any): boolean {
    let actualValue: any;

    switch (cond.type) {
      case 'geo_country':
        actualValue = signals.country;
        break;
      case 'geo_postal_code':
        actualValue = signals.postalCode;
        break;
      case 'geo_region':
        actualValue = signals.region;
        break;
      case 'geo_city':
        actualValue = signals.city;
        break;
      case 'geo_timezone':
        actualValue = signals.timezone;
        break;
      case 'device_type':
        actualValue = signals.deviceType;
        break;
      case 'os':
        actualValue = signals.os;
        break;
      case 'browser':
        actualValue = signals.browser;
        break;
      case 'bot_status':
        actualValue = signals.isBot ? 'bot' : 'human';
        break;
      case 'network_type':
        actualValue = signals.networkType;
        break;
      case 'asn_provider': {
        const candidates = [
          signals.asnOrg,
          signals.asn,
          signals.asn ? `AS${signals.asn}` : undefined
        ].filter((v): v is string => Boolean(v && v.trim()));
        if (candidates.length === 0) return this.compare('', cond.operator, cond.value);
        const isNeg = cond.operator === 'not_equals' || cond.operator === 'not_in' || cond.operator === 'not_contains';
        if (isNeg) {
          const posOp = cond.operator === 'not_equals' ? 'equals' : (cond.operator === 'not_in' ? 'in' : 'contains');
          return !candidates.some(c => this.compare(c, posOp, cond.value));
        }
        return candidates.some(c => this.compare(c, cond.operator, cond.value));
      }
      case 'isp_provider':
        actualValue = signals.isp || signals.asnOrg || '';
        break;
      case 'spy_service': {
        const isSpy = Boolean(signals.isSpyService);
        const exp = String(cond.value || '').toLowerCase().trim();
        if (exp === 'false' || exp === 'clean' || exp === 'no' || exp === '0') {
          return cond.operator === 'equals' ? !isSpy : isSpy;
        }
        if (exp === 'true' || exp === 'detected' || exp === 'spy_detected' || exp === 'yes' || exp === '1') {
          return cond.operator === 'equals' ? isSpy : !isSpy;
        }
        actualValue = signals.spyServiceName || (isSpy ? 'spy_detected' : 'clean');
        break;
      }
      case 'vpn_status': {
        const isVpnOrTor = Boolean(signals.isVpn || signals.isTor);
        const exp = String(cond.value || '').toLowerCase().trim();
        if (exp === 'false' || exp === 'clean' || exp === 'no' || exp === 'residential') {
          return cond.operator === 'equals' ? !isVpnOrTor : isVpnOrTor;
        }
        if (exp === 'true' || exp === 'vpn' || exp === 'detected' || exp === 'yes') {
          return cond.operator === 'equals' ? isVpnOrTor : !isVpnOrTor;
        }
        if (exp === 'tor') {
          return cond.operator === 'equals' ? Boolean(signals.isTor) : !signals.isTor;
        }
        actualValue = signals.isTor ? 'tor' : (signals.isVpn ? 'vpn' : 'clean');
        break;
      }
      case 'timezone_delta': {
        const hasDelta = Boolean(signals.hasTimezoneDelta);
        const exp = String(cond.value || '').toLowerCase().trim();
        if (exp === 'false' || exp === 'match' || exp === 'clean' || exp === 'no') {
          return cond.operator === 'equals' ? !hasDelta : hasDelta;
        }
        if (exp === 'true' || exp === 'mismatch' || exp === 'delta' || exp === 'yes') {
          return cond.operator === 'equals' ? hasDelta : !hasDelta;
        }
        actualValue = hasDelta ? 'mismatch' : 'match';
        break;
      }
      case 'threat_list': {
        const threatCheck = ThreatIntelligenceService.checkThreat(
          signals,
          link?.threatFeeds,
          link?.customThreatList
        );
        const isThreat = Boolean(threatCheck.isThreat || signals.isBot || signals.isSpyService || signals.isTor || signals.networkType === 'datacenter');
        const exp = String(cond.value || '').toLowerCase().trim();
        if (exp === 'clean' || exp === 'false' || exp === 'safe') {
          return cond.operator === 'equals' ? !isThreat : isThreat;
        }
        if (exp === 'threat' || exp === 'threat_detected' || exp === 'true' || exp === 'blocked') {
          return cond.operator === 'equals' ? isThreat : !isThreat;
        }
        actualValue = isThreat ? 'threat_detected' : 'clean';
        break;
      }
      case 'touch_support':
        actualValue = signals.touchPoints !== undefined ? signals.touchPoints > 0 : (signals.deviceType === 'mobile');
        break;
      case 'gpu_renderer':
        actualValue = signals.gpuRenderer || 'hardware_gpu';
        break;
      case 'battery_valid':
        actualValue = signals.batteryLevel !== undefined ? signals.batteryLevel < 1.0 : true;
        break;
      case 'language':
        actualValue = signals.language;
        break;
      case 'referrer':
        actualValue = signals.referrer;
        break;
      case 'sec_ch_ua':
        actualValue = signals.headers['sec-ch-ua'] || signals.headers['sec-ch-ua-mobile'] || '';
        break;
      case 'ip_address': {
        const ip = (signals.ipAddress || '').trim();
        const exp = String(cond.value || '').trim();
        if (exp.includes('/') && (cond.operator === 'equals' || cond.operator === 'not_equals' || cond.operator === 'in' || cond.operator === 'not_in')) {
          const items = exp.split(',').map(x => x.trim()).filter(Boolean);
          const matched = items.some(cidr => isIpInCidr(ip, cidr));
          return (cond.operator === 'not_equals' || cond.operator === 'not_in') ? !matched : matched;
        }
        actualValue = ip;
        break;
      }
      case 'header': {
        if (!cond.key) return false;
        const rawHdr = signals.headers[cond.key.toLowerCase()];
        actualValue = Array.isArray(rawHdr) ? rawHdr.join(',') : rawHdr;
        break;
      }
      case 'query_param': {
        if (!cond.key) return false;
        const targetKey = cond.key.toLowerCase();
        const qEntry = Object.entries(signals.queryParams || {}).find(([k]) => k.toLowerCase() === targetKey);
        actualValue = qEntry ? qEntry[1] : undefined;
        break;
      }
      case 'time_range': {
        const matched = this.evaluateTimeRange(String(cond.value || ''), signals.timestamp || new Date());
        if (cond.operator === 'not_equals' || cond.operator === 'not_in') return !matched;
        return matched;
      }
      case 'traffic_channel':
        actualValue = AttributionClassifier.classifySource(signals).trafficChannel;
        break;
      case 'referrer_domain':
        actualValue = AttributionClassifier.classifySource(signals).referrerDomain;
        break;
      case 'utm_source':
        actualValue = AttributionClassifier.classifySource(signals).utmSource || '';
        break;
      case 'utm_campaign':
        actualValue = AttributionClassifier.classifySource(signals).utmCampaign || '';
        break;
      case 'click_id': {
        const attr = AttributionClassifier.classifySource(signals);
        const exp = String(cond.value || '').toLowerCase().trim();
        if (exp === 'any' || exp === 'present' || exp === 'true') {
          const hasClickId = Boolean(attr.clickId);
          return (cond.operator === 'not_equals' || cond.operator === 'not_in' || cond.operator === 'not_exists') ? !hasClickId : hasClickId;
        }
        actualValue = attr.clickIdType || '';
        break;
      }
      case 'fraud_score':
        actualValue = AttributionClassifier.computeFraudScore(signals, false);
        break;
      case 'sec_fetch_site':
        actualValue = signals.secFetchSite || (signals.headers['sec-fetch-site'] as string) || '';
        break;
      default:
        return false;
    }

    return this.compare(actualValue, cond.operator, cond.value);
  }

  private static evaluateTimeRange(spec: string, nowDate: Date): boolean {
    const rawInput = (spec || '').trim();
    if (!rawInput) return true;

    const namedAliases: Record<string, string> = {
      weekend: 'Sat-Sun',
      weekday: 'Mon-Fri',
      morning: '06:00-12:00',
      afternoon: '12:00-18:00',
      evening: '18:00-23:59',
      night: '00:00-06:00',
    };
    const raw = namedAliases[rawInput.toLowerCase()] || rawInput;

    const parts = raw.split(/\s+/).filter(Boolean);
    let dayPart = '';
    let timePart = '';
    let tzPart = 'UTC';

    for (const part of parts) {
      if (/^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(part)) {
        timePart = part;
      } else if (part.includes('/')) {
        tzPart = part;
      } else if (/^(sun|mon|tue|wed|thu|fri|sat)/i.test(part)) {
        dayPart = part;
      }
    }

    let dow = nowDate.getUTCDay();
    let minutesOfDay = nowDate.getUTCHours() * 60 + nowDate.getUTCMinutes();

    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: tzPart,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const formatted = formatter.formatToParts(nowDate);
      const wk = formatted.find(p => p.type === 'weekday')?.value?.toLowerCase() || '';
      const hr = parseInt(formatted.find(p => p.type === 'hour')?.value || '0', 10) % 24;
      const mn = parseInt(formatted.find(p => p.type === 'minute')?.value || '0', 10);
      const dayIdxMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
      if (dayIdxMap[wk] !== undefined) dow = dayIdxMap[wk];
      minutesOfDay = hr * 60 + mn;
    } catch {
      // Fallback to UTC if invalid timezone
    }

    if (dayPart) {
      const dayIdxMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
      const allowedDays = new Set<number>();
      for (const token of dayPart.toLowerCase().split(',')) {
        if (token.includes('-')) {
          const [d1, d2] = token.split('-').map(x => dayIdxMap[x.slice(0, 3)]);
          if (d1 !== undefined && d2 !== undefined) {
            let cur = d1;
            for (let guard = 0; guard < 7; guard++) {
              allowedDays.add(cur);
              if (cur === d2) break;
              cur = (cur + 1) % 7;
            }
          }
        } else {
          const idx = dayIdxMap[token.slice(0, 3)];
          if (idx !== undefined) allowedDays.add(idx);
        }
      }
      if (allowedDays.size > 0 && !allowedDays.has(dow)) {
        return false;
      }
    }

    if (timePart) {
      const [startStr, endStr] = timePart.split('-');
      const [sh, sm] = startStr.split(':').map(Number);
      const [eh, em] = endStr.split(':').map(Number);
      const startMin = sh * 60 + sm;
      const endMin = eh * 60 + em;
      if (startMin <= endMin) {
        if (minutesOfDay < startMin || minutesOfDay > endMin) return false;
      } else {
        // Overnight window e.g. 22:00-06:00
        if (minutesOfDay < startMin && minutesOfDay > endMin) return false;
      }
    }

    return true;
  }

  private static compare(actual: any, operator: string, expected: any): boolean {
    const normalize = (val: any): string => {
      if (val === undefined || val === null) return '';
      if (typeof val === 'boolean') return val ? 'true' : 'false';
      const str = String(val).toLowerCase().trim();
      if (str === 'yes' || str === '1') return 'true';
      if (str === 'no' || str === '0') return 'false';
      return str;
    };

    const actStr = normalize(actual);
    const expStr = normalize(expected);

    switch (operator) {
      case 'equals': {
        if (expStr.includes(',')) {
          const list = expStr.split(',').map(x => normalize(x));
          return list.includes(actStr);
        }
        return actStr === expStr;
      }
      case 'not_equals': {
        if (expStr.includes(',')) {
          const list = expStr.split(',').map(x => normalize(x));
          return !list.includes(actStr);
        }
        return actStr !== expStr;
      }
      case 'starts_with':
        return actStr.startsWith(expStr.replace(/\*$/, ''));
      case 'contains':
        return actStr.includes(expStr);
      case 'not_contains':
        return !actStr.includes(expStr);
      case 'in': {
        const list = Array.isArray(expected) 
          ? expected.map(x => normalize(x))
          : expStr.split(',').map(x => normalize(x));
        const actNum = parseFloat(actStr);
        return list.some(item => {
          if (item.endsWith('*')) {
            return actStr.startsWith(item.replace(/\*$/, ''));
          }
          if (/^\d+-\d+$/.test(item) && !Number.isNaN(actNum)) {
            const [lo, hi] = item.split('-').map(Number);
            return actNum >= lo && actNum <= hi;
          }
          return item === actStr;
        });
      }
      case 'not_in': {
        const list = Array.isArray(expected) 
          ? expected.map(x => normalize(x))
          : expStr.split(',').map(x => normalize(x));
        const actNum = parseFloat(actStr);
        return !list.some(item => {
          if (item.endsWith('*')) {
            return actStr.startsWith(item.replace(/\*$/, ''));
          }
          if (/^\d+-\d+$/.test(item) && !Number.isNaN(actNum)) {
            const [lo, hi] = item.split('-').map(Number);
            return actNum >= lo && actNum <= hi;
          }
          return item === actStr;
        });
      }
      case 'greater_than': {
        const a = typeof actual === 'number' ? actual : parseFloat(String(actual ?? '').trim());
        const b = typeof expected === 'number' ? expected : parseFloat(String(expected ?? '').trim());
        return !Number.isNaN(a) && !Number.isNaN(b) && a >= b;
      }
      case 'less_than': {
        const a = typeof actual === 'number' ? actual : parseFloat(String(actual ?? '').trim());
        const b = typeof expected === 'number' ? expected : parseFloat(String(expected ?? '').trim());
        return !Number.isNaN(a) && !Number.isNaN(b) && a <= b;
      }
      case 'between': {
        const a = typeof actual === 'number' ? actual : parseFloat(String(actual ?? '').trim());
        const parts = String(expected ?? '').trim().split(/[-,]/).map(s => parseFloat(s.trim()));
        if (Number.isNaN(a) || parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
          return false;
        }
        return a >= Math.min(parts[0], parts[1]) && a <= Math.max(parts[0], parts[1]);
      }
      case 'regex':
        try {
          const regex = new RegExp(expected, 'i');
          return regex.test(actStr);
        } catch {
          return false;
        }
      case 'exists':
        return actual !== undefined && actual !== null && actStr !== '';
      case 'not_exists':
        return actual === undefined || actual === null || actStr === '';
      default:
        return false;
    }
  }
}
