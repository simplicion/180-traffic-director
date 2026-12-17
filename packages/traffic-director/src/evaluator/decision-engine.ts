import crypto from 'crypto';
import { EvaluationResult, ExtractedSignals, FilterEvaluationRecord, RuleCondition, TrafficActionType } from '../types';
import { ThreatIntelligenceService, isIpInCidr } from '../services/threat-intelligence.service';
import { parseAndNormalizeIp } from '../utils/ip-address';
import { validateHttpDestinationUrl } from '../utils/url-validator';
import { AttributionClassifier } from './attribution-classifier';
import { TrafficAssessmentEngine } from './traffic-assessment';

export interface EvaluatableRule {
  id: string;
  name: string;
  priority: number;
  isActive: boolean;
  destinationUrl: string;
  actionType: string;
  targetSourceMode?: 'url' | 'local_file' | 'hosted_html' | string;
  targetLocalPath?: string | null;
  targetHtml?: string | null;
  splitGroup?: string | null;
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
  defaultAction?: 'route_safe' | 'route_target' | 'block_403' | string;
  blockIpv6?: boolean;
  blockWithoutIsp?: boolean;
  blockBlankReferrer?: boolean;
  blockUnknownBot?: boolean;
  timezoneMismatchFlag?: boolean;
  underAttackMode?: boolean;
  gracePeriodClicks?: number;
  gracePeriodMode?: 'safe_first' | 'allow_before_filter' | string;
  referrerFilterMode?: 'disabled' | 'allow_only' | 'block_listed' | string;
  referrerDomains?: string[];
  requiredUtmKeys?: string[];
  attachedFilterLists?: any[];
  threatFeeds?: any;
  customThreatList?: any;
  createdAt?: Date | string | null;
  deterministicBucketing?: boolean;
  maxClicksPerIpMinute?: number | null;
  maxClicksPerIpDay?: number | null;
  rules: EvaluatableRule[];
}

function ensureAbsoluteUrl(url?: string | null): string {
  const checked = validateHttpDestinationUrl(url);
  return checked.valid && checked.normalized ? checked.normalized : '';
}

export class DecisionEngine {
  /**
   * Computes a deterministic 0..99 bucket from stable campaign & visitor keys
   * for reproducible ramp-up or A/B weight allocation.
   */
  static computeDeterministicBucket(key: string): number {
    const digest = crypto.createHash('sha256').update(key).digest();
    return ((digest[0] << 8) | digest[1]) % 100;
  }

  static evaluate(link: EvaluatableLink, signals: ExtractedSignals): EvaluationResult {
    const startTime = performance.now();
    const fallbackAction = (link.safePageProxyMode === true ? 'proxy_safe_page' : 'redirect_302') as TrafficActionType;
    const safeFallbackUrl = ensureAbsoluteUrl(link.fallbackUrl);
    const warnings: string[] = [];
    const filterChecks: FilterEvaluationRecord[] = [];
    const defaultActionMode = (link.defaultAction === 'block_403' || link.defaultAction === 'route_target')
      ? link.defaultAction
      : 'route_safe';

    const buildFilterSummary = (failedLabel?: string) => {
      const passedCount = filterChecks.filter((c) => c.status === 'pass').length;
      const totalCount = filterChecks.length;
      const failedNames = filterChecks.filter((c) => c.status === 'fail').map((c) => c.name);
      const summary = failedLabel || (failedNames.length > 0 ? `Failed: ${failedNames.join(', ')}` : `${passedCount}/${totalCount}`);
      return {
        filterPassedCount: passedCount,
        filterTotalCount: totalCount,
        filterSummary: summary,
        filterEvaluations: [...filterChecks],
      };
    };

    const makeFallbackResult = (
      matchedRuleName: string | null,
      extra: Partial<EvaluationResult> = {},
      reasons?: string[]
    ): EvaluationResult => {
      const elapsed = Math.round(performance.now() - startTime);
      const is403 = defaultActionMode === 'block_403' && extra.threatBlocked !== false;
      return {
        matchedRuleId: null,
        matchedRuleName,
        destinationUrl: safeFallbackUrl,
        actionType: fallbackAction,
        defaultAction: defaultActionMode,
        ...(is403 ? { responseStatus: 403 } : {}),
        isFallback: true,
        evaluationLatencyMs: elapsed,
        signals,
        ...buildFilterSummary(),
        assessment: TrafficAssessmentEngine.assess(signals, threatCheckRef, reasons),
        ...(warnings.length > 0 ? { warnings } : {}),
        ...extra,
      };
    };

    let threatCheckRef: ReturnType<typeof ThreatIntelligenceService.checkThreat> | undefined;

    if (!link.isActive) {
      filterChecks.push({ name: 'Link Active', status: 'fail', detail: 'Paused' });
      return makeFallbackResult(null, { threatBlocked: false }, ['Link is paused/inactive']);
    }
    filterChecks.push({ name: 'Link Active', status: 'pass' });

    const now = Date.now();

    // 0. Enterprise Custom IP Whitelist & Attached ALLOWLIST Priority Bypass:
    const threatCheck = ThreatIntelligenceService.checkThreat(
      signals,
      (link as any).threatFeeds,
      (link as any).customThreatList,
      (link as any).attachedFilterLists
    );
    threatCheckRef = threatCheck;
    if (threatCheck.isWhitelisted) {
      filterChecks.push({ name: 'Whitelist Bypass', status: 'pass', detail: threatCheck.reason });
      const sortedRules = [...(link.rules || [])]
        .filter((r) => r.isActive && (!r.expiresAt || new Date(r.expiresAt).getTime() > now))
        .sort((a, b) => a.priority - b.priority);
      const primaryRule = sortedRules[0];
      if (primaryRule) {
        const isLocalOrHosted = primaryRule.targetSourceMode === 'local_file' || primaryRule.targetSourceMode === 'hosted_html';
        const dest = ensureAbsoluteUrl(primaryRule.destinationUrl) || (isLocalOrHosted ? safeFallbackUrl : '');
        if (dest) {
          const elapsed = Math.round(performance.now() - startTime);
          return {
            matchedRuleId: primaryRule.id,
            matchedRuleName: threatCheck.reason || `IP Whitelist Bypass -> ${primaryRule.name}`,
            destinationUrl: dest,
            actionType: (primaryRule.actionType as TrafficActionType) || 'redirect_302',
            targetSourceMode: (primaryRule.targetSourceMode as any) || 'url',
            targetLocalPath: primaryRule.targetLocalPath ?? null,
            targetHtml: primaryRule.targetHtml ?? null,
            isFallback: false,
            evaluationLatencyMs: elapsed,
            signals,
            ...buildFilterSummary(),
            assessment: TrafficAssessmentEngine.assess(signals, threatCheck),
          };
        }
      }
    }

    // 0b. Click-Count Grace / Warmup Clicks
    let firewallBypassed = false;
    const graceClicks = typeof link.gracePeriodClicks === 'number' && link.gracePeriodClicks > 0 ? link.gracePeriodClicks : 0;
    const hitNum = signals.linkGraceCount ?? 0;
    if (graceClicks > 0 && hitNum > 0 && hitNum <= graceClicks) {
      if (link.gracePeriodMode === 'allow_before_filter') {
        firewallBypassed = true;
        filterChecks.push({ name: 'Grace Click Window', status: 'pass', detail: `Hit ${hitNum}/${graceClicks} bypassing heuristics` });
      } else {
        filterChecks.push({ name: 'Warmup Safe Clicks', status: 'fail', detail: `Initial click ${hitNum}/${graceClicks} forced to safe` });
        return makeFallbackResult(
          `Warmup Safe Clicks (${hitNum}/${graceClicks})`,
          { warmupBlocked: true, threatBlocked: false },
          [`Initial warmup click ${hitNum}/${graceClicks}`]
        );
      }
    }

    // 1. Temporal Warmup Check (Serve 100% clean fallback during ad QA review window)
    if (!firewallBypassed && link.warmupUntil) {
      const warmupTime = new Date(link.warmupUntil).getTime();
      if (Number.isFinite(warmupTime) && now < warmupTime) {
        filterChecks.push({ name: 'Temporal Warmup', status: 'fail', detail: 'Active' });
        return makeFallbackResult('Temporal Warmup Safe Mode', { warmupBlocked: true, threatBlocked: false }, ['Link warmup window active']);
      }
    }

    // 1b. 1-Click Ad Review Lock: force all non-whitelisted traffic to the Safe Page
    if (!firewallBypassed && link.reviewMode) {
      filterChecks.push({ name: 'Review Lock', status: 'fail', detail: 'Safe mode locked' });
      return makeFallbackResult('Ad Review Lock (Safe Mode)', {
        threatBlocked: false,
        threatReason: 'Ad Review Lock active (only whitelisted operator IPs see target)',
      }, ['Ad Review Lock active']);
    }

    // 2–5. Firewall Checks (Skipped only when gracePeriodMode === 'allow_before_filter' inside grace window)
    if (!firewallBypassed) {
      const parsedIp = parseAndNormalizeIp(signals.ipAddress || '');
      if (link.blockIpv6 && parsedIp.valid && parsedIp.version === 6) {
        filterChecks.push({ name: 'Block IPv6', status: 'fail', detail: parsedIp.ip });
        return makeFallbackResult('IPv6 Firewall Drop', { threatBlocked: true, threatReason: 'IPv6 traffic blocked by flow policy' }, ['IPv6 firewall triggered']);
      }
      filterChecks.push({ name: 'IPv6 Check', status: 'pass' });

      if (link.blockWithoutIsp && !signals.isp && !signals.asnOrg) {
        filterChecks.push({ name: 'Require ISP', status: 'fail', detail: 'Missing ISP/ASN' });
        return makeFallbackResult('Missing ISP Firewall Drop', { threatBlocked: true, threatReason: 'Missing carrier ISP/ASN routing data' }, ['Block without ISP triggered']);
      }
      filterChecks.push({ name: 'ISP Presence', status: 'pass' });

      const attrInfo = AttributionClassifier.classifySource(signals);
      if (link.blockBlankReferrer && (!signals.referrer || attrInfo.referrerDomain === 'Direct')) {
        filterChecks.push({ name: 'Block Blank Referrer', status: 'fail', detail: 'Direct/empty referrer' });
        return makeFallbackResult('Blank Referrer Firewall Drop', { threatBlocked: true, threatReason: 'Blank / Direct HTTP referrer blocked' }, ['Blank referrer blocked']);
      }
      filterChecks.push({ name: 'Referrer Header', status: 'pass' });

      if (link.timezoneMismatchFlag && signals.hasTimezoneDelta) {
        filterChecks.push({ name: 'Timezone Sync', status: 'fail', detail: `${signals.clientTimezone || 'unknown'} vs ${signals.timezone || 'geo'}` });
        return makeFallbackResult('Timezone Mismatch Drop', { threatBlocked: true, threatReason: 'Browser vs IP geolocation timezone mismatch' }, ['Timezone mismatch flag triggered']);
      }
      filterChecks.push({ name: 'Timezone Sync', status: 'pass' });

      if (link.blockUnknownBot && (signals.isBot || signals.isEmulated || signals.isWebdriver || signals.networkType === 'unknown')) {
        filterChecks.push({ name: 'Bot Shield', status: 'fail', detail: signals.botName || 'Bot/Unknown' });
        return makeFallbackResult(`Bot Shield (${signals.botName || 'Automated'})`, { threatBlocked: true, threatReason: signals.botName || 'Automated or unknown client' }, ['Unknown/Bot firewall triggered']);
      }

      if (link.underAttackMode) {
        const risk = AttributionClassifier.computeFraudScore(signals, Boolean(signals.velocityBurst));
        if (risk >= 40 || signals.isBot || signals.isVpn || signals.isTor || signals.networkType === 'datacenter') {
          filterChecks.push({ name: 'Under Attack Mode', status: 'fail', detail: `Risk ${risk}/100` });
          return makeFallbackResult(`Under Attack Shield (Risk ${risk})`, { threatBlocked: true, threatReason: 'Elevated mitigation under Under Attack Mode' }, ['Under Attack Mode blocked high-risk session']);
        }
      }

      if (link.referrerFilterMode && link.referrerFilterMode !== 'disabled' && Array.isArray(link.referrerDomains) && link.referrerDomains.length > 0) {
        const refHost = attrInfo.referrerDomain.toLowerCase();
        const matchesList = refHost !== 'direct' && link.referrerDomains.some((dom) => {
          const cleanDom = String(dom || '').trim().toLowerCase().replace(/^www\./, '');
          return Boolean(cleanDom && (refHost === cleanDom || refHost.endsWith(`.${cleanDom}`)));
        });
        if (link.referrerFilterMode === 'allow_only' && !matchesList) {
          filterChecks.push({ name: 'Referrer Allowlist', status: 'fail', detail: refHost });
          return makeFallbackResult(`Referrer Not Allowlisted (${refHost})`, { threatBlocked: true, threatReason: `Referrer ${refHost} not in allowlist` }, ['Referrer allowlist rejected']);
        }
        if (link.referrerFilterMode === 'block_listed' && matchesList) {
          filterChecks.push({ name: 'Referrer Blocklist', status: 'fail', detail: refHost });
          return makeFallbackResult(`Referrer Blocked (${refHost})`, { threatBlocked: true, threatReason: `Referrer ${refHost} matched blocklist` }, ['Referrer blocklist matched']);
        }
      }
      filterChecks.push({ name: 'Referrer Policy', status: 'pass' });

      if (Array.isArray(link.requiredUtmKeys) && link.requiredUtmKeys.length > 0) {
        const lowerQueryKeys = new Map<string, string>();
        for (const [k, v] of Object.entries(signals.queryParams || {})) {
          if (v !== undefined && v !== null && String(v).trim() !== '') {
            lowerQueryKeys.set(k.toLowerCase(), String(v));
          }
        }
        const missingKeys = link.requiredUtmKeys.filter((reqKey) => !lowerQueryKeys.has(String(reqKey).trim().toLowerCase()));
        if (missingKeys.length > 0) {
          filterChecks.push({ name: 'Required UTMs', status: 'fail', detail: `Missing: ${missingKeys.join(', ')}` });
          return makeFallbackResult(`Missing Required UTM (${missingKeys.join(', ')})`, { threatBlocked: true, threatReason: `Missing required parameters: ${missingKeys.join(', ')}` }, ['Required UTM check failed']);
        }
      }
      filterChecks.push({ name: 'Required UTMs', status: 'pass' });

      // 2. 1-Click Datacenter ASN Firewall
      if (link.datacenterBlocked && signals.networkType === 'datacenter') {
        const linkFeeds = (link as any).threatFeeds as Record<string, boolean> | undefined;
        const exemptMeta = signals.asnOrg === 'META' && linkFeeds?.meta_reviewers === false;
        const exemptGoogle = signals.asnOrg === 'GOOGLE_CLOUD' && linkFeeds?.google_compliance === false;
        const exemptTiktok = signals.asnOrg === 'BYTEDANCE' && linkFeeds?.tiktok_qa === false;
        const exemptGenericCloud = !['META', 'GOOGLE_CLOUD', 'BYTEDANCE'].includes(signals.asnOrg || '') && linkFeeds?.cloud_datacenters === false;

        if (!exemptMeta && !exemptGoogle && !exemptTiktok && !exemptGenericCloud) {
          filterChecks.push({ name: 'Datacenter ASN', status: 'fail', detail: signals.asnOrg || 'Cloud' });
          return makeFallbackResult('Datacenter ASN Firewall Drop', { datacenterBlocked: true }, ['Datacenter ASN firewall triggered']);
        }
      }
      filterChecks.push({ name: 'Datacenter ASN', status: 'pass' });

      // 3. 1-Click Spy Service Firewall
      if (link.blockSpyServices && signals.isSpyService) {
        filterChecks.push({ name: 'Spy Shield', status: 'fail', detail: signals.spyServiceName });
        return makeFallbackResult(`Spy Service Block (${signals.spyServiceName || 'Ad Intelligence'})`, {
          threatBlocked: true,
          threatReason: `Spy service detected: ${signals.spyServiceName || 'Ad Intelligence'}`,
        });
      }
      filterChecks.push({ name: 'Spy Shield', status: 'pass' });

      // 4. 1-Click VPN / Proxy / Tor Firewall
      if (link.blockVpn && (signals.isVpn || signals.isTor)) {
        filterChecks.push({ name: 'VPN / Proxy', status: 'fail', detail: signals.vpnReason || 'VPN/Tor' });
        return makeFallbackResult(`VPN / Proxy Firewall (${signals.vpnReason || 'VPN Detected'})`, {
          threatBlocked: Boolean(signals.isTor),
          threatReason: signals.vpnReason || 'VPN/Proxy detected',
        });
      }
      filterChecks.push({ name: 'VPN / Proxy', status: 'pass' });

      // 5. Threat Feeds & Attached Filter Lists
      if (threatCheck.isThreat) {
        filterChecks.push({ name: 'Threat & Filter Lists', status: 'fail', detail: threatCheck.matchedFeed || threatCheck.reason });
        return makeFallbackResult(`Global Threat Defense (${threatCheck.matchedFeed || 'Blacklisted Threat'})`, {
          threatBlocked: true,
          threatReason: threatCheck.reason,
          threatFeedMatched: threatCheck.matchedFeed,
        });
      }
      filterChecks.push({ name: 'Threat & Filter Lists', status: 'pass' });

      // 5b. Per-Link Click Velocity / Frequency Caps (0 or null = unlimited)
      const maxIpMin = link.maxClicksPerIpMinute ? Number(link.maxClicksPerIpMinute) : 0;
      const maxIpDay = link.maxClicksPerIpDay ? Number(link.maxClicksPerIpDay) : 0;
      if (maxIpMin > 0 && (signals.ipClicks1m ?? 0) > maxIpMin) {
        filterChecks.push({ name: 'Per-IP 1m Cap', status: 'fail', detail: `${signals.ipClicks1m}/${maxIpMin}` });
        return makeFallbackResult(`Frequency Cap (${signals.ipClicks1m}/${maxIpMin} per min)`, {
          threatBlocked: true,
          threatReason: `IP exceeded ${maxIpMin} clicks/minute threshold`,
        }, [`Per-IP 1m velocity cap exceeded (${signals.ipClicks1m}/${maxIpMin})`]);
      }
      if (maxIpDay > 0 && (signals.ipClicks24h ?? 0) > maxIpDay) {
        filterChecks.push({ name: 'Per-IP 24h Cap', status: 'fail', detail: `${signals.ipClicks24h}/${maxIpDay}` });
        return makeFallbackResult(`Daily Click Cap (${signals.ipClicks24h}/${maxIpDay} per 24h)`, {
          threatBlocked: true,
          threatReason: `IP exceeded ${maxIpDay} clicks/24h threshold`,
        }, [`Per-IP 24h velocity cap exceeded (${signals.ipClicks24h}/${maxIpDay})`]);
      }
      filterChecks.push({ name: 'Click Velocity Cap', status: 'pass' });
    }

    const useDeterministic = Boolean(link.deterministicBucketing || process.env.TD_DETERMINISTIC_BUCKET === 'true');
    const visitorKey = `${link.id}|${signals.ipAddress || ''}|${signals.userAgent || ''}`;

    // 6. Stealth Traffic Ramp-Up Weight Calculation
    let rampFactor = 1.0;
    if (link.rampUpEnabled) {
      const rampStartTime = link.warmupUntil 
        ? new Date(link.warmupUntil).getTime() 
        : (link.createdAt ? new Date(link.createdAt).getTime() : now);
      
      const rampDurationHours = Math.max(1, link.rampUpDurationHours || 24);
      const rampDurationMs = rampDurationHours * 3600 * 1000;
      const timeSinceRampStart = now - rampStartTime;

      if (Number.isFinite(rampStartTime) && timeSinceRampStart >= 0 && timeSinceRampStart < rampDurationMs) {
        // Linear scale 10% -> 100% over the duration window
        rampFactor = 0.10 + (0.90 * (timeSinceRampStart / rampDurationMs));
        const roll = useDeterministic
          ? this.computeDeterministicBucket(`ramp:${visitorKey}`) / 100
          : Math.random();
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
            signals,
            assessment: TrafficAssessmentEngine.assess(signals, threatCheck, [`Ramp-up factor ${Math.round(rampFactor * 100)}%`]),
          };
        }
      }
    }

    // Sort active, unexpired rules by priority ascending (0 = highest priority)
    const activeRules = [...(link.rules || [])]
      .filter((r) => r.isActive && (!r.expiresAt || new Date(r.expiresAt).getTime() > now))
      .sort((a, b) => a.priority - b.priority);

    const parseRuleConditions = (rule: EvaluatableRule): { valid: boolean; conditions: RuleCondition[] } => {
      if (typeof rule.conditions === 'string') {
        try {
          const parsed = JSON.parse(rule.conditions);
          if (Array.isArray(parsed)) return { valid: true, conditions: parsed };
          return { valid: false, conditions: [] };
        } catch (e: any) {
          warnings.push(`Skipped rule ${rule.id} due to malformed JSON conditions`);
          console.warn(`[DecisionEngine] Malformed conditions JSON on rule ${rule.id}:`, e?.message || e);
          return { valid: false, conditions: [] };
        }
      }
      return { valid: true, conditions: Array.isArray(rule.conditions) ? rule.conditions : [] };
    };

    const resolveRuleTarget = (rule: EvaluatableRule): { sourceMode: 'url' | 'local_file' | 'hosted_html'; resolvedDest: string } => {
      const sourceMode: 'url' | 'local_file' | 'hosted_html' =
        rule.targetSourceMode === 'local_file'
          ? 'local_file'
          : rule.targetSourceMode === 'hosted_html'
            ? 'hosted_html'
            : 'url';
      const resolvedDest =
        ensureAbsoluteUrl(rule.destinationUrl || (rule as any).targetUrl) ||
        (sourceMode !== 'url' ? 'https://target-page.internal' : '');
      return { sourceMode, resolvedDest };
    };

    const processedSplitGroups = new Set<string>();

    for (const rule of activeRules) {
      const groupKey = typeof rule.splitGroup === 'string' && rule.splitGroup.trim() ? rule.splitGroup.trim() : null;

      if (groupKey) {
        if (processedSplitGroups.has(groupKey)) continue;
        processedSplitGroups.add(groupKey);

        // Cumulative deterministic A/B split across all matching active rules in this split group
        const candidates: Array<{ rule: EvaluatableRule; weight: number; resolvedDest: string; sourceMode: any }> = [];
        for (const gr of activeRules) {
          if (String(gr.splitGroup || '').trim() !== groupKey) continue;
          const parsed = parseRuleConditions(gr);
          if (!parsed.valid) continue;
          const matched = parsed.conditions.length === 0 || parsed.conditions.every(c => this.evaluateCondition(c, signals, link));
          if (!matched) continue;
          const { resolvedDest, sourceMode } = resolveRuleTarget(gr);
          if (!resolvedDest) continue;
          const w = Math.max(0, Number(gr.weight ?? 0));
          if (w > 0) candidates.push({ rule: gr, weight: w, resolvedDest, sourceMode });
        }

        const totalWeight = candidates.reduce((acc, item) => acc + item.weight, 0);
        if (totalWeight > 0) {
          const bucket = this.computeDeterministicBucket(`split:${link.id}:${groupKey}:${visitorKey}`);
          const targetSlot = (bucket / 100) * totalWeight;
          let running = 0;
          let chosen = candidates[candidates.length - 1];
          for (const cand of candidates) {
            running += cand.weight;
            if (targetSlot < running) {
              chosen = cand;
              break;
            }
          }
          filterChecks.push({ name: `Split Group (${groupKey})`, status: 'pass', detail: `${chosen.rule.name} (${chosen.weight}%)` });
          const elapsed = Math.round(performance.now() - startTime);
          const rawAction = (chosen.rule.actionType as any) || (chosen.rule as any).action || 'redirect_302';
          return {
            matchedRuleId: chosen.rule.id,
            matchedRuleName: chosen.rule.name,
            destinationUrl: chosen.resolvedDest,
            actionType: String(rawAction).toLowerCase().trim() as TrafficActionType,
            targetSourceMode: chosen.sourceMode,
            targetLocalPath: chosen.rule.targetLocalPath ?? null,
            targetHtml: chosen.rule.targetHtml ?? null,
            isFallback: false,
            evaluationLatencyMs: elapsed,
            signals,
            ...buildFilterSummary(),
            assessment: TrafficAssessmentEngine.assess(signals, threatCheck),
            ...(warnings.length > 0 ? { warnings } : {}),
          };
        }
        continue;
      }

      const parsed = parseRuleConditions(rule);
      if (!parsed.valid) {
        continue;
      }

      // Check if ALL conditions match (AND logic)
      const allMatched = parsed.conditions.length === 0 || parsed.conditions.every(cond => this.evaluateCondition(cond, signals, link));

      if (allMatched) {
        // Weighted check if weight is specified (< 100)
        if (rule.weight !== undefined && rule.weight < 100) {
          const roll100 = useDeterministic
            ? this.computeDeterministicBucket(`weight:${rule.id}:${visitorKey}`) + 1
            : Math.floor(Math.random() * 100) + 1;
          if (roll100 > rule.weight) {
            continue; // Skip this rule this time, let next rule or fallback handle
          }
        }

        const { resolvedDest, sourceMode } = resolveRuleTarget(rule);
        if (!resolvedDest) {
          warnings.push(`Skipped rule ${rule.id} due to invalid destinationUrl`);
          continue;
        }

        filterChecks.push({ name: `Rule: ${rule.name}`, status: 'pass' });
        const elapsed = Math.round(performance.now() - startTime);
        const rawAction = (rule.actionType as any) || (rule as any).action || 'redirect_302';
        return {
          matchedRuleId: rule.id,
          matchedRuleName: rule.name,
          destinationUrl: resolvedDest,
          actionType: String(rawAction).toLowerCase().trim() as TrafficActionType,
          targetSourceMode: sourceMode,
          targetLocalPath: rule.targetLocalPath ?? null,
          targetHtml: rule.targetHtml ?? null,
          isFallback: false,
          evaluationLatencyMs: elapsed,
          signals,
          ...buildFilterSummary(),
          assessment: TrafficAssessmentEngine.assess(signals, threatCheck),
          ...(warnings.length > 0 ? { warnings } : {}),
        };
      }
    }

    // No rule matched -> Default Action
    if (defaultActionMode === 'route_target' && activeRules.length > 0) {
      const firstRule = activeRules[0];
      const { resolvedDest, sourceMode } = resolveRuleTarget(firstRule);
      if (resolvedDest) {
        filterChecks.push({ name: 'Default Route Target', status: 'pass', detail: firstRule.name });
        const elapsed = Math.round(performance.now() - startTime);
        const rawAction = (firstRule.actionType as any) || 'redirect_302';
        return {
          matchedRuleId: firstRule.id,
          matchedRuleName: `Default Offer Route (${firstRule.name})`,
          destinationUrl: resolvedDest,
          actionType: String(rawAction).toLowerCase().trim() as TrafficActionType,
          targetSourceMode: sourceMode,
          targetLocalPath: firstRule.targetLocalPath ?? null,
          targetHtml: firstRule.targetHtml ?? null,
          defaultAction: 'route_target',
          isFallback: false,
          evaluationLatencyMs: elapsed,
          signals,
          ...buildFilterSummary(),
          assessment: TrafficAssessmentEngine.assess(signals, threatCheck),
          ...(warnings.length > 0 ? { warnings } : {}),
        };
      }
    }

    filterChecks.push({ name: 'Routing Rule Match', status: 'fail', detail: 'No matching rule -> Default action' });
    return makeFallbackResult(
      null,
      {
        threatBlocked: false,
        ...(defaultActionMode === 'block_403' ? { responseStatus: 403 } : {}),
      },
      ['No matching rule matched; default action applied']
    );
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
        const rawIp = (signals.ipAddress || '').trim();
        const parsed = parseAndNormalizeIp(rawIp);
        const ip = parsed.valid ? parsed.ip : rawIp;
        const exp = String(cond.value || '').trim();
        if (cond.operator === 'equals' || cond.operator === 'not_equals' || cond.operator === 'in' || cond.operator === 'not_in') {
          const items = (Array.isArray(cond.value) ? cond.value.map(String) : exp.split(','))
            .map(x => x.trim())
            .filter(Boolean);
          if (items.some(item => item.includes('/') || item.includes(':'))) {
            const matched = items.some(item => isIpInCidr(ip, item));
            return (cond.operator === 'not_equals' || cond.operator === 'not_in') ? !matched : matched;
          }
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
      case 'utm_medium':
        actualValue = AttributionClassifier.classifySource(signals).utmMedium || '';
        break;
      case 'utm_campaign':
        actualValue = AttributionClassifier.classifySource(signals).utmCampaign || '';
        break;
      case 'utm_content':
        actualValue = AttributionClassifier.classifySource(signals).utmContent || '';
        break;
      case 'utm_term':
        actualValue = AttributionClassifier.classifySource(signals).utmTerm || '';
        break;
      case 'utm_id':
        actualValue = AttributionClassifier.classifySource(signals).utmId || '';
        break;
      case 'custom_utm': {
        if (!cond.key) return false;
        const targetKey = cond.key.toLowerCase();
        const qEntry = Object.entries(signals.queryParams || {}).find(([k]) => k.toLowerCase() === targetKey);
        actualValue = qEntry ? qEntry[1] : undefined;
        break;
      }
      case 'device_brand':
        actualValue = signals.deviceBrand || 'Unknown';
        break;
      case 'connection_type':
        actualValue = signals.connectionType || signals.networkType || 'unknown';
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
      case 'ip_clicks_1m':
        actualValue = signals.ipClicks1m ?? 0;
        break;
      case 'ip_clicks_24h':
        actualValue = signals.ipClicks24h ?? 0;
        break;
      case 'subnet_clicks_1m':
        actualValue = signals.subnetClicks1m ?? 0;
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
