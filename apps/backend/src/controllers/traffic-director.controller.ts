import { Request, Response } from 'express';
import { 
  TrafficLinksService, 
  TrafficRulesService, 
  TrafficAnalyticsService, 
  ThreatIntelligenceService,
  TorExitSyncService,
  DatasetManagerService,
  NetworkIntelligenceService,
  IpIntelligenceService,
  TrafficDirectorBillingService,
  PixelManagerService,
  CapiDispatcherService,
  TrustedIpResolver,
  PixelPaymentWebhookService,
  PixelPaymentWebhookError,
  ReverseProxyService,
  DeveloperApiKeyService,
  WordPressPluginBuilderService,
  DestinationHealthMonitorService,
  WorkspaceRbacService,
  ReferenceCatalogService,
  FilterListsService
} from '@workspace/traffic-director';
import { PublicRoutingController } from './public-routing.controller';

export class TrafficDirectorController {
  /**
   * Resolves the authenticated user ID for the request.
   */
  private static async getUserId(req: Request): Promise<string> {
    const reqAny = req as any;
    let userId = reqAny.userId || reqAny.user?.id || reqAny.user?.userId;
    if (userId) return userId;

    const user = reqAny.user;
    if (user?.email) {
      const { prisma } = require('@workspace/db');
      const dbUser = await prisma.user.findFirst({
        where: { email: { equals: user.email, mode: 'insensitive' } },
        select: { id: true }
      });
      if (dbUser?.id) {
        reqAny.userId = dbUser.id;
        return dbUser.id;
      }
    }

    return '';
  }

  // ─── Links ─────────────────────────────────────────────────────────
  static async getLinks(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { page, limit, search, isActive } = req.query;

      const result = await TrafficLinksService.getLinks(userId, {
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
        search: search ? String(search) : undefined,
        isActive: isActive !== undefined ? isActive === 'true' : undefined
      });

      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getLinks]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch links' });
    }
  }

  static async checkSlug(req: Request, res: Response) {
    try {
      const slug = String(req.query.slug || '');
      const excludeLinkId = req.query.excludeLinkId ? String(req.query.excludeLinkId) : undefined;
      const result = await TrafficLinksService.checkSlugAvailability(slug, excludeLinkId);
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.checkSlug]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to check slug' });
    }
  }

  static async verifyTagInstallation(req: Request, res: Response) {
    try {
      const { url, slug } = req.body || {};
      if (!url || typeof url !== 'string' || !url.trim()) {
        return res.status(400).json({ success: false, error: 'URL is required' });
      }
      if (!slug || typeof slug !== 'string' || !slug.trim()) {
        return res.status(400).json({ success: false, error: 'Slug is required' });
      }

      let targetUrl = url.trim();
      if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
        targetUrl = `https://${targetUrl}`;
      }

      const userId = await TrafficDirectorController.getUserId(req);
      const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
      const startTime = Date.now();

      // Check 1: Verify Smart Link exists AND belongs to the authenticated userId
      const candidateLink = await TrafficLinksService.getLinkBySlug(cleanSlug);
      const link = candidateLink && candidateLink.userId === userId ? candidateLink : null;
      const linkExists = Boolean(link);

      const checks: Array<{
        name: string;
        status: 'passed' | 'warning' | 'failed';
        message: string;
      }> = [];

      // Add Link Existence Check
      if (linkExists) {
        checks.push({
          name: 'Link Configuration',
          status: 'passed',
          message: `Smart Link "/r/${cleanSlug}" is active with ${link?.rules?.length || 0} rule(s) and fallback target.`
        });
      } else {
        checks.push({
          name: 'Link Configuration',
          status: 'failed',
          message: `Smart Link with slug "${cleanSlug}" was not found in your account. Please create the link first.`
        });
        const earlyFailPayload = {
          verified: false,
          overallStatus: 'unverified',
          score: 0,
          summary: `Smart Link with slug "${cleanSlug}" was not found in your account.`,
          checks,
          url: targetUrl,
          slug: cleanSlug,
          verifiedAt: new Date().toISOString()
        };
        return res.json({
          success: true,
          ...earlyFailPayload,
          data: earlyFailPayload
        });
      }

      // Check if user entered their target offer URL instead of safe page/gateway
      const isTargetUrl = Boolean(link?.rules?.some((r: any) => {
        if (!r.destinationUrl) return false;
        const normTarget = targetUrl.replace(/\/+$/, '').toLowerCase();
        const normDest = r.destinationUrl.replace(/\/+$/, '').toLowerCase();
        return normTarget === normDest || normTarget.startsWith(normDest) || normDest.startsWith(normTarget);
      }));

      if (isTargetUrl) {
        checks.push({
          name: 'Target URL Misconfiguration Warning',
          status: 'warning',
          message: `You entered your Target Offer URL (${targetUrl}). The verification scanner is meant to test your Cloaked Gateway or Safe Page (where index.php or the tracking script is installed), NOT your destination offer/money page.`
        });
      }

      // Fetch the landing page with SSRF DNS + IP guard
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      try {
        const pageRes = await ReverseProxyService.fetchWithSsrfGuard(targetUrl, {
          signal: controller.signal,
          timeoutMs: 6000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 180workspace-Tag-Verifier/1.0',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
          }
        });
        clearTimeout(timeoutId);

        const latencyMs = Date.now() - startTime;
        const statusCode = pageRes.status;

        // Check 2: HTTP Reachability
        if (statusCode >= 200 && statusCode < 400) {
          checks.push({
            name: 'Page Reachability',
            status: 'passed',
            message: `HTTP ${statusCode} OK (Response time: ${latencyMs}ms)`
          });
        } else {
          checks.push({
            name: 'Page Reachability',
            status: 'failed',
            message: `Target returned HTTP ${statusCode}. Make sure the page is publicly accessible.`
          });
        }

        const html = await pageRes.text();

        // Check 3: Tag Script Detection
        const hasScriptTag = 
          html.includes(`/tag/${cleanSlug}.js`) ||
          html.includes(`tag/${cleanSlug}.js`) ||
          html.includes(`data-link-slug="${cleanSlug}"`) ||
          html.includes(`/evaluate/${cleanSlug}`);

        const hasAnyTagScript = html.includes('/tag/') || html.includes('td-shield');

        if (hasScriptTag) {
          checks.push({
            name: 'JavaScript Tag',
            status: 'passed',
            message: `Found valid script tag referencing "/tag/${cleanSlug}.js" in page HTML.`
          });
        } else if (hasAnyTagScript) {
          checks.push({
            name: 'JavaScript Tag',
            status: 'warning',
            message: `Found a Traffic Director script tag, but the slug does not match "${cleanSlug}". Check the slug in your embed snippet.`
          });
        } else {
          checks.push({
            name: 'JavaScript Tag',
            status: 'failed',
            message: `Could not find <script src=".../tag/${cleanSlug}.js"> in page HTML. Ensure you copied and pasted the exact snippet before </head>.`
          });
        }

        // Check 4: PHP Integration Detection
        const isPhpUrl = targetUrl.endsWith('.php') || targetUrl.includes('.php?');
        const hasPhpSigns = 
          pageRes.headers.get('x-powered-by')?.toLowerCase().includes('php') ||
          pageRes.headers.get('server')?.toLowerCase().includes('php');

        if (isPhpUrl || hasPhpSigns) {
          checks.push({
            name: 'PHP Gateway Integration',
            status: 'passed',
            message: `Page environment is running PHP. Server-side cloaking via index.php provides zero-latency protection.`
          });
        } else {
          checks.push({
            name: 'PHP Gateway Integration',
            status: 'passed',
            message: 'HTML/Static integration detected. Client-side shielding active.'
          });
        }

        // Check 5: SSL/HTTPS
        if (targetUrl.startsWith('https://')) {
          checks.push({
            name: 'SSL Security',
            status: 'passed',
            message: 'Page is secured with valid HTTPS.'
          });
        } else {
          checks.push({
            name: 'SSL Security',
            status: 'warning',
            message: 'Page is using unencrypted HTTP. Meta/Google will reject landing pages without HTTPS.'
          });
        }

        const passedCount = checks.filter(c => c.status === 'passed').length;
        const totalChecks = checks.length;
        const overallStatus = checks.some(c => c.status === 'failed') 
          ? 'unverified' 
          : checks.some(c => c.status === 'warning') 
            ? 'warning' 
            : 'verified';
        const isVerified = overallStatus === 'verified';
        const score = Math.round((passedCount / totalChecks) * 100);
        const summary = isVerified
          ? `All ${checks.length} deployment checks passed successfully! Tag is active on ${targetUrl}.`
          : `Some verification checks failed or require attention.`;

        const resultPayload = {
          verified: isVerified,
          overallStatus,
          score,
          summary,
          checks,
          url: targetUrl,
          slug: cleanSlug,
          latencyMs,
          verifiedAt: new Date().toISOString()
        };

        return res.json({
          success: true,
          ...resultPayload,
          data: resultPayload
        });
      } catch (fetchErr: any) {
        clearTimeout(timeoutId);
        const failPayload = {
          verified: false,
          overallStatus: 'unverified',
          score: 0,
          summary: `Failed to connect to ${targetUrl}: ${fetchErr.message}`,
          checks: [
            {
              name: 'Connection',
              status: 'failed' as const,
              message: `Failed to connect to ${targetUrl}: ${fetchErr.message}. Make sure your domain is active and online.`
            }
          ],
          url: targetUrl,
          slug: cleanSlug,
          verifiedAt: new Date().toISOString()
        };
        return res.json({
          success: true,
          ...failPayload,
          data: failPayload
        });
      }
    } catch (error: any) {
      console.error('[TrafficDirectorController.verifyTagInstallation]', error);
      return res.status(500).json({ success: false, error: error.message || 'Verification failed' });
    }
  }

  static async getLinkById(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);

      const result = await TrafficLinksService.getLinkById(userId, linkId);
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getLinkById]', error);
      return res.status(404).json({ success: false, error: error.message || 'Link not found' });
    }
  }

  static async createLink(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const {
        name, slug, description, fallbackUrl, customDomain, tags,
        warmupUntil, rampUpEnabled, rampUpDurationHours, shieldMode, integrationMode,
        starterRulePreset, targetUrl, targetActionType, targetSourceMode, targetLocalPath,
        datacenterBlocked,
        safePageProxyMode, safePageSourceMode, safePageLocalPath, reviewMode, safePageHtml, threatFeeds, customThreatList,
        blockSpyServices, blockVpn, maxClicksPerIpMinute, maxClicksPerIpDay,
        flowLabel, purposeDescription, trafficSourcePreset, defaultAction,
        blockIpv6, blockWithoutIsp, blockBlankReferrer, blockUnknownBot,
        timezoneMismatchFlag, underAttackMode, gracePeriodClicks, gracePeriodMode,
        referrerFilterMode, referrerDomains, requiredUtmKeys, filterListIds
      } = req.body;

      const resolvedFallbackUrl =
        fallbackUrl ||
        ((safePageHtml || safePageSourceMode === 'local_file' || integrationMode === 'wordpress_plugin' || integrationMode === 'pixel_only')
          ? 'https://safe-page.internal'
          : '');
      if (!name || !slug || !resolvedFallbackUrl) {
        return res.status(400).json({ success: false, error: 'Name, slug, and Safe Page configuration are required' });
      }

      const result = await TrafficLinksService.createLink(userId, {
        userId,
        name,
        slug,
        description,
        fallbackUrl: resolvedFallbackUrl,
        customDomain,
        tags,
        warmupUntil,
        rampUpEnabled,
        rampUpDurationHours,
        shieldMode,
        integrationMode,
        starterRulePreset,
        targetUrl,
        targetActionType,
        targetSourceMode,
        targetLocalPath,
        datacenterBlocked,
        safePageProxyMode,
        safePageSourceMode,
        safePageLocalPath,
        reviewMode,
        safePageHtml,
        threatFeeds,
        customThreatList,
        blockSpyServices,
        blockVpn,
        maxClicksPerIpMinute,
        maxClicksPerIpDay,
        flowLabel,
        purposeDescription,
        trafficSourcePreset,
        defaultAction,
        blockIpv6,
        blockWithoutIsp,
        blockBlankReferrer,
        blockUnknownBot,
        timezoneMismatchFlag,
        underAttackMode,
        gracePeriodClicks,
        gracePeriodMode,
        referrerFilterMode,
        referrerDomains,
        requiredUtmKeys,
        filterListIds
      });

      return res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.createLink]', error);
      const isSubError = Boolean(error.message && error.message.includes('SUBSCRIPTION_REQUIRED'));
      return res.status(isSubError ? 403 : 400).json({
        success: false,
        code: isSubError ? 'SUBSCRIPTION_REQUIRED' : 'BAD_REQUEST',
        error: error.message || 'Failed to create link',
        upgradeUrl: isSubError ? '/traffic-director/subscription' : undefined
      });
    }
  }

  static async updateLink(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);

      const result = await TrafficLinksService.updateLink(userId, linkId, req.body);
      PublicRoutingController.clearTagCache();
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.updateLink]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to update link' });
    }
  }

  static async deleteLink(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);

      await TrafficLinksService.deleteLink(userId, linkId);
      PublicRoutingController.clearTagCache();
      return res.json({ success: true, message: 'Link deleted successfully' });
    } catch (error: any) {
      console.error('[TrafficDirectorController.deleteLink]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to delete link' });
    }
  }

  static async bulkDeleteLinks(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkIds = req.body.linkIds || req.body.ids || [];
      if (!Array.isArray(linkIds) || linkIds.length === 0) {
        return res.status(400).json({ success: false, error: 'Please provide linkIds to delete' });
      }

      let deletedCount = 0;
      for (const linkId of linkIds) {
        try {
          await TrafficLinksService.deleteLink(userId, linkId);
          deletedCount++;
        } catch (e) {}
      }
      if (deletedCount > 0) {
        PublicRoutingController.clearTagCache();
      }
      return res.json({ success: true, message: `Successfully deleted ${deletedCount} links`, count: deletedCount });
    } catch (error: any) {
      console.error('[TrafficDirectorController.bulkDeleteLinks]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to delete links' });
    }
  }

  // ─── Rules ────────────────────────────────────────────────────────
  static async getRules(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);

      const result = await TrafficRulesService.getRulesByLinkId(userId, linkId);
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getRules]', error);
      return res.status(404).json({ success: false, error: error.message || 'Rules not found' });
    }
  }

  static async createRule(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);
      const {
        name,
        destinationUrl,
        actionType,
        conditions,
        weight,
        priority,
        isActive,
        targetSourceMode,
        targetLocalPath,
        targetHtml,
        splitGroup,
      } = req.body;

      const resolvedTargetMode = targetSourceMode || 'url';
      if (!name || (resolvedTargetMode === 'url' && !destinationUrl)) {
        return res.status(400).json({ success: false, error: 'Name and destinationUrl are required' });
      }

      const result = await TrafficRulesService.createRule(userId, {
        linkId,
        name,
        destinationUrl,
        actionType,
        conditions: conditions || [],
        weight: weight !== undefined ? Number(weight) : 100,
        priority,
        isActive,
        targetSourceMode: resolvedTargetMode,
        targetLocalPath,
        targetHtml,
        splitGroup,
      });

      PublicRoutingController.clearTagCache();
      return res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.createRule]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to create rule' });
    }
  }

  static async updateRule(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const ruleId = String(req.params.ruleId);

      const result = await TrafficRulesService.updateRule(userId, ruleId, req.body);
      PublicRoutingController.clearTagCache();
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.updateRule]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to update rule' });
    }
  }

  static async deleteRule(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const ruleId = String(req.params.ruleId);

      await TrafficRulesService.deleteRule(userId, ruleId);
      PublicRoutingController.clearTagCache();
      return res.json({ success: true, message: 'Rule deleted successfully' });
    } catch (error: any) {
      console.error('[TrafficDirectorController.deleteRule]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to delete rule' });
    }
  }

  static async reorderRules(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);
      const { orderedRuleIds } = req.body;

      if (!Array.isArray(orderedRuleIds)) {
        return res.status(400).json({ success: false, error: 'orderedRuleIds array is required' });
      }

      const result = await TrafficRulesService.reorderRules(userId, linkId, orderedRuleIds.map(String));
      PublicRoutingController.clearTagCache();
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.reorderRules]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to reorder rules' });
    }
  }

  // ─── Analytics & Simulator ─────────────────────────────────────────
  static async getLinkAnalytics(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);
      const { timeRange, startDate, endDate, country, routingAction, trafficChannel, clickIdType, asn, integrationMethod, uniqueOnly, isBot, deviceType } = req.query;

      const result = await TrafficAnalyticsService.getLinkAnalytics(userId, linkId, {
        timeRange: (timeRange as any) || 'today',
        startDate: startDate ? String(startDate) : undefined,
        endDate: endDate ? String(endDate) : undefined,
        country: country ? String(country) : undefined,
        routingAction: (routingAction as any) || 'all',
        trafficChannel: trafficChannel ? String(trafficChannel) : undefined,
        clickIdType: clickIdType ? String(clickIdType) : undefined,
        asn: asn ? String(asn) : undefined,
        integrationMethod: integrationMethod ? String(integrationMethod) : undefined,
        uniqueOnly: uniqueOnly === 'true',
        isBot: isBot !== undefined ? isBot === 'true' : undefined,
        deviceType: deviceType ? String(deviceType) : undefined
      });

      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getLinkAnalytics]', error);
      return res.status(error.message?.includes('not found') ? 404 : 500).json({ 
        success: false, 
        error: error.message || 'Failed to fetch link analytics' 
      });
    }
  }

  static async getOverviewStats(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { timeRange, startDate, endDate } = req.query;

      const result = await TrafficAnalyticsService.getOverviewStats(userId, {
        timeRange: (timeRange as any) || 'today',
        startDate: startDate ? String(startDate) : undefined,
        endDate: endDate ? String(endDate) : undefined
      });
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getOverviewStats]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch analytics' });
    }
  }

  static async getLogs(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const {
        linkId, isBot, timeRange, startDate, endDate, action, country, deviceType,
        trafficChannel, clickIdType, asn, integrationMethod, uniqueOnly, minFraudScore,
        search, page, limit, cursor, useCursor, direction, includeTotalCount
      } = req.query;

      const result = await TrafficAnalyticsService.getLogs(userId, {
        linkId: linkId ? String(linkId) : undefined,
        isBot: isBot !== undefined ? isBot === 'true' : undefined,
        timeRange: (timeRange as any) || undefined,
        startDate: startDate ? String(startDate) : undefined,
        endDate: endDate ? String(endDate) : undefined,
        action: (action as any) || undefined,
        country: country ? String(country) : undefined,
        deviceType: deviceType ? String(deviceType) : undefined,
        trafficChannel: trafficChannel ? String(trafficChannel) : undefined,
        clickIdType: clickIdType ? String(clickIdType) : undefined,
        asn: asn ? String(asn) : undefined,
        integrationMethod: integrationMethod ? String(integrationMethod) : undefined,
        uniqueOnly: uniqueOnly === 'true',
        minFraudScore: minFraudScore ? parseInt(String(minFraudScore), 10) : undefined,
        search: search ? String(search) : undefined,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 50,
        cursor: cursor !== undefined ? String(cursor) : undefined,
        useCursor: useCursor === 'true',
        direction: direction === 'backward' ? 'backward' : 'forward',
        includeTotalCount: includeTotalCount === 'true'
      });

      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getLogs]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch logs' });
    }
  }

  static async getVisitorLogProfile(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { linkId, logId } = req.params;
      if (!linkId || !logId) {
        return res.status(400).json({ success: false, error: 'linkId and logId are required' });
      }
      const profile = await TrafficAnalyticsService.getVisitorLifetimeProfile(userId, String(linkId), String(logId));
      return res.json({ success: true, data: profile });
    } catch (error: any) {
      const msg = String(error?.message || '');
      if (msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('unauthorized')) {
        return res.status(404).json({ success: false, error: 'Traffic log record not found or unauthorized' });
      }
      console.error('[TrafficDirectorController.getVisitorLogProfile]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch visitor profile' });
    }
  }

  // ─── Threat Intelligence & Blacklists ──────────────────────────────
  static async getThreatIntelligence(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await ThreatIntelligenceService.hydrateUserThreatState(userId);
      const feeds = ThreatIntelligenceService.getSystemFeeds(userId);
      const torStats = TorExitSyncService.getStats();
      const customEntries = ThreatIntelligenceService.getCustomEntries(userId);

      return res.json({
        success: true,
        data: {
          feeds,
          torStats,
          customEntries
        }
      });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getThreatIntelligence]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch threat intelligence' });
    }
  }

  static async toggleThreatFeed(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await ThreatIntelligenceService.hydrateUserThreatState(userId);
      const { feedKey, enabled } = req.body;
      if (!feedKey) {
        return res.status(400).json({ success: false, error: 'feedKey is required' });
      }

      const result = ThreatIntelligenceService.toggleSystemFeed(userId, String(feedKey), Boolean(enabled));
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.toggleThreatFeed]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to toggle threat feed' });
    }
  }

  static async getIntelligenceHealth(_req: Request, res: Response) {
    try {
      ThreatIntelligenceService.getFeedDatasetVersion();
      IpIntelligenceService.getDatasetVersion();
      return res.json({
        success: true,
        data: {
          torSync: TorExitSyncService.getStats(),
          datasets: DatasetManagerService.getHealthReport(),
          providers: NetworkIntelligenceService.getProviderHealth(),
        },
      });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getIntelligenceHealth]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch intelligence health' });
    }
  }

  static async syncTorExitNodes(req: Request, res: Response) {
    try {
      const stats = await TorExitSyncService.syncTorExitNodes();
      return res.json({ success: true, data: stats });
    } catch (error: any) {
      console.error('[TrafficDirectorController.syncTorExitNodes]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to sync Tor exit nodes' });
    }
  }

  static async createCustomThreatEntry(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await ThreatIntelligenceService.hydrateUserThreatState(userId);
      const { name, type, value, mode, description } = req.body;
      if (!name || !type || !value) {
        return res.status(400).json({ success: false, error: 'Name, type, and value are required' });
      }

      const entry = ThreatIntelligenceService.addCustomEntry(userId, {
        name,
        type,
        value,
        mode: mode || 'blacklist',
        description
      });

      return res.status(201).json({ success: true, data: entry });
    } catch (error: any) {
      console.error('[TrafficDirectorController.createCustomThreatEntry]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to create threat entry' });
    }
  }

  static async deleteCustomThreatEntry(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await ThreatIntelligenceService.hydrateUserThreatState(userId);
      const entryId = String(req.params.entryId);

      const success = ThreatIntelligenceService.deleteCustomEntry(userId, entryId);
      return res.json({ success: true, message: 'Threat entry deleted' });
    } catch (error: any) {
      console.error('[TrafficDirectorController.deleteCustomThreatEntry]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to delete threat entry' });
    }
  }

  // ─── Subscriptions & Billing (180 Pay Integration) ─────────────────────
  static async getBillingStatus(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      if (!userId) {
        return res.status(400).json({ success: false, error: 'User context required' });
      }

      const result = await TrafficDirectorBillingService.getSubscriptionStatus(userId);
      return res.json(result);
    } catch (error: any) {
      console.error('[TrafficDirectorController.getBillingStatus]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch billing status' });
    }
  }

  static async validateCoupon(req: Request, res: Response) {
    try {
      const { couponCode, planTier } = req.body || {};
      if (!couponCode || typeof couponCode !== 'string' || !couponCode.trim()) {
        return res.json({ success: true, valid: false, error: 'Please enter a coupon code' });
      }

      try {
        const result = await TrafficDirectorBillingService.validateCoupon(couponCode.trim(), planTier);
        return res.json({ success: true, ...result });
      } catch (validationErr: any) {
        return res.json({
          success: true,
          valid: false,
          error: validationErr.message || 'Invalid or inactive coupon code'
        });
      }
    } catch (error: any) {
      console.error('[TrafficDirectorController.validateCoupon]', error);
      return res.status(500).json({ success: false, error: error.message || 'Coupon validation failed' });
    }
  }

  static async createBillingCheckout(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      if (!userId) {
        return res.status(400).json({ success: false, error: 'User context required' });
      }

      const { planTier, couponCode, returnUrl, cancelUrl } = req.body || {};
      if (!planTier) {
        return res.status(400).json({ success: false, error: 'Plan tier is required (STARTER, PRO, ENTERPRISE, or LIFETIME)' });
      }

      const result = await TrafficDirectorBillingService.createSubscriptionCheckout({
        userId,
        planTier,
        couponCode,
        returnUrl,
        cancelUrl,
      });

      return res.json(result);
    } catch (error: any) {
      console.error('[TrafficDirectorController.createBillingCheckout]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to initialize 180 Pay session' });
    }
  }

  static async confirmBillingSession(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { sessionId } = req.body || {};
      if (!userId) {
        return res.status(400).json({ success: false, error: 'User context required' });
      }
      if (!sessionId) {
        return res.status(400).json({ success: false, error: 'sessionId is required' });
      }

      const result = await TrafficDirectorBillingService.confirmSessionPayment(userId, sessionId);
      return res.json(result);
    } catch (error: any) {
      console.error('[TrafficDirectorController.confirmBillingSession]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to confirm billing session' });
    }
  }

  static async handleBillingWebhook(req: Request, res: Response) {
    try {
      const payload = req.body;
      const signature = (req.headers['x-180-signature'] as string) || '';
      const timestamp = (req.headers['x-180-timestamp'] as string) || '';
      const rawBody = (req as any).rawBody || JSON.stringify(payload);
      const result = await TrafficDirectorBillingService.handleWebhookEvent(payload, signature, rawBody, undefined, timestamp);
      return res.json({ success: true, result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.handleBillingWebhook]', error);
      return res.status(400).json({ success: false, error: error.message || 'Webhook processing failed' });
    }
  }

  // ─── Pixel & CAPI Management ─────────────────────────────────────────
  static async getPixelConfig(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { linkId } = req.params;
      const config = await PixelManagerService.getPixelConfig(linkId, userId);
      return res.json({ success: true, data: config });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getPixelConfig]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch pixel config' });
    }
  }

  static async upsertPixelConfig(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { linkId } = req.params;
      const body = req.body || {};
      const result = await PixelManagerService.upsertPixelConfig(userId, {
        ...body,
        linkId
      });
      PublicRoutingController.clearTagCache();
      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.upsertPixelConfig]', error);
      return res.status(400).json({ success: false, error: error.message || 'Failed to save pixel config' });
    }
  }

  static async deletePixelConfig(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { linkId } = req.params;
      const result = await PixelManagerService.deletePixelConfig(linkId, userId);
      PublicRoutingController.clearTagCache();
      return res.json({ success: true, deleted: result });
    } catch (error: any) {
      console.error('[TrafficDirectorController.deletePixelConfig]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to delete pixel config' });
    }
  }

  static async getPixelLogs(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { linkId } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

      const { prisma } = require('@workspace/db');
      const logs = await prisma.trafficPixelLog.findMany({
        where: { linkId, userId },
        orderBy: { timestamp: 'desc' },
        take: limit
      });

      return res.json({ success: true, data: logs });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getPixelLogs]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch pixel logs' });
    }
  }

  static async getPixelHealthMetrics(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const metrics = await PixelManagerService.getPixelHealthMetrics(req.params.linkId, userId);
      if (!metrics) {
        return res.status(404).json({ success: false, error: 'Pixel configuration not found' });
      }
      return res.json({ success: true, data: metrics });
    } catch (error: any) {
      console.error('[TrafficDirectorController.getPixelHealthMetrics]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to fetch pixel health metrics' });
    }
  }

  static async sendPixelTestEvent(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { prisma } = require('@workspace/db');
      const link = await prisma.trafficLink.findFirst({
        where: { id: req.params.linkId, userId },
        include: { pixelConfig: true }
      });
      if (!link || !link.pixelConfig) {
        return res.status(404).json({ success: false, error: 'Pixel configuration not found' });
      }

      const config = link.pixelConfig;
      const inlineTestCode = typeof req.body?.testEventCode === 'string' ? req.body.testEventCode.trim() : '';
      if (inlineTestCode && !/^[A-Za-z0-9_-]{3,40}$/.test(inlineTestCode)) {
        return res.status(400).json({
          success: false,
          error: 'Test Event Code must be 3-40 alphanumeric, dash, or underscore characters (e.g. TEST12345)'
        });
      }

      if (inlineTestCode && req.body?.saveTestEventCode === true && inlineTestCode !== (config.testEventCode || '')) {
        await prisma.trafficPixelConfig.update({
          where: { id: config.id },
          data: { testEventCode: inlineTestCode }
        });
      }

      const effectiveMasterTestCode = inlineTestCode || config.testEventCode || undefined;
      const additionalTestTarget = Array.isArray(config.capiDestinations)
        ? config.capiDestinations.some((target: any) =>
          target?.enabled === true &&
          typeof target.pixelId === 'string' &&
          Boolean(target.tokenEnc) &&
          Boolean(target.testEventCode)
        )
        : false;
      if (
        config.activePlatform === 'google' ||
        !config.masterPixelId ||
        !config.enableCapi ||
        !(config.capiTokenEnc && effectiveMasterTestCode) &&
        !additionalTestTarget
      ) {
        return res.status(400).json({
          success: false,
          error: 'Enable CAPI and configure at least one destination with an access token and its dataset Test Event Code'
        });
      }

      const eventName = typeof req.body?.eventName === 'string' ? req.body.eventName.trim() : 'Lead';
      if (!/^[A-Za-z][A-Za-z0-9 _-]{0,49}$/.test(eventName)) {
        return res.status(400).json({ success: false, error: 'Event name must be 1-50 characters and start with a letter' });
      }

      const includeSampleMatchData = req.body?.includeSampleMatchData !== false;
      const testValue = Number(req.body?.value);
      const testCurrency = typeof req.body?.currency === 'string' && req.body.currency.trim()
        ? req.body.currency.trim().toUpperCase().slice(0, 8)
        : 'USD';
      const ipResolution = TrustedIpResolver.resolve(req, { allowBodyIp: false });

      const result = await CapiDispatcherService.ingestAndDispatch({
        slug: link.slug,
        eventName,
        eventId: `test_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
        eventSourceUrl: link.fallbackUrl,
        clientIp: ipResolution.ip,
        userAgent: req.get('user-agent') || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) 180-Test-Event/1.0',
        customData: {
          content_name: 'Pixel Manager Test Event',
          currency: testCurrency,
          value: Number.isFinite(testValue) && testValue >= 0 ? testValue : (eventName === 'Purchase' ? 49.99 : 0),
        },
        userData: includeSampleMatchData
          ? {
              email: 'capi-test@example.com',
              phone: '+14155550199',
              firstName: 'Test',
              lastName: 'Verification',
              city: 'San Francisco',
              state: 'CA',
              postalCode: '94105',
              country: 'US',
              externalId: `td_test_${link.slug}_${Date.now()}`,
              fbp: `fb.1.${Date.now()}.1234567890`,
            }
          : {},
        browserFired: false,
        testEventCode: effectiveMasterTestCode,
        isTestEvent: true
      });
      return res.status(result.success ? 200 : 502).json(result);
    } catch (error: any) {
      console.error('[TrafficDirectorController.sendPixelTestEvent]', error);
      return res.status(500).json({ success: false, error: error.message || 'Failed to send pixel test event' });
    }
  }

  static async handlePixel180PayWebhook(req: Request, res: Response) {
    const rawBody = Buffer.isBuffer((req as any).rawBody)
      ? (req as any).rawBody.toString('utf8')
      : '';
    const signatureHeader = req.headers['x-180-signature'];
    const timestampHeader = req.headers['x-180-timestamp'];
    const signature = typeof signatureHeader === 'string' ? signatureHeader : '';
    const timestamp = typeof timestampHeader === 'string' ? timestampHeader : undefined;

    try {
      const result = await PixelPaymentWebhookService.handle(rawBody, signature, timestamp);
      const dispatch = result.dispatch as { success?: boolean } | undefined;
      const success = dispatch?.success !== false;
      return res.status(success ? 200 : 502).json({
        success,
        result,
        ...(success ? {} : { error: 'Payment verified, but Meta Purchase delivery failed.' })
      });
    } catch (error: unknown) {
      const statusCode = error instanceof PixelPaymentWebhookError
        ? error.statusCode
        : 500;
      const message = error instanceof Error ? error.message : 'Webhook processing failed';
      console.error('[TrafficDirectorController.handlePixel180PayWebhook]', message);
      return res.status(statusCode).json({ success: false, error: message });
    }
  }

  // ─── Developer API Keys (`td_live_...`) ─────────────────────────────────
  static async listDeveloperKeys(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const keys = await DeveloperApiKeyService.listKeys(userId);
      return res.json({ success: true, data: { keys } });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Failed to list API keys' });
    }
  }

  static async createDeveloperKey(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { name, scopes } = req.body || {};
      const result = await DeveloperApiKeyService.createKey(userId, { name, scopes });
      return res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to create API key' });
    }
  }

  static async revokeDeveloperKey(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await DeveloperApiKeyService.revokeKey(userId, String(req.params.keyId));
      return res.json({ success: true, message: 'API key revoked' });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to revoke API key' });
    }
  }

  // ─── 1-Click Installable WordPress Plugin (.zip) ────────────────────────
  static async downloadWordPressPluginZip(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);
      const { link } = await TrafficLinksService.getLinkById(userId, linkId);
      const apiKeyHint = typeof req.query.apiKey === 'string' ? req.query.apiKey.trim() : '';

      const host = (req.get('x-forwarded-host') || req.get('host') || 'api.180trafficdirector.pro').split(',')[0].trim();
      const proto = host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https';
      const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
      const edgeMode = typeof req.query.edge === 'string' ? req.query.edge.trim().toLowerCase() : '';
      const configuredEdgeBase = (process.env.TRAFFIC_DIRECTOR_EDGE_EVAL_BASE_URL || '').trim().replace(/\/+$/, '');
      const publicEdgeWebUrl = (process.env.PUBLIC_EDGE_WEB_URL || '').trim().replace(/\/+$/, '');
      const resolvedConfiguredEvalBase =
        configuredEdgeBase || (publicEdgeWebUrl ? `${publicEdgeWebUrl}/api/v1/traffic-director/evaluate` : '');
      const evaluateUrl = !isLocal && edgeMode === 'cloudflare'
        ? `https://180trafficdirector.pro/api/v1/traffic-director/evaluate/${encodeURIComponent(link.slug)}`
        : (!isLocal && edgeMode !== 'origin' && resolvedConfiguredEvalBase
            ? `${resolvedConfiguredEvalBase}/${encodeURIComponent(link.slug)}`
            : `${proto}://${host}/evaluate/${encodeURIComponent(link.slug)}`);
      const safeHostedUrl = `${proto}://${host}/r/_proxy/safe/${encodeURIComponent(link.slug)}`;

      const { filename, buffer } = WordPressPluginBuilderService.buildPluginZip({
        slug: link.slug,
        linkName: link.name,
        evaluateUrl,
        safeHostedUrl,
        apiKeyPlaceholder: apiKeyHint,
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(buffer);
    } catch (error: any) {
      const status = String(error?.message || '').includes('not found') ? 404 : 400;
      return res.status(status).json({ success: false, error: error?.message || 'Failed to build WordPress plugin archive' });
    }
  }

  // ─── Destination Health Monitor & Webhook Alerts ────────────────────────
  static async getMonitorOverview(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { links } = await TrafficLinksService.getLinks(userId, { page: 1, limit: 100 });
      const webhooks = await DestinationHealthMonitorService.listWebhooks(userId);
      const snapshots = (links || []).map((l: any) => ({
        linkId: l.id,
        slug: l.slug,
        name: l.name,
        fallbackUrl: l.fallbackUrl,
        health: DestinationHealthMonitorService.getLinkHealthSnapshot(l.id),
      }));
      return res.json({ success: true, data: { links: snapshots, webhooks } });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Failed to load health monitor' });
    }
  }

  static async checkLinkMonitorHealth(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const linkId = String(req.params.linkId);
      const { link } = await TrafficLinksService.getLinkById(userId, linkId);
      const targetUrl = String(req.body?.url || link.rules?.[0]?.destinationUrl || link.fallbackUrl || '');
      const result = await DestinationHealthMonitorService.checkDestinationHealth(link.id, targetUrl, {
        userId,
        skipTls: Boolean(req.body?.skipTls),
      });
      return res.json({ success: true, data: result });
    } catch (error: any) {
      const status = String(error?.message || '').includes('not found') ? 404 : 400;
      return res.status(status).json({ success: false, error: error?.message || 'Health check failed' });
    }
  }

  static async listMonitorWebhooks(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const webhooks = await DestinationHealthMonitorService.listWebhooks(userId);
      return res.json({ success: true, data: { webhooks } });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Failed to list webhooks' });
    }
  }

  static async createMonitorWebhook(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const result = await DestinationHealthMonitorService.addWebhook(userId, req.body || {});
      return res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to create alert webhook' });
    }
  }

  static async deleteMonitorWebhook(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await DestinationHealthMonitorService.deleteWebhook(userId, String(req.params.webhookId));
      return res.json({ success: true, message: 'Webhook removed' });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to delete webhook' });
    }
  }

  // ─── Agency Workspace RBAC & Team Seats ─────────────────────────────────
  static async listTeamMembers(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const members = await WorkspaceRbacService.listMembers(userId);
      return res.json({ success: true, data: { members } });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Failed to list workspace members' });
    }
  }

  static async inviteTeamMember(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const member = await WorkspaceRbacService.inviteMember(userId, req.body || {});
      return res.status(201).json({ success: true, data: { member } });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to invite team member' });
    }
  }

  static async updateTeamMemberRole(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const member = await WorkspaceRbacService.updateMemberRole(userId, String(req.params.memberId), req.body?.role);
      return res.json({ success: true, data: { member } });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to update member role' });
    }
  }

  static async removeTeamMember(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await WorkspaceRbacService.removeMember(userId, String(req.params.memberId));
      return res.json({ success: true, message: 'Team member removed' });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to remove team member' });
    }
  }

  // ─── Reference Catalogs & Geographic Search ─────────────────────────────────
  static async getCatalogOptions(_req: Request, res: Response) {
    try {
      const data = ReferenceCatalogService.getCatalogBundle();
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.json({ success: true, data });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Failed to load catalog options' });
    }
  }

  static async searchGeoCatalog(req: Request, res: Response) {
    try {
      const type = String(req.query.type || 'city').toLowerCase();
      const country = req.query.country ? String(req.query.country) : undefined;
      const state = req.query.state ? String(req.query.state) : undefined;
      const q = req.query.q ? String(req.query.q) : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 50;

      const items = type === 'region' || type === 'state'
        ? ReferenceCatalogService.searchRegions({ country, q, limit })
        : ReferenceCatalogService.searchCities({ country, state, q, limit });

      return res.json({ success: true, data: { items, count: items.length } });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Failed to search geo catalog' });
    }
  }

  static async searchOsmPlaces(req: Request, res: Response) {
    try {
      const q = String(req.query.q || '');
      const limit = req.query.limit ? Number(req.query.limit) : 10;
      const items = await ReferenceCatalogService.searchOsmPlaces(q, limit);
      return res.json({ success: true, data: { items, count: items.length } });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Failed to query places' });
    }
  }

  // ─── 16-Dimension Statistics Aggregator ─────────────────────────────────────
  static async getLinkDimensionAnalytics(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { linkId } = req.params;
      const { dim, timeRange, startDate, endDate, limit } = req.query;
      const data = await TrafficAnalyticsService.getLinkDimensionAnalytics(
        String(linkId),
        userId,
        String(dim || 'date'),
        {
          timeRange: (timeRange as any) || 'all',
          startDate: startDate ? String(startDate) : undefined,
          endDate: endDate ? String(endDate) : undefined,
          limit: limit ? Number(limit) : undefined,
        }
      );
      return res.json({ success: true, data });
    } catch (error: any) {
      const msg = String(error?.message || '');
      const status = msg.includes('Unauthorized') ? 403 : msg.includes('not found') ? 404 : 500;
      return res.status(status).json({ success: false, error: msg || 'Failed to compute dimension analytics' });
    }
  }

  // ─── Reusable Global Filter Lists ───────────────────────────────────────────
  static async listFilterLists(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const lists = await FilterListsService.listFilterLists(userId);
      return res.json({ success: true, data: { lists } });
    } catch (error: any) {
      return res.status(401).json({ success: false, error: error?.message || 'Failed to load filter lists' });
    }
  }

  static async getFilterListById(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const list = await FilterListsService.getFilterListById(String(req.params.listId), userId);
      return res.json({ success: true, data: { list } });
    } catch (error: any) {
      const msg = String(error?.message || '');
      return res.status(msg.includes('not found') ? 404 : 400).json({ success: false, error: msg });
    }
  }

  static async createFilterList(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const list = await FilterListsService.createFilterList(req.body || {}, userId);
      return res.status(201).json({ success: true, data: { list } });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to create filter list' });
    }
  }

  static async updateFilterList(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const list = await FilterListsService.updateFilterList(String(req.params.listId), req.body || {}, userId);
      TrafficLinksService.invalidateLinkCache();
      return res.json({ success: true, data: { list } });
    } catch (error: any) {
      const msg = String(error?.message || '');
      return res.status(msg.includes('not found') ? 404 : 400).json({ success: false, error: msg });
    }
  }

  static async deleteFilterList(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      await FilterListsService.deleteFilterList(String(req.params.listId), userId);
      TrafficLinksService.invalidateLinkCache();
      return res.json({ success: true, message: 'Filter list deleted' });
    } catch (error: any) {
      const msg = String(error?.message || '');
      return res.status(msg.includes('not found') ? 404 : 400).json({ success: false, error: msg });
    }
  }

  static async attachFilterListsToLink(req: Request, res: Response) {
    try {
      const userId = await TrafficDirectorController.getUserId(req);
      const { linkId } = req.params;
      const filterListIds = Array.isArray(req.body?.filterListIds) ? req.body.filterListIds : [];
      const result = await FilterListsService.attachFilterListsToLink(String(linkId), filterListIds, userId);
      TrafficLinksService.invalidateLinkCache(result.link.slug, result.link.customDomain || undefined);
      return res.json({ success: true, data: { attachedCount: result.attachedCount } });
    } catch (error: any) {
      const msg = String(error?.message || '');
      return res.status(msg.includes('Unauthorized') ? 403 : 400).json({ success: false, error: msg });
    }
  }
}
