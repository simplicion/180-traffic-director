export type ConditionType = 
  | 'geo_country' 
  | 'geo_postal_code'
  | 'geo_region'
  | 'geo_city' 
  | 'geo_timezone'
  | 'device_type' 
  | 'os' 
  | 'browser' 
  | 'referrer'
  | 'sec_ch_ua'
  | 'ip_address'
  | 'header' 
  | 'query_param' 
  | 'bot_status' 
  | 'time_range' 
  | 'language'
  | 'network_type'       // residential, datacenter, cellular, vpn
  | 'asn_provider'       // AWS, GOOGLE_CLOUD, AZURE, DIGITALOCEAN, HETZNER, ORACLE, etc.
  | 'isp_provider'       // Jio, Airtel, Comcast, Verizon, AT&T, Vodafone, etc.
  | 'spy_service'        // AdPlexity, SpyOver, Anstrex, Dropispy, BigSpy, etc.
  | 'vpn_status'         // vpn, proxy, tor, clean
  | 'threat_list'        // system or custom threat blacklist/whitelist
  | 'timezone_delta'     // browser vs IP timezone mismatch
  | 'touch_support'      // boolean (mobile with touchpoints vs emulated)
  | 'gpu_renderer'       // checks against SwiftShader software renderer
  | 'battery_valid'      // checks against static 100% cloud test runners
  | 'traffic_channel'    // Meta Ads, Instagram, Google Ads, TikTok Ads, Organic Search, Direct
  | 'click_id'           // fbclid, gclid, ttclid, wbraid, gbraid, any
  | 'fraud_score'        // weighted 0-100 risk score
  | 'sec_fetch_site'     // cross-site, same-origin, same-site, none
  | 'utm_source'
  | 'utm_medium'
  | 'utm_campaign'
  | 'utm_content'
  | 'utm_term'
  | 'utm_id'
  | 'custom_utm'
  | 'device_brand'
  | 'connection_type'
  | 'referrer_domain'
  | 'ip_clicks_1m'
  | 'ip_clicks_24h'
  | 'subnet_clicks_1m';

export type ConditionOperator = 
  | 'equals' 
  | 'not_equals' 
  | 'contains' 
  | 'not_contains' 
  | 'in' 
  | 'not_in' 
  | 'regex' 
  | 'exists' 
  | 'not_exists'
  | 'starts_with'
  | 'greater_than'
  | 'less_than'
  | 'between';

export interface RuleCondition {
  type: ConditionType;
  operator: ConditionOperator;
  key?: string; // for custom header or query param name
  value: any;
}

export interface ExtractedSignals {
  ipAddress: string;
  country: string;
  city: string;
  postalCode?: string;
  region?: string;
  timezone?: string;
  clientTimezone?: string;
  hasTimezoneDelta?: boolean;
  deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown';
  deviceBrand?: string;
  deviceModel?: string;
  os: string;
  osVersion?: string;
  browser: string;
  browserVersion?: string;
  userAgent: string;
  referrer: string;
  isBot: boolean;
  botName?: string;
  isSpyService?: boolean;
  spyServiceName?: string;
  isVpn?: boolean;
  vpnReason?: string;
  isTor?: boolean;
  isp?: string;
  language: string;
  networkType: 'residential' | 'datacenter' | 'cellular' | 'vpn' | 'unknown';
  connectionType?: string;
  connectionEffectiveType?: string;
  connectionDownlink?: number;
  connectionRtt?: number;
  asn?: string;
  asnOrg?: string;
  touchPoints?: number;
  gpuRenderer?: string;
  batteryLevel?: number;
  isEmulated?: boolean;
  isWebdriver?: boolean;
  isPrefetch?: boolean;
  ipTrustSource?: string;
  screenWidth?: number;
  screenHeight?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  devicePixelRatio?: number;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  secFetchSite?: string;
  secFetchMode?: string;
  secFetchDest?: string;
  entryDomain?: string;
  requestPath?: string;
  landingUrl?: string;
  pageTitle?: string;
  integrationMethod?: string;
  requestType?: string;
  visitSessionId?: string;
  externalId?: string;
  ipClicks1m?: number;
  ipClicks24h?: number;
  subnetClicks1m?: number;
  linkGraceCount?: number;
  velocityBurst?: boolean;
  networkIntelligence?: {
    ip: string;
    ipVersion: 4 | 6 | null;
    specialRange: string | null;
    asn?: number;
    organization?: string;
    isp?: string;
    connectionType: string;
    hosting: boolean | null;
    vpn: boolean | null;
    tor: boolean | null;
    proxy: boolean | null;
    residentialProxy: boolean | null;
    confidence: number;
    sources: string[];
    datasetVersion: string;
    observedAt: string;
  };
  headers: Record<string, string | string[] | undefined>;
  queryParams: Record<string, any>;
  timestamp: Date;
}

export type TrafficActionType = 
  | 'redirect_302' 
  | 'redirect_301' 
  | 'redirect_307' 
  | 'rewrite'
  | 'proxy_safe_page'
  | 'proxy_target_offer'
  | 'js_replace';

export interface TrafficAssessment {
  assessmentId: string;
  classification: 'human_likely' | 'automated_likely' | 'suspicious' | 'unknown';
  riskScore: number;
  confidence: number;
  signals: {
    network: number;
    request: number;
    behavior: number;
    security: number;
  };
  reasons: string[];
  assessedAt: string;
  modelVersion: string;
  datasetVersion: string;
}

export interface FilterEvaluationRecord {
  name: string;
  status: 'pass' | 'fail' | 'skip';
  detail?: string;
}

export interface EvaluationResult {
  matchedRuleId: string | null;
  matchedRuleName: string | null;
  destinationUrl: string;
  actionType: TrafficActionType;
  targetSourceMode?: 'url' | 'local_file' | 'hosted_html';
  targetLocalPath?: string | null;
  targetHtml?: string | null;
  targetHostedUrl?: string;
  defaultAction?: 'route_safe' | 'route_target' | 'block_403';
  responseStatus?: number;
  isFallback: boolean;
  evaluationLatencyMs: number;
  signals: ExtractedSignals;
  warmupBlocked?: boolean;
  graceAllowed?: boolean;
  datacenterBlocked?: boolean;
  rampUpApplied?: boolean;
  threatBlocked?: boolean;
  threatReason?: string;
  threatFeedMatched?: string;
  safePageHostedUrl?: string;
  filterPassedCount?: number;
  filterTotalCount?: number;
  filterSummary?: string;
  filterEvaluations?: FilterEvaluationRecord[];
  assessment?: TrafficAssessment;
  warnings?: string[];
}

export interface LinkThreatFeedsConfig {
  meta_reviewers: boolean;
  google_compliance: boolean;
  tiktok_qa: boolean;
  spy_scrapers: boolean;
  tor_network: boolean;
  cloud_datacenters: boolean;
  [key: string]: boolean;
}

export const DEFAULT_LINK_THREAT_FEEDS: LinkThreatFeedsConfig = {
  meta_reviewers: true,
  google_compliance: true,
  tiktok_qa: true,
  spy_scrapers: true,
  tor_network: true,
  cloud_datacenters: true,
};

export interface CustomThreatEntry {
  id: string;
  userId?: string;
  name?: string;
  type: 'ip' | 'cidr' | 'asn' | 'user_agent';
  value: string;
  action?: 'block' | 'allow';
  mode?: 'blacklist' | 'whitelist';
  note?: string;
  description?: string;
  createdAt: string;
}

export interface ThreatCheckResult {
  isThreat: boolean;
  isWhitelisted?: boolean;
  matchedFeed?: string;
  reason?: string;
}

export type TrafficIntegrationMode =
  | 'smart_link'
  | 'wordpress_plugin'
  | 'php_gateway'
  | 'script_tag'
  | 'pixel_only';

export type StarterRulePresetKey =
  | 'none'
  | 'tiktok_mobile'
  | 'meta_buyers'
  | 'google_buyers'
  | 'all_humans';

export interface CreateTrafficLinkDTO {
  userId?: string;
  name: string;
  slug: string;
  description?: string;
  fallbackUrl: string;
  customDomain?: string;
  tags?: string[];
  warmupUntil?: Date | string | null;
  rampUpEnabled?: boolean;
  rampUpDurationHours?: number;
  shieldMode?: 'server' | 'client_shield' | 'hybrid';
  integrationMode?: TrafficIntegrationMode | null;
  starterRulePreset?: StarterRulePresetKey;
  targetUrl?: string;
  targetActionType?: string;
  targetSourceMode?: 'url' | 'local_file' | 'hosted_html';
  targetLocalPath?: string | null;
  datacenterBlocked?: boolean;
  safePageProxyMode?: boolean;
  safePageSourceMode?: 'url' | 'local_file' | 'hosted_html';
  safePageLocalPath?: string | null;
  reviewMode?: boolean;
  safePageHtml?: string | null;
  flowLabel?: string | null;
  purposeDescription?: string | null;
  trafficSourcePreset?: string;
  defaultAction?: 'route_safe' | 'route_target' | 'block_403';
  blockIpv6?: boolean;
  blockWithoutIsp?: boolean;
  blockBlankReferrer?: boolean;
  blockUnknownBot?: boolean;
  timezoneMismatchFlag?: boolean;
  underAttackMode?: boolean;
  gracePeriodClicks?: number;
  gracePeriodMode?: 'safe_first' | 'allow_before_filter';
  referrerFilterMode?: 'disabled' | 'allow_only' | 'block_listed';
  referrerDomains?: string[];
  requiredUtmKeys?: string[];
  filterListIds?: string[];
  threatFeeds?: LinkThreatFeedsConfig | Record<string, boolean>;
  customThreatList?: CustomThreatEntry[];
}

export interface UpdateTrafficLinkDTO {
  name?: string;
  slug?: string;
  description?: string;
  fallbackUrl?: string;
  customDomain?: string;
  tags?: string[];
  isActive?: boolean;
  warmupUntil?: Date | string | null;
  rampUpEnabled?: boolean;
  rampUpDurationHours?: number;
  shieldMode?: 'server' | 'client_shield' | 'hybrid';
  integrationMode?: TrafficIntegrationMode | null;
  datacenterBlocked?: boolean;
  safePageProxyMode?: boolean;
  safePageSourceMode?: 'url' | 'local_file' | 'hosted_html';
  safePageLocalPath?: string | null;
  reviewMode?: boolean;
  safePageHtml?: string | null;
  flowLabel?: string | null;
  purposeDescription?: string | null;
  trafficSourcePreset?: string;
  defaultAction?: 'route_safe' | 'route_target' | 'block_403';
  blockIpv6?: boolean;
  blockWithoutIsp?: boolean;
  blockBlankReferrer?: boolean;
  blockUnknownBot?: boolean;
  timezoneMismatchFlag?: boolean;
  underAttackMode?: boolean;
  gracePeriodClicks?: number;
  gracePeriodMode?: 'safe_first' | 'allow_before_filter';
  referrerFilterMode?: 'disabled' | 'allow_only' | 'block_listed';
  referrerDomains?: string[];
  requiredUtmKeys?: string[];
  filterListIds?: string[];
  threatFeeds?: LinkThreatFeedsConfig | Record<string, boolean>;
  customThreatList?: CustomThreatEntry[];
}

export interface CreateTrafficRuleDTO {
  linkId: string;
  name: string;
  priority?: number;
  destinationUrl: string;
  actionType?: TrafficActionType;
  targetSourceMode?: 'url' | 'local_file' | 'hosted_html';
  targetLocalPath?: string | null;
  targetHtml?: string | null;
  splitGroup?: string | null;
  conditions: RuleCondition[];
  weight?: number;
  isActive?: boolean;
}

export interface UpdateTrafficRuleDTO {
  name?: string;
  priority?: number;
  destinationUrl?: string;
  actionType?: TrafficActionType;
  targetSourceMode?: 'url' | 'local_file' | 'hosted_html';
  targetLocalPath?: string | null;
  targetHtml?: string | null;
  splitGroup?: string | null;
  conditions?: RuleCondition[];
  weight?: number;
  isActive?: boolean;
}

// ─── Analytics & Telemetry Types ──────────────────────────────────────────────

export type AnalyticsTimeRange = 'today' | 'yesterday' | '24h' | '7d' | '30d' | 'this_month' | 'all' | 'custom';

export interface TrafficAnalyticsQueryOptions {
  timeRange?: AnalyticsTimeRange;
  startDate?: string | Date;
  endDate?: string | Date;
  country?: string;
  routingAction?: 'all' | 'target_offer' | 'safe_page' | 'bot' | 'datacenter';
  trafficChannel?: string;
  clickIdType?: string;
  asn?: string;
  integrationMethod?: string;
  uniqueOnly?: boolean;
  minFraudScore?: number;
  isBot?: boolean;
  deviceType?: string;
  limit?: number;
  page?: number;
}

export interface TrafficAnalyticsKPIs {
  totalViews: number;
  uniqueViews: number;
  repeatViews: number;
  targetViews: number;
  safeViews: number;
  targetRate: number; // percentage 0-100
  botViews: number;
  botRate: number; // percentage 0-100
  datacenterViews: number;
  datacenterRate: number; // percentage 0-100
  vpnTorViews: number;
  spyViews: number;
  spoofedTzViews: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs?: number;
  avgFraudScore: number;
  attributedClickIdRate: number; // percentage 0-100
  totalConversions: number;
  capiConversions: number;
  avgActiveDwellMs?: number;
  avgScrollDepthPct?: number;
  adBlockerRate?: number;
  returningVisitorRate?: number;
  // Period-over-period comparison deltas
  viewsDeltaPct?: number | null;
  targetViewsDeltaPct?: number | null;
  safeViewsDeltaPct?: number | null;
  targetRateDeltaPct?: number | null;
  botRateDeltaPct?: number | null;
}

export interface TrafficSourceStat {
  channel: string;
  referrerDomain: string;
  utmSource: string;
  utmCampaign: string;
  clickIdType: string;
  total: number;
  uniqueHits: number;
  target: number;
  bots: number;
  targetRatePct: number;
  avgFraudScore: number;
  conversions?: number;
}

export interface TrafficIspStat {
  asn: string;
  asnOrg: string;
  isp: string;
  networkType: string;
  total: number;
  target: number;
  bots: number;
  targetRatePct: number;
  avgFraudScore: number;
  conversions?: number;
}

export interface TrafficRuleDeliveryStat {
  ruleName: string;
  actionType: string;
  integrationMethod: string;
  total: number;
  target: number;
  targetRatePct: number;
}

export interface TrafficHeatmapCell {
  dow: number; // 0 = Sun .. 6 = Sat
  hour: number; // 0..23
  total: number;
  target: number;
  bots: number;
}

export interface TrafficGeoCityStat {
  country: string;
  flag: string;
  region: string;
  city: string;
  total: number;
  target: number;
  spoofedTz: number;
  targetRatePct: number;
}

export interface TrafficTimeseriesPoint {
  time: string;
  timestamp: number;
  label: string;
  total: number;
  target: number;
  safe: number;
  bot: number;
  datacenter: number;
}

export interface TrafficCloakingReason {
  reasonKey: string;
  label: string;
  description: string;
  count: number;
  percentage: number;
  category: 'target' | 'safe' | 'blocked';
  color: string;
}

export interface TrafficCountryStat {
  code: string;
  name: string;
  flag: string;
  total: number;
  target: number;
  safe: number;
  targetRatePct: number;
  percentage: number;
}

export interface TrafficBreakdownItem {
  name: string;
  count: number;
  percentage: number;
  iconName?: string;
  color?: string;
}

export interface LinkAnalyticsResponse {
  linkId?: string;
  linkName?: string;
  slug?: string;
  fallbackUrl?: string;
  timeRange: AnalyticsTimeRange;
  startDate: string;
  endDate: string;
  kpis: TrafficAnalyticsKPIs;
  timeseries: TrafficTimeseriesPoint[];
  cloakingReasons: TrafficCloakingReason[];
  countryDistribution: TrafficCountryStat[];
  deviceBreakdown: TrafficBreakdownItem[];
  osBreakdown: TrafficBreakdownItem[];
  browserBreakdown: TrafficBreakdownItem[];
  referrerBreakdown: TrafficBreakdownItem[];
  asnBreakdown: TrafficBreakdownItem[];
  sourceAttribution?: TrafficSourceStat[];
  ispBreakdown?: TrafficIspStat[];
  ruleDeliveryBreakdown?: TrafficRuleDeliveryStat[];
  hourlyHeatmap?: TrafficHeatmapCell[];
  geoCityBreakdown?: TrafficGeoCityStat[];
  postalBreakdown?: Array<{
    postalCode: string;
    country: string;
    flag: string;
    city: string;
    total: number;
    target: number;
    targetRatePct: number;
  }>;
  utmBreakdown?: Array<{
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
    utmContent: string;
    utmTerm: string;
    total: number;
    target: number;
    bots: number;
    targetRatePct: number;
  }>;
  adHierarchyBreakdown?: Array<{
    campaignId: string;
    adsetId: string;
    adId: string;
    total: number;
    target: number;
    bots: number;
  }>;
  techTelemetry?: {
    resolutions: TrafficBreakdownItem[];
    connectionSpeeds: TrafficBreakdownItem[];
    landingPages: Array<{ path: string; title: string; total: number; target: number }>;
    adNetworks: TrafficBreakdownItem[];
  };
}

// ==========================================
// UNIVERSAL MULTI-PLATFORM PIXEL & CAPI TYPES
// ==========================================

export type AdvertisingPlatformMode = 'meta' | 'google' | 'both';

export type PixelTriggerType = 'auto_intent' | 'page_load' | 'form_submit' | 'click' | 'element_visible' | 'url_match' | 'custom_js';

export interface PixelEventDto {
  id?: string;
  eventName: string; // Lead, Purchase, AddToCart, ViewContent, CompleteRegistration, etc.
  triggerType: PixelTriggerType;
  selector?: string;
  urlPattern?: string;
  eventValueKey?: string;
  currency?: string;
  isEnabled?: boolean;
}

export interface CapiDestinationInput {
  pixelId: string;
  accessToken?: string;
  testEventCode?: string;
  eventNames: string[];
  enabled: boolean;
}

export interface CapiDestinationResponse {
  pixelId: string;
  hasAccessToken?: boolean;
  accessTokenMasked?: string;
  testEventCode?: string;
  hasTestEventCode?: boolean;
  eventNames: string[];
  enabled: boolean;
}

export const ALL_META_USER_DATA_FIELDS = [
  'em',
  'ph',
  'fn',
  'ln',
  'ct',
  'st',
  'zp',
  'country',
  'ge',
  'db',
  'external_id',
  'subscription_id',
  'client_ip_address',
  'client_user_agent',
  'fbp',
  'fbc',
] as const;

export type MetaUserDataField = (typeof ALL_META_USER_DATA_FIELDS)[number];

export interface UpsertPixelConfigDto {
  linkId: string;
  activePlatform?: AdvertisingPlatformMode;
  
  // Meta Ads Configuration
  masterPixelId?: string | null;
  backupPixelIds?: string[];
  capiToken?: string;
  capiDestinations?: CapiDestinationInput[];
  masterCapiEventNames?: string[];
  capiSendAllEvents?: boolean;
  capiUserDataFields?: string[];
  testEventCode?: string;
  enableCapi?: boolean;
  enableLdu?: boolean;

  // Google Ads Configuration
  googleConversionId?: string | null;
  googleConversionLabels?: Record<string, string> | null;
  enableGoogleEnhancedConversions?: boolean;
  enableGoogleConsentMode?: boolean;
  googleDefaultConsent?: 'granted' | 'denied';

  // Shared Behaviors & Triggers
  fireOnBots?: boolean;
  trackPageViews?: boolean;
  trackOutbound?: boolean;
  autoInjectPixel?: boolean;
  events?: PixelEventDto[];
}

export interface PixelConfigResponse {
  id: string;
  linkId: string;
  userId: string;
  activePlatform: AdvertisingPlatformMode;

  // Meta Ads Configuration
  masterPixelId: string | null;
  backupPixelIds: string[];
  hasCapiToken: boolean;
  capiDestinations: CapiDestinationResponse[];
  masterCapiEventNames: string[];
  capiSendAllEvents: boolean;
  capiUserDataFields: string[];
  testEventCode?: string | null;
  enableCapi: boolean;
  enableLdu: boolean;

  // Google Ads Configuration
  googleConversionId: string | null;
  googleConversionLabels: Record<string, string> | null;
  enableGoogleEnhancedConversions: boolean;
  enableGoogleConsentMode: boolean;
  googleDefaultConsent: string;

  // Shared Behaviors & Triggers
  fireOnBots: boolean;
  trackPageViews: boolean;
  trackOutbound: boolean;
  autoInjectPixel: boolean;
  events: PixelEventDto[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CapiUserData {
  em?: string[]; // SHA-256 hashed email
  ph?: string[]; // SHA-256 hashed phone
  client_ip_address?: string;
  client_user_agent?: string;
  fbp?: string;
  fbc?: string;
  country?: string[];
  fn?: string[]; // First Name
  ln?: string[]; // Last Name
  ct?: string[]; // City
  st?: string[]; // State / Province
  zp?: string[]; // Postal Code
  external_id?: string[];
  ge?: string[]; // SHA-256 hashed gender
  db?: string[]; // SHA-256 hashed YYYYMMDD date of birth
  subscription_id?: string;
}

export interface GoogleEnhancedUserData {
  email?: string;
  phone_number?: string;
  first_name?: string;
  last_name?: string;
  street?: string;
  city?: string;
  region?: string;
  postal_code?: string;
  country?: string;
}

export interface CapiCustomData {
  value?: number;
  currency?: string;
  content_name?: string;
  content_category?: string;
  content_ids?: string[];
  contents?: Array<{ id: string; quantity: number; item_price?: number }>;
  order_id?: string;
  status?: string;
  [key: string]: any;
}

export interface CapiEventPayload {
  event_name: string;
  event_time: number;
  event_id: string; // Shared browser/server deduplication key
  event_source_url: string;
  action_source: 'website' | 'app' | 'system_generated';
  user_data: CapiUserData;
  custom_data?: CapiCustomData;
  opt_out?: boolean;
  original_event_data?: Record<string, unknown>;
}
