"use client";

import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  ShieldCheck, 
  ShieldAlert, 
  X, 
  Zap, 
  Check, 
  Plus, 
  Trash2, 
  AlertTriangle, 
  Globe, 
  Radio, 
  Terminal,
  Lock,
  Unlock,
  Sparkles,
  Server,
  Layers,
  ArrowRight,
  RefreshCw,
  Flame,
  Crosshair
} from 'lucide-react';
import { LogoLoader, UniversalDateTimePicker } from '@workspace/ui';
import CustomSelect from '@/components/ui/CustomSelect';
import InfoTooltip from '@/components/ui/InfoTooltip';
import api, { getApiBase } from '@/lib/api';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';

interface CustomThreatEntry {
  id: string;
  type: 'ip' | 'cidr' | 'asn' | 'user_agent';
  value: string;
  action: 'block' | 'allow';
  note?: string;
  createdAt: string;
}

interface ThreatFeedsState {
  meta_reviewers: boolean;
  google_compliance: boolean;
  tiktok_qa: boolean;
  spy_scrapers: boolean;
  tor_network: boolean;
  cloud_datacenters: boolean;
  [key: string]: boolean;
}

const DEFAULT_FEEDS: ThreatFeedsState = {
  meta_reviewers: true,
  google_compliance: true,
  tiktok_qa: true,
  spy_scrapers: true,
  tor_network: true,
  cloud_datacenters: true,
};

const SYSTEM_FEED_METADATA = [
  {
    key: 'meta_reviewers' as const,
    name: 'Meta Ad Reviewers & Dublin QA',
    category: 'COMPLIANCE',
    description: 'Internal Meta review teams, Dublin QA subnets, and automated ad compliance verification crawlers.',
    signatureCount: '42+ Signatures',
    badgeColor: 'border-violet-500/30 text-violet-600 bg-violet-500/10'
  },
  {
    key: 'google_compliance' as const,
    name: 'Google AdsBot & Policy Scanners',
    category: 'COMPLIANCE',
    description: 'Google LLC ad destination reviewers, automated landing page policy evaluators, and AdsBot crawlers.',
    signatureCount: '38+ Signatures',
    badgeColor: 'border-emerald-500/30 text-emerald-500 bg-emerald-500/10'
  },
  {
    key: 'tiktok_qa' as const,
    name: 'TikTok Ads QA Review Team',
    category: 'COMPLIANCE',
    description: 'ByteDance moderation and compliance teams operating out of Singapore, Dublin, and US testing clusters.',
    signatureCount: '16+ Signatures',
    badgeColor: 'border-purple-500/30 text-purple-500 bg-purple-500/10'
  },
  {
    key: 'spy_scrapers' as const,
    name: 'Spy Services (AdPlexity, SpyOver, Anstrex)',
    category: 'SPY TOOLS',
    description: 'Hosting networks and automated scrapers dedicated to stealing competitor creatives and cloaked offers.',
    signatureCount: '65+ Signatures',
    badgeColor: 'border-amber-500/30 text-amber-500 bg-amber-500/10'
  },
  {
    key: 'tor_network' as const,
    name: 'Tor Anonymity Exit Nodes',
    category: 'ANONYMIZERS',
    description: 'Real-time synchronization with the official Tor Project bulk exit node directory (O(1) memory lookup).',
    signatureCount: '1,224+ Live Nodes',
    badgeColor: 'border-pink-500/30 text-pink-500 bg-pink-500/10'
  },
  {
    key: 'cloud_datacenters' as const,
    name: 'Major Cloud Datacenters',
    category: 'DATACENTER',
    description: 'AWS, GCP, Azure, DigitalOcean, Hetzner, OVH, and Oracle server farm IP blocks.',
    signatureCount: '240+ Datacenter ASNs',
    badgeColor: 'border-cyan-500/30 text-cyan-500 bg-cyan-500/10'
  }
];

interface LinkThreatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  linkId: string;
  linkData: any;
  onUpdated?: () => void;
}

export default function LinkThreatDrawer({
  isOpen,
  onClose,
  linkId,
  linkData,
  onUpdated
}: LinkThreatDrawerProps) {
  const [threatFeeds, setThreatFeeds] = useState<ThreatFeedsState>(DEFAULT_FEEDS);
  const [customThreatList, setCustomThreatList] = useState<CustomThreatEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Security & Warmup Shield Controls
  const [reviewMode, setReviewMode] = useState(false);
  const [datacenterBlocked, setDatacenterBlocked] = useState(true);
  const [blockSpyServices, setBlockSpyServices] = useState(true);
  const [blockVpn, setBlockVpn] = useState(true);
  const [warmupUntil, setWarmupUntil] = useState<string>('');
  const [rampUpEnabled, setRampUpEnabled] = useState(false);
  const [rampUpDurationHours, setRampUpDurationHours] = useState(12);
  const [maxClicksPerIpMinute, setMaxClicksPerIpMinute] = useState<string>('');
  const [maxClicksPerIpDay, setMaxClicksPerIpDay] = useState<string>('');
  const [defaultAction, setDefaultAction] = useState<'route_safe' | 'route_target' | 'block_403'>('route_safe');
  const [blockIpv6, setBlockIpv6] = useState(false);
  const [blockWithoutIsp, setBlockWithoutIsp] = useState(false);
  const [blockBlankReferrer, setBlockBlankReferrer] = useState(false);
  const [blockUnknownBot, setBlockUnknownBot] = useState(false);
  const [timezoneMismatchFlag, setTimezoneMismatchFlag] = useState(false);
  const [underAttackMode, setUnderAttackMode] = useState(false);
  const [gracePeriodClicks, setGracePeriodClicks] = useState<string>('0');
  const [gracePeriodMode, setGracePeriodMode] = useState<'safe_first' | 'allow_before_filter'>('safe_first');
  const [referrerFilterMode, setReferrerFilterMode] = useState<'disabled' | 'allow_only' | 'block_listed'>('disabled');
  const [referrerDomainsText, setReferrerDomainsText] = useState('');
  const [requiredUtmKeysText, setRequiredUtmKeysText] = useState('');
  const [availableFilterLists, setAvailableFilterLists] = useState<any[]>([]);
  const [attachedFilterListIds, setAttachedFilterListIds] = useState<string[]>([]);
  const [savingShield, setSavingShield] = useState(false);
  const [savingCustomRule, setSavingCustomRule] = useState(false);
  const [detectingIp, setDetectingIp] = useState(false);
  const [intelHealth, setIntelHealth] = useState<{
    torCount?: number;
    datasetVersions?: string[];
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // New custom rule inputs
  const [newRuleType, setNewRuleType] = useState<'ip' | 'cidr' | 'asn' | 'user_agent'>('ip');
  const [newRuleAction, setNewRuleAction] = useState<'block' | 'allow'>('block');
  const [newRuleValue, setNewRuleValue] = useState('');
  const [newRuleNote, setNewRuleNote] = useState('');

  // Synchronize state when drawer opens or linkData changes
  useEffect(() => {
    if (linkData) {
      if (linkData.threatFeeds && typeof linkData.threatFeeds === 'object') {
        setThreatFeeds({
          ...DEFAULT_FEEDS,
          ...linkData.threatFeeds
        });
      } else {
        setThreatFeeds(DEFAULT_FEEDS);
      }

      if (Array.isArray(linkData.customThreatList)) {
        setCustomThreatList(linkData.customThreatList);
      } else {
        setCustomThreatList([]);
      }

      setReviewMode(Boolean(linkData.reviewMode));
      setDatacenterBlocked(linkData.datacenterBlocked ?? true);
      setBlockSpyServices(!linkData.tags || linkData.tags.length === 0 ? true : linkData.tags.includes('block_spy'));
      setBlockVpn(!linkData.tags || linkData.tags.length === 0 ? true : linkData.tags.includes('block_vpn'));
      setWarmupUntil(linkData.warmupUntil ? new Date(linkData.warmupUntil).toISOString() : '');
      setRampUpEnabled(linkData.rampUpEnabled !== undefined && linkData.rampUpEnabled !== null ? Boolean(linkData.rampUpEnabled) : false);
      setRampUpDurationHours(linkData.rampUpDurationHours ? Number(linkData.rampUpDurationHours) : 12);
      setMaxClicksPerIpMinute(
        linkData.maxClicksPerIpMinute ? String(linkData.maxClicksPerIpMinute) : ''
      );
      setMaxClicksPerIpDay(
        linkData.maxClicksPerIpDay !== undefined && linkData.maxClicksPerIpDay !== null
          ? String(linkData.maxClicksPerIpDay)
          : ''
      );
      setDefaultAction((linkData.defaultAction as any) || 'route_safe');
      setBlockIpv6(Boolean(linkData.blockIpv6));
      setBlockWithoutIsp(Boolean(linkData.blockWithoutIsp));
      setBlockBlankReferrer(Boolean(linkData.blockBlankReferrer));
      setBlockUnknownBot(Boolean(linkData.blockUnknownBot));
      setTimezoneMismatchFlag(Boolean(linkData.timezoneMismatchFlag));
      setUnderAttackMode(Boolean(linkData.underAttackMode));
      setGracePeriodClicks(String(linkData.gracePeriodClicks ?? 0));
      setGracePeriodMode((linkData.gracePeriodMode as any) || 'safe_first');
      setReferrerFilterMode((linkData.referrerFilterMode as any) || 'disabled');
      setReferrerDomainsText(Array.isArray(linkData.referrerDomains) ? linkData.referrerDomains.join(', ') : '');
      setRequiredUtmKeysText(Array.isArray(linkData.requiredUtmKeys) ? linkData.requiredUtmKeys.join(', ') : '');
      setAttachedFilterListIds(
        Array.isArray(linkData.attachedFilterLists)
          ? linkData.attachedFilterLists.map((f: any) => f.id).filter(Boolean)
          : Array.isArray(linkData.filterListLinks)
            ? linkData.filterListLinks.map((rel: any) => rel.filterListId || rel.filterList?.id).filter(Boolean)
            : []
      );
    }
    if (isOpen) {
      api
        .get('/api/v1/traffic-director/filter-lists')
        .then((res) => {
          const lists = res.data?.data?.lists;
          if (Array.isArray(lists)) setAvailableFilterLists(lists);
        })
        .catch(() => {});
      api
        .get('/api/v1/traffic-director/intelligence/health')
        .then((res) => {
          const data = res.data?.data;
          if (data) {
            const dsEntries = data.datasets ? Object.entries(data.datasets) : [];
            setIntelHealth({
              torCount: data.torSync?.count,
              datasetVersions: dsEntries.map(([k, v]: [string, any]) => `${k}@${v?.version || 'active'}`),
            });
          }
        })
        .catch(() => {});
    }
  }, [linkData, isOpen]);

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);


  const activeFeedsCount = Object.values(threatFeeds).filter(Boolean).length;

  const activePreset: 'maximum' | 'meta' | 'google' | 'tiktok' | null = (() => {
    const on = (k: string) => threatFeeds[k] !== false;
    if (on('meta_reviewers') && on('google_compliance') && on('tiktok_qa') && on('spy_scrapers') && on('tor_network') && on('cloud_datacenters')) {
      return 'maximum';
    }
    if (on('meta_reviewers') && !on('google_compliance') && !on('tiktok_qa') && on('spy_scrapers') && on('tor_network') && on('cloud_datacenters')) {
      return 'meta';
    }
    if (!on('meta_reviewers') && !on('google_compliance') && !on('tiktok_qa') && on('spy_scrapers') && on('tor_network') && on('cloud_datacenters')) {
      return 'google';
    }
    if (!on('meta_reviewers') && !on('google_compliance') && on('tiktok_qa') && on('spy_scrapers') && on('tor_network') && on('cloud_datacenters')) {
      return 'tiktok';
    }
    return null;
  })();

  const handleToggleFeed = (key: string) => {
    setThreatFeeds(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const applyPreset = (preset: 'maximum' | 'meta' | 'google' | 'tiktok') => {
    switch (preset) {
      case 'maximum':
        setThreatFeeds({
          meta_reviewers: true,
          google_compliance: true,
          tiktok_qa: true,
          spy_scrapers: true,
          tor_network: true,
          cloud_datacenters: true
        });
        toast.success('Applied Maximum Armor Preset (All 6 Feeds ON)');
        break;
      case 'meta':
        setThreatFeeds({
          meta_reviewers: true,
          google_compliance: false,
          tiktok_qa: false,
          spy_scrapers: true,
          tor_network: true,
          cloud_datacenters: true
        });
        toast.success('Applied Meta Stealth Preset');
        break;
      case 'google':
        setThreatFeeds({
          meta_reviewers: false,
          google_compliance: false,
          tiktok_qa: false,
          spy_scrapers: true,
          tor_network: true,
          cloud_datacenters: true
        });
        toast.success('Applied Google Search Safe Preset');
        break;
      case 'tiktok':
        setThreatFeeds({
          meta_reviewers: false,
          google_compliance: false,
          tiktok_qa: true,
          spy_scrapers: true,
          tor_network: true,
          cloud_datacenters: true
        });
        toast.success('Applied TikTok Native Preset');
        break;
    }
  };

  const isValidIpv4 = (addr: string): boolean => {
    const parts = addr.split('.');
    if (parts.length !== 4) return false;
    return parts.every((p) => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255);
  };

  const normalizeSingleIpInput = (raw: string): string => {
    let clean = raw.trim();
    if (!clean) return '';
    if (/^::ffff:/i.test(clean)) {
      clean = clean.replace(/^::ffff:/i, '');
    }
    if (clean.startsWith('[') && clean.includes(']')) {
      const end = clean.indexOf(']');
      const inside = clean.slice(1, end);
      const rest = clean.slice(end + 1);
      if (!rest || /^:\d{1,5}$/.test(rest)) {
        clean = inside;
      }
    } else if (clean.includes('.') && clean.includes(':') && clean.indexOf(':') === clean.lastIndexOf(':')) {
      const [host, port] = clean.split(':');
      if (/^\d{1,5}$/.test(port)) {
        clean = host;
      }
    }
    return clean;
  };

  const isValidIpOrCidrClient = (rawValue: string, kind: 'ip' | 'cidr'): boolean => {
    const clean = normalizeSingleIpInput(rawValue);
    if (!clean) return false;
    const isValidV6 = (addr: string) => {
      if (!addr.includes(':')) return false;
      const stripped = addr.replace(/^\[|\]$/g, '').split('%')[0];
      return /^[0-9a-fA-F:]+(\.\d{1,3}){0,3}$/.test(stripped) && stripped.split('::').length <= 2;
    };
    if (kind === 'ip') {
      return isValidIpv4(clean) || isValidV6(clean);
    }
    const [addrPart, prefixPart, extra] = clean.split('/');
    if (!addrPart || prefixPart === undefined || extra !== undefined || !/^\d+$/.test(prefixPart)) {
      return false;
    }
    const prefix = Number(prefixPart);
    if (isValidIpv4(addrPart)) return prefix >= 0 && prefix <= 32;
    if (isValidV6(addrPart)) return prefix >= 0 && prefix <= 128;
    return false;
  };

  const persistCustomThreatList = async (nextList: CustomThreatEntry[], prevList: CustomThreatEntry[]) => {
    try {
      setSavingCustomRule(true);
      await api.put(`/api/v1/traffic-director/links/${linkId}`, { customThreatList: nextList });
      if (onUpdated) onUpdated();
      return true;
    } catch (err: any) {
      setCustomThreatList(prevList);
      toast.error(err.response?.data?.error || 'Failed to save custom rule to link');
      return false;
    } finally {
      setSavingCustomRule(false);
    }
  };

  const handleAddCustomRule = async () => {
    const rawInput = newRuleValue.trim();
    if (!rawInput) {
      toast.error('Rule value is required');
      return;
    }

    const noteVal = newRuleNote.trim() || undefined;
    const nowIso = new Date().toISOString();
    const candidates: Array<{ type: CustomThreatEntry['type']; value: string }> = [];

    if (newRuleType === 'ip' || newRuleType === 'cidr') {
      const tokens = rawInput.split(/[\s,;]+/).map((t) => normalizeSingleIpInput(t)).filter(Boolean);
      for (const token of tokens) {
        if (token.includes('/')) {
          if (!isValidIpOrCidrClient(token, 'cidr')) {
            toast.error(`Invalid CIDR range "${token}". Enter a valid IPv4 (/0–/32) or IPv6 (/0–/128) CIDR.`);
            return;
          }
          candidates.push({ type: 'cidr', value: token });
        } else {
          if (!isValidIpOrCidrClient(token, 'ip')) {
            toast.error(`Invalid IP "${token}". Enter a valid IPv4 (e.g. 152.58.58.153) or IPv6 address.`);
            return;
          }
          candidates.push({ type: 'ip', value: token });
        }
      }
    } else {
      candidates.push({ type: newRuleType, value: rawInput });
    }

    const existingKeys = new Set(
      customThreatList
        .filter((r) => r.action === newRuleAction)
        .map((r) => `${r.type}:${r.value.trim().toLowerCase()}`)
    );
    const newEntries: CustomThreatEntry[] = candidates
      .filter((c) => {
        const key = `${c.type}:${c.value.trim().toLowerCase()}`;
        if (existingKeys.has(key)) return false;
        existingKeys.add(key);
        return true;
      })
      .map((c, idx) => ({
        id: `threat_${Date.now()}_${idx}_${Math.random().toString(36).substr(2, 6)}`,
        type: c.type,
        value: c.value,
        action: newRuleAction,
        note: noteVal,
        createdAt: nowIso
      }));

    if (newEntries.length === 0) {
      toast.success('Rule already present in link configuration');
      return;
    }

    const prevList = customThreatList;
    const nextList = [...newEntries, ...prevList];
    setCustomThreatList(nextList);
    setNewRuleValue('');
    setNewRuleNote('');
    const saved = await persistCustomThreatList(nextList, prevList);
    if (saved) {
      toast.success(
        newEntries.length > 1
          ? `Added & saved ${newEntries.length} ${newRuleAction === 'block' ? 'blacklist' : 'whitelist'} rules`
          : `Added & saved custom ${newRuleAction === 'block' ? 'blacklist' : 'whitelist'} rule (${newEntries[0].value})`
      );
    }
  };

  const handleDeleteCustomRule = async (id: string) => {
    const prevList = customThreatList;
    const nextList = prevList.filter(r => r.id !== id);
    setCustomThreatList(nextList);
    const saved = await persistCustomThreatList(nextList, prevList);
    if (saved) {
      toast.success('Rule removed and saved');
    }
  };

  const handleDetectMyIp = async () => {
    try {
      setDetectingIp(true);
      let detectedIpv4 = '';
      let fallbackIp = '';

      const apiBase = getApiBase().replace(/\/+$/, '');
      const probeUrls: string[] = [];
      if (apiBase) probeUrls.push(`${apiBase}/r/_proxy/my-ip`);
      probeUrls.push('https://api.ipify.org?format=json');

      for (const u of probeUrls) {
        try {
          const res = await fetch(u, { cache: 'no-store' });
          const json = await res.json();
          const candidate = typeof json?.ip === 'string' ? normalizeSingleIpInput(json.ip) : '';
          if (candidate && isValidIpv4(candidate)) {
            detectedIpv4 = candidate;
            break;
          }
          if (!fallbackIp && candidate && isValidIpOrCidrClient(candidate, 'ip')) {
            fallbackIp = candidate;
          }
        } catch {}
      }

      if (!detectedIpv4 && typeof window !== 'undefined' && window.location?.origin) {
        try {
          const res = await fetch(`${window.location.origin.replace(/\/+$/, '')}/r/_proxy/my-ip`, { cache: 'no-store' });
          const json = await res.json();
          const candidate = typeof json?.ip === 'string' ? normalizeSingleIpInput(json.ip) : '';
          if (candidate && isValidIpv4(candidate)) {
            detectedIpv4 = candidate;
          } else if (!fallbackIp && candidate && isValidIpOrCidrClient(candidate, 'ip')) {
            fallbackIp = candidate;
          }
        } catch {}
      }

      const detectedIp = detectedIpv4 || fallbackIp;
      if (!detectedIp) {
        toast.error('Could not auto-detect your public IP');
        return;
      }

      setNewRuleType('ip');
      setNewRuleAction('allow');
      setNewRuleValue(detectedIp);
      if (!newRuleNote.trim()) setNewRuleNote('Operator QA Whitelist');
      toast.success(`Detected IP ${detectedIp} — click "Add Rule to Link" to whitelist`);
    } catch {
      toast.error('Failed to detect current IP address');
    } finally {
      setDetectingIp(false);
    }
  };

  const handleSaveShieldSettings = async () => {
    try {
      setSavingShield(true);
      const existingTags = Array.isArray(linkData?.tags) ? linkData.tags : [];
      const updatedTags = existingTags.filter((t: string) => t !== 'block_spy' && t !== 'block_vpn');
      if (blockSpyServices) updatedTags.push('block_spy');
      if (blockVpn) updatedTags.push('block_vpn');

      const buildFirewallPayload = () => ({
        threatFeeds,
        customThreatList,
        reviewMode,
        datacenterBlocked,
        tags: updatedTags,
        warmupUntil: warmupUntil ? new Date(warmupUntil).toISOString() : null,
        rampUpEnabled,
        rampUpDurationHours: Number(rampUpDurationHours) || 12,
        maxClicksPerIpMinute: maxClicksPerIpMinute.trim() ? Number(maxClicksPerIpMinute) : null,
        maxClicksPerIpDay: maxClicksPerIpDay.trim() ? Number(maxClicksPerIpDay) : 0,
        defaultAction,
        blockIpv6,
        blockWithoutIsp,
        blockBlankReferrer,
        blockUnknownBot,
        timezoneMismatchFlag,
        underAttackMode,
        gracePeriodClicks: Number(gracePeriodClicks) > 0 ? Math.floor(Number(gracePeriodClicks)) : 0,
        gracePeriodMode,
        referrerFilterMode,
        referrerDomains: referrerDomainsText.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
        requiredUtmKeys: requiredUtmKeysText.split(',').map((s) => s.trim()).filter(Boolean),
        filterListIds: attachedFilterListIds,
      });

      await api.put(`/api/v1/traffic-director/links/${linkId}`, buildFirewallPayload());

      toast.success('Security & Warmup controls saved successfully');
      if (onUpdated) onUpdated();
    } catch (err: any) {
      console.error('Failed to update shield settings:', err);
      toast.error(err.response?.data?.error || 'Failed to update security shield settings');
    } finally {
      setSavingShield(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const existingTags = Array.isArray(linkData?.tags) ? linkData.tags : [];
      const updatedTags = existingTags.filter((t: string) => t !== 'block_spy' && t !== 'block_vpn');
      if (blockSpyServices) updatedTags.push('block_spy');
      if (blockVpn) updatedTags.push('block_vpn');

      await api.put(`/api/v1/traffic-director/links/${linkId}`, {
        threatFeeds,
        customThreatList,
        reviewMode,
        datacenterBlocked,
        tags: updatedTags,
        warmupUntil: warmupUntil ? new Date(warmupUntil).toISOString() : null,
        rampUpEnabled,
        rampUpDurationHours: Number(rampUpDurationHours) || 12,
        maxClicksPerIpMinute: maxClicksPerIpMinute.trim() ? Number(maxClicksPerIpMinute) : null,
        maxClicksPerIpDay: maxClicksPerIpDay.trim() ? Number(maxClicksPerIpDay) : 0,
        defaultAction,
        blockIpv6,
        blockWithoutIsp,
        blockBlankReferrer,
        blockUnknownBot,
        timezoneMismatchFlag,
        underAttackMode,
        gracePeriodClicks: Number(gracePeriodClicks) > 0 ? Math.floor(Number(gracePeriodClicks)) : 0,
        gracePeriodMode,
        referrerFilterMode,
        referrerDomains: referrerDomainsText.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
        requiredUtmKeys: requiredUtmKeysText.split(',').map((s) => s.trim()).filter(Boolean),
        filterListIds: attachedFilterListIds,
      });
      toast.success('Link Threat Shield matrix saved successfully');
      if (onUpdated) onUpdated();
      onClose();
    } catch (err: any) {
      console.error('Failed to update threat intelligence:', err);
      toast.error(err.response?.data?.error || 'Failed to save threat settings');
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[99999] overflow-hidden flex justify-end">
          {/* Backdrop with smooth fade */}
          <motion.div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            onClick={onClose}
          />

          {/* Slide-Out Drawer with ultra-smooth cubic-bezier transition */}
          <motion.div 
            className="relative w-screen max-w-lg bg-white dark:bg-zinc-950 border-l border-gray-200 dark:border-zinc-800 shadow-2xl flex flex-col h-full z-10"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
          
          {/* Header */}
          <div className="px-6 py-5 border-b border-gray-200 dark:border-zinc-800/80 flex items-center justify-between shrink-0 bg-gray-50/70 dark:bg-zinc-900/50">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800 text-violet-600 dark:text-violet-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  Threat Shield & Cloaking
                </h2>
                <p className="text-xs text-gray-500 dark:text-zinc-400 font-mono">
                  {linkData?.customDomain || `${linkData?.slug || 'link'}.180trafficdirector.pro`}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            
            {/* Status & Health Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-violet-500/10 via-purple-500/5 to-transparent border border-violet-500/20 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${activeFeedsCount >= 5 ? 'bg-emerald-500 animate-pulse' : activeFeedsCount > 0 ? 'bg-amber-500' : 'bg-zinc-500'}`} />
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-500">
                    {activeFeedsCount === 6 ? 'Maximum Armor Armed' : `${activeFeedsCount} / 6 Feeds Active`}
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-zinc-400 mt-1">
                  Traffic matching active feeds is automatically routed to your safe fallback URL with zero edge latency (&lt;0.5ms).
                </p>
                {intelHealth && (
                  <div className="mt-2 pt-2 border-t border-violet-200/50 dark:border-violet-800/30 flex flex-wrap items-center gap-2 text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                    {typeof intelHealth.torCount === 'number' && (
                      <span className="px-2 py-0.5 rounded-md bg-white/70 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800">
                        Tor DB: {intelHealth.torCount.toLocaleString()} nodes
                      </span>
                    )}
                    {intelHealth.datasetVersions?.slice(0, 3).map((ds) => (
                      <span key={ds} className="px-2 py-0.5 rounded-md bg-white/70 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800">
                        {ds}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 1-Click Defense Presets */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  1-Click Defense Presets
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('maximum')}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer group ${
                    activePreset === 'maximum'
                      ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/40 ring-2 ring-violet-500/25 shadow-xs'
                      : 'border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 hover:border-violet-300 dark:hover:border-violet-700'
                  }`}
                >
                  <div className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-violet-600 flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5">
                      <span>Maximum Armor</span>
                      {activePreset === 'maximum' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-violet-600 text-white">Active</span>
                      )}
                    </span>
                    {activePreset === 'maximum'
                      ? <Check className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
                      : <ShieldCheck className="w-3.5 h-3.5 text-violet-500 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5">All 6 Feeds Active (Default)</div>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('meta')}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer group ${
                    activePreset === 'meta'
                      ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/40 ring-2 ring-violet-500/25 shadow-xs'
                      : 'border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 hover:border-violet-300 dark:hover:border-violet-700'
                  }`}
                >
                  <div className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-violet-600 flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5">
                      <span>Meta Stealth</span>
                      {activePreset === 'meta' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-violet-600 text-white">Active</span>
                      )}
                    </span>
                    {activePreset === 'meta'
                      ? <Check className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
                      : <Sparkles className="w-3.5 h-3.5 text-violet-500 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5">Cloak Meta review clusters</div>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('google')}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer group ${
                    activePreset === 'google'
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/25 shadow-xs'
                      : 'border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 hover:border-emerald-400 dark:hover:border-emerald-700'
                  }`}
                >
                  <div className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-emerald-600 flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5">
                      <span>Google Search Safe</span>
                      {activePreset === 'google' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-600 text-white">Active</span>
                      )}
                    </span>
                    {activePreset === 'google'
                      ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      : <Globe className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5">Allow AdsBot inspection</div>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('tiktok')}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer group ${
                    activePreset === 'tiktok'
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 ring-2 ring-purple-500/25 shadow-xs'
                      : 'border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 hover:border-purple-400 dark:hover:border-purple-700'
                  }`}
                >
                  <div className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-purple-600 flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5">
                      <span>TikTok Native</span>
                      {activePreset === 'tiktok' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-purple-600 text-white">Active</span>
                      )}
                    </span>
                    {activePreset === 'tiktok'
                      ? <Check className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                      : <Radio className="w-3.5 h-3.5 text-purple-500 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5">Filter ByteDance QA bots</div>
                </button>
              </div>
            </div>

            {/* Security & Warmup Controls */}
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-gray-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white">Security & Warmup Controls</h3>
                    <InfoTooltip content="Configure scanner evasion, cloud datacenter firewall, and DSP review warmup." />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSaveShieldSettings}
                  disabled={savingShield}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold disabled:opacity-50 transition shadow-xs cursor-pointer"
                >
                  {savingShield ? (
                    <>
                      <LogoLoader className="w-3.5 h-3.5 animate-spin text-white" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    'Save Shield Settings'
                  )}
                </button>
              </div>

              <div className="space-y-2.5">
                {/* 0. 1-Click Ad Review Lock */}
                <div className={`p-2.5 px-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                  reviewMode
                    ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/60'
                    : 'bg-gray-50/80 dark:bg-zinc-800/50 border-gray-200/80 dark:border-zinc-700/60'
                }`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Lock className={`w-3.5 h-3.5 shrink-0 ${reviewMode ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400'}`} />
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">Ad Review Lock (Safe Mode)</span>
                    <InfoTooltip content="Forces 100% of visitors to the Safe Page while ads are under review. Only your whitelisted Allow IPs still route directly to the Target Page." />
                    {reviewMode && (
                      <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 rounded uppercase">
                        Locked
                      </span>
                    )}
                  </div>
                  <input
                    type="checkbox"
                    checked={reviewMode}
                    onChange={(e) => setReviewMode(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 accent-amber-600 cursor-pointer shrink-0"
                  />
                </div>

                {/* 1. Datacenter ASN Firewall */}
                <div className="p-2.5 px-3 rounded-xl bg-gray-50/80 dark:bg-zinc-800/50 border border-gray-200/80 dark:border-zinc-700/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">Datacenter ASN Firewall</span>
                    <InfoTooltip content="Instantly drops traffic originating from AWS, GCP, Azure, Meta, DigitalOcean, and Hetzner hosting subnets to fallback safe page." />
                  </div>
                  <input
                    type="checkbox"
                    checked={datacenterBlocked}
                    onChange={(e) => setDatacenterBlocked(e.target.checked)}
                    className="w-4 h-4 rounded text-purple-600 accent-purple-600 cursor-pointer"
                  />
                </div>

                {/* 2. Spy Service Intelligence Shield */}
                <div className="p-2.5 px-3 rounded-xl bg-gray-50/80 dark:bg-zinc-800/50 border border-gray-200/80 dark:border-zinc-700/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">Spy Service Shield</span>
                    <InfoTooltip content="Drops ad intelligence crawlers (AdPlexity, SpyOver, Anstrex, Dropispy, BigSpy) and commercial proxy ASNs to prevent offer ripping." />
                  </div>
                  <input
                    type="checkbox"
                    checked={blockSpyServices}
                    onChange={(e) => setBlockSpyServices(e.target.checked)}
                    className="w-4 h-4 rounded text-purple-600 accent-purple-600 cursor-pointer"
                  />
                </div>

                {/* 3. VPN, Proxy & Tor Firewall */}
                <div className="p-2.5 px-3 rounded-xl bg-gray-50/80 dark:bg-zinc-800/50 border border-gray-200/80 dark:border-zinc-700/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">VPN / Proxy & Tor Firewall</span>
                    <InfoTooltip content="Blocks commercial VPNs, open proxies, Tor exit nodes, and visitors with clock timezone mismatches." />
                  </div>
                  <input
                    type="checkbox"
                    checked={blockVpn}
                    onChange={(e) => setBlockVpn(e.target.checked)}
                    className="w-4 h-4 rounded text-purple-600 accent-purple-600 cursor-pointer"
                  />
                </div>

                {/* 4. Temporal Warmup Window */}
                <div className="p-2.5 px-3 rounded-xl bg-gray-50/80 dark:bg-zinc-800/50 border border-gray-200/80 dark:border-zinc-700/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">DSP Warmup</span>
                    <InfoTooltip content="100% of visitors see the clean Safe Page during your ad QA review window." />
                    {warmupUntil && new Date(warmupUntil).getTime() > Date.now() && (
                      <span className="text-[9px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/60 px-1 py-0.5 rounded">
                        Active
                      </span>
                    )}
                  </div>
                  <UniversalDateTimePicker
                    value={warmupUntil}
                    onChange={(val) => setWarmupUntil(val || '')}
                    mode="datetime"
                    disablePast={true}
                    placeholder="Set warmup end..."
                    presets={[
                      { label: '+6h', offsetHours: 6 },
                      { label: '+12h', offsetHours: 12 },
                      { label: '+24h', offsetHours: 24 },
                      { label: '+48h', offsetHours: 48 },
                    ]}
                  />
                </div>

                {/* 5. Click Velocity / Frequency Caps */}
                <div className="p-2.5 px-3 rounded-xl bg-gray-50/80 dark:bg-zinc-800/50 border border-gray-200/80 dark:border-zinc-700/60 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">Per-IP Click Velocity Caps</span>
                    <InfoTooltip content="Automatically route repeated scraper/flood bursts exceeding these per-IP thresholds to your safe fallback page." />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={maxClicksPerIpMinute}
                      onChange={(e) => setMaxClicksPerIpMinute(e.target.value)}
                      placeholder="Max / min (e.g. 10)"
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      value={maxClicksPerIpDay}
                      onChange={(e) => setMaxClicksPerIpDay(e.target.value)}
                      placeholder="Max / 24h (0 = Unlimited)"
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* 5b. Advanced Strict Firewall Matrix */}
                <div className="p-3 rounded-xl bg-gray-50/80 dark:bg-zinc-800/50 border border-gray-200/80 dark:border-zinc-700/60 space-y-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400 block">
                    Strict Traffic Validation Matrix
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { label: 'Block IPv6 Traffic', checked: blockIpv6, set: setBlockIpv6 },
                      { label: 'Block without ISP', checked: blockWithoutIsp, set: setBlockWithoutIsp },
                      { label: 'Block Blank Referrer', checked: blockBlankReferrer, set: setBlockBlankReferrer },
                      { label: 'Block Unknown / Bots', checked: blockUnknownBot, set: setBlockUnknownBot },
                      { label: 'Timezone Mismatch Flag', checked: timezoneMismatchFlag, set: setTimezoneMismatchFlag },
                      { label: 'Under Attack Mode', checked: underAttackMode, set: setUnderAttackMode },
                    ].map((item) => (
                      <label key={item.label} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-700/60 cursor-pointer">
                        <span className="text-[11px] font-medium text-gray-800 dark:text-gray-200">{item.label}</span>
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={(e) => item.set(e.target.checked)}
                          className="w-3.5 h-3.5 rounded accent-purple-600 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>

                  {/* Fallback / Default Action */}
                  <div className="pt-1">
                    <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 block mb-1">
                      Fallback / Default Action (When Blocked or Unmatched)
                    </label>
                    <CustomSelect
                      size="sm"
                      searchable={false}
                      value={defaultAction}
                      onChange={(e: any) => setDefaultAction((e?.target?.value ?? e) as any)}
                      options={[
                        { value: 'route_safe', label: 'Route to Safe / Compliance Fallback' },
                        { value: 'route_target', label: 'Route to Primary Offer Rule' },
                        { value: 'block_403', label: 'Drop Connection (HTTP 403 Forbidden)' },
                      ]}
                    />
                  </div>

                  {/* Grace / Warmup Clicks */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 block mb-1">
                        Warmup / Grace Clicks
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={gracePeriodClicks}
                        onChange={(e) => setGracePeriodClicks(e.target.value)}
                        placeholder="0 (Disabled)"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 block mb-1">
                        Grace Mode
                      </label>
                      <CustomSelect
                        size="sm"
                        searchable={false}
                        value={gracePeriodMode}
                        onChange={(e: any) => setGracePeriodMode((e?.target?.value ?? e) as any)}
                        options={[
                          { value: 'safe_first', label: 'Force Safe Page 1st N Clicks' },
                          { value: 'allow_before_filter', label: 'Bypass Filters 1st N Clicks' },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Referrer Filter & Required UTMs */}
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 block mb-1">
                          Referrer Policy
                        </label>
                        <CustomSelect
                          size="sm"
                          searchable={false}
                          value={referrerFilterMode}
                          onChange={(e: any) => setReferrerFilterMode((e?.target?.value ?? e) as any)}
                          options={[
                            { value: 'disabled', label: 'Disabled (Allow All)' },
                            { value: 'allow_only', label: 'Allow Listed Domains Only' },
                            { value: 'block_listed', label: 'Block Listed Domains' },
                          ]}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 block mb-1">
                          Referrer Domains
                        </label>
                        <input
                          type="text"
                          value={referrerDomainsText}
                          onChange={(e) => setReferrerDomainsText(e.target.value)}
                          placeholder="facebook.com, instagram.com"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 block mb-1">
                        Required UTM / Query Keys (Comma-separated)
                      </label>
                      <input
                        type="text"
                        value={requiredUtmKeysText}
                        onChange={(e) => setRequiredUtmKeysText(e.target.value)}
                        placeholder="e.g. utm_source, fbclid"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* 5c. Enforced Global Filter Lists */}
                {availableFilterLists.length > 0 && (
                  <div className="p-3 rounded-xl bg-violet-50/40 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-800/40 space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300 block">
                      Enforced Datasets (Global Filter Lists: {attachedFilterListIds.length} Attached)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {availableFilterLists.map((fl: any) => {
                        const checked = attachedFilterListIds.includes(fl.id);
                        return (
                          <button
                            key={fl.id}
                            type="button"
                            onClick={() => {
                              setAttachedFilterListIds((prev) =>
                                prev.includes(fl.id) ? prev.filter((id) => id !== fl.id) : [...prev, fl.id]
                              );
                            }}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                              checked
                                ? 'bg-violet-600 text-white border-violet-600'
                                : 'bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-zinc-700'
                            }`}
                          >
                            {fl.name} ({fl.listType === 'ALLOWLIST' ? 'Allow' : 'Block'})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 5. Stealth Ramp-Up Settings */}
                <div className="p-2.5 px-3 rounded-xl bg-purple-50/40 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">Stealth Ramp-Up</span>
                    <InfoTooltip content="Gradually scales redirects (10% → 100%) after DSP warmup expires to eliminate conversion cliffs and protect ad accounts." />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="text-[11px] text-gray-600 dark:text-gray-400 flex items-center gap-1 font-medium">
                      <input
                        type="number"
                        min="1"
                        max="168"
                        value={rampUpDurationHours}
                        onChange={(e) => setRampUpDurationHours(Number(e.target.value))}
                        className="w-10 px-1 py-0.5 rounded bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-[11px] text-center text-gray-900 dark:text-white font-mono"
                      />
                      <span>h</span>
                    </label>
                    <input
                      type="checkbox"
                      checked={rampUpEnabled}
                      onChange={(e) => setRampUpEnabled(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 accent-purple-600 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Pre-Configured System Threat Feeds */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-violet-500" />
                  Pre-Configured System Feeds
                </span>
                <span className="text-[11px] text-violet-600 dark:text-violet-400 font-semibold font-mono">
                  {activeFeedsCount} / 6 Armed
                </span>
              </div>

              <div className="space-y-2.5">
                {SYSTEM_FEED_METADATA.map((feed) => {
                  const isEnabled = threatFeeds[feed.key] !== false;
                  return (
                    <div
                      key={feed.key}
                      onClick={() => handleToggleFeed(feed.key)}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                        isEnabled
                          ? 'bg-white dark:bg-zinc-900/90 border-violet-200 dark:border-violet-800 dark:border-violet-500/40 shadow-xs'
                          : 'bg-gray-50 dark:bg-zinc-900/30 border-gray-200 dark:border-zinc-800/60 opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-gray-900 dark:text-white">
                              {feed.name}
                            </span>
                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full border ${feed.badgeColor}`}>
                              {feed.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1 leading-relaxed">
                            {feed.description}
                          </p>
                          <div className="text-[10px] font-mono font-medium text-gray-400 dark:text-zinc-500 mt-2">
                            {feed.signatureCount}
                          </div>
                        </div>

                        {/* Modern Switch */}
                        <div 
                          className={`w-11 h-6 rounded-full transition-colors relative shrink-0 mt-0.5 ${
                            isEnabled ? 'bg-violet-600' : 'bg-gray-200 dark:bg-zinc-700'
                          }`}
                        >
                          <div 
                            className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 shadow-xs ${
                              isEnabled ? 'left-6' : 'left-1'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Custom Blacklist & Whitelist Management */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-violet-500" />
                  Custom Link Blacklists & Whitelists
                </span>
                <span className="text-[11px] font-mono text-gray-400">
                  {customThreatList.length} Rules
                </span>
              </div>

              {/* Add Custom Entry Mini-Form */}
              <div className="p-3.5 rounded-2xl bg-gray-50/70 dark:bg-zinc-900/60 border border-gray-200 dark:border-zinc-800 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 mb-1 block">
                      Target Type
                    </label>
                    <CustomSelect
                      size="sm"
                      searchable={false}
                      value={newRuleType}
                      onChange={(e: any) => setNewRuleType((e?.target?.value ?? e) as any)}
                      options={[
                        { value: 'ip', label: 'IP Address' },
                        { value: 'cidr', label: 'CIDR Subnet' },
                        { value: 'asn', label: 'ASN Number' },
                        { value: 'user_agent', label: 'User-Agent Substring' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-zinc-400 mb-1 block">
                      Action Mode
                    </label>
                    <CustomSelect
                      size="sm"
                      searchable={false}
                      value={newRuleAction}
                      onChange={(e: any) => setNewRuleAction((e?.target?.value ?? e) as any)}
                      options={[
                        { value: 'block', label: 'Block (Blacklist Drop)' },
                        { value: 'allow', label: 'Allow (Whitelist Bypass)' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newRuleValue}
                    onChange={(e) => setNewRuleValue(e.target.value)}
                    placeholder={
                      newRuleType === 'ip' ? 'e.g. 198.51.100.45' :
                      newRuleType === 'cidr' ? 'e.g. 198.51.100.0/24' :
                      newRuleType === 'asn' ? 'e.g. AS209242' : 'e.g. AdPlexity'
                    }
                    className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white font-mono"
                  />

                  <input
                    type="text"
                    value={newRuleNote}
                    onChange={(e) => setNewRuleNote(e.target.value)}
                    placeholder="Optional note / label..."
                    className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDetectMyIp}
                    disabled={detectingIp}
                    className="py-2 px-3 rounded-lg bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>{detectingIp ? 'Detecting...' : 'Use My Current IP'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCustomRule}
                    disabled={savingCustomRule}
                    className="flex-1 py-2 px-3 rounded-lg bg-gray-900 dark:bg-zinc-800 hover:bg-gray-800 dark:hover:bg-zinc-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{savingCustomRule ? 'Saving Rule...' : 'Add Rule to Link'}</span>
                  </button>
                </div>
              </div>

              {/* Active Custom Rules List */}
              {customThreatList.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-gray-200 dark:border-zinc-800 text-center">
                  <p className="text-xs text-gray-400">No custom link rules yet. Add an IP or subnet above to customize this link's firewall.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {customThreatList.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          item.action === 'allow'
                            ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                            : 'bg-red-500/10 text-red-500 border border-red-500/20'
                        }`}>
                          {item.action === 'allow' ? 'Allow' : 'Block'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 text-[10px] font-mono text-gray-500">
                          {item.type}
                        </span>
                        <span className="font-mono font-semibold text-gray-900 dark:text-white truncate">
                          {item.value}
                        </span>
                        {item.note && (
                          <span className="text-[11px] text-gray-400 italic">
                            ({item.note})
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteCustomRule(item.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition cursor-pointer"
                        title="Delete rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Footer Action Bar */}
          <div className="p-4 border-t border-gray-200 dark:border-zinc-800/80 bg-gray-50/70 dark:bg-zinc-900/50 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => applyPreset('maximum')}
              className="text-xs text-gray-500 dark:text-zinc-400 hover:text-violet-600 dark:hover:text-violet-600 transition cursor-pointer"
            >
              Reset to Maximum
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-md shadow-violet-500/20 active:scale-95 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Shield Matrix</span>
                  </>
                )}
              </button>
            </div>
          </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
