import crypto from 'crypto';
import { ExtractedSignals, ThreatCheckResult, TrafficAssessment } from '../types';
import { IpIntelligenceService } from '../services/ip-intelligence.service';
import { ThreatIntelligenceService } from '../services/threat-intelligence.service';

export class TrafficAssessmentEngine {
  static readonly MODEL_VERSION = '1.2.0';

  static assess(
    signals: ExtractedSignals,
    threatCheck?: ThreatCheckResult,
    extraReasons: string[] = []
  ): TrafficAssessment {
    const reasons: string[] = [...extraReasons];

    // 1. Network Dimension (0-100 risk)
    let networkRisk = 0;
    const netIntel = signals.networkIntelligence;
    if (signals.isTor || netIntel?.tor) {
      networkRisk += 85;
      reasons.push('Network classified as Tor exit node');
    } else if (signals.networkType === 'datacenter' || netIntel?.hosting) {
      networkRisk += 65;
      reasons.push(`Cloud/hosting network (${signals.asnOrg || netIntel?.organization || 'datacenter'})`);
    } else if (signals.isVpn || netIntel?.vpn) {
      networkRisk += 35;
      reasons.push(signals.vpnReason || 'VPN/anonymizer network indicator');
    } else if (netIntel?.connectionType === 'unknown') {
      networkRisk += 10;
    }
    if (threatCheck?.isThreat && threatCheck.reason) {
      networkRisk = Math.max(networkRisk, 80);
      reasons.push(threatCheck.reason);
    }
    networkRisk = Math.min(100, networkRisk);

    // 2. Request Dimension (0-100 risk — headers are probabilistic, never absolute proof alone)
    let requestRisk = 0;
    if (!signals.userAgent || signals.userAgent.trim().length < 8) {
      requestRisk += 30;
      reasons.push('Missing or unusually short User-Agent header');
    }
    if (signals.isBot && signals.botName) {
      requestRisk += 70;
      reasons.push(`Automated client signature (${signals.botName})`);
    }
    if (signals.headers?.['sec-ch-ua-mobile'] === '?0' && signals.deviceType === 'mobile') {
      requestRisk += 40;
      reasons.push('Client Hints mobile/desktop mismatch');
    }
    requestRisk = Math.min(100, requestRisk);

    // 3. Behavioral / Telemetry Dimension (0-100 risk)
    let behaviorRisk = 0;
    if (signals.isWebdriver) {
      behaviorRisk += 80;
      reasons.push('Browser automation flag (webdriver) present');
    }
    if (signals.isEmulated) {
      behaviorRisk += 60;
      reasons.push('Software/emulated GPU or touch-capability mismatch');
    }
    if (signals.hasTimezoneDelta) {
      behaviorRisk += 30;
      reasons.push('Client timezone differs from IP geolocation timezone');
    }
    if ((signals.ipClicks1m ?? 0) > 10) {
      behaviorRisk += 45;
      reasons.push(`High per-IP request burst (${signals.ipClicks1m} hits/min)`);
    }
    if ((signals.subnetClicks1m ?? 0) > 30) {
      behaviorRisk += 35;
      reasons.push(`High subnet request velocity (${signals.subnetClicks1m} hits/min)`);
    }
    behaviorRisk = Math.min(100, behaviorRisk);

    // 4. Security Dimension (0-100 risk)
    let securityRisk = 0;
    if (signals.isSpyService) {
      securityRisk += 90;
      reasons.push(`Known scraper/intelligence signature (${signals.spyServiceName || 'spy_service'})`);
    }
    if (threatCheck?.isWhitelisted) {
      securityRisk = 0;
      reasons.push(threatCheck.reason || 'Explicitly allowlisted operator');
    }
    securityRisk = Math.min(100, securityRisk);

    // Weighted composite score (25% network, 20% request, 35% behavior, 20% security)
    const compositeScore = threatCheck?.isWhitelisted
      ? 0
      : Math.round(networkRisk * 0.25 + requestRisk * 0.2 + behaviorRisk * 0.35 + securityRisk * 0.2);

    let classification: TrafficAssessment['classification'] = 'human_likely';
    if (threatCheck?.isWhitelisted) {
      classification = 'human_likely';
    } else if (compositeScore >= 60 || signals.isBot || signals.isWebdriver || threatCheck?.isThreat) {
      classification = 'automated_likely';
    } else if (compositeScore >= 25) {
      classification = 'suspicious';
    } else if (!signals.ipAddress && !signals.userAgent) {
      classification = 'unknown';
    }

    const signalCount = [networkRisk > 0, requestRisk > 0, behaviorRisk > 0, securityRisk > 0].filter(Boolean).length;
    const confidence = threatCheck?.isWhitelisted
      ? 100
      : classification === 'human_likely'
        ? Math.max(65, 95 - compositeScore)
        : Math.min(99, 55 + Math.round(compositeScore * 0.35) + signalCount * 4);

    if (reasons.length === 0) {
      reasons.push('No automated, proxy, or header-anomaly risk indicators detected');
    }

    const datasetVersion = `${IpIntelligenceService.getDatasetVersion()}|feeds:${ThreatIntelligenceService.getFeedDatasetVersion()}`;
    const assessmentId = `TA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    return {
      assessmentId,
      classification,
      riskScore: compositeScore,
      confidence,
      signals: {
        network: networkRisk,
        request: requestRisk,
        behavior: behaviorRisk,
        security: securityRisk,
      },
      reasons: Array.from(new Set(reasons)),
      assessedAt: new Date().toISOString(),
      modelVersion: this.MODEL_VERSION,
      datasetVersion,
    };
  }
}
