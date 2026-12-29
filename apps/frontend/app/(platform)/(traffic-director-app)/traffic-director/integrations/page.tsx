'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Key,
  ShieldAlert,
  Users,
  Blocks,
  Plus,
  Trash2,
  Copy,
  Check,
  Activity,
  RefreshCw,
  Bell,
  Server,
  Webhook,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import CustomSelect from '@/components/ui/CustomSelect';

type ActiveTab = 'api_keys' | 'health_monitor' | 'team_rbac' | 'ecosystem';

const AVAILABLE_SCOPES = [
  { id: 'evaluate:read', label: 'Evaluate Traffic (/evaluate)' },
  { id: 'links:read', label: 'Read Smart Links' },
  { id: 'links:write', label: 'Manage Smart Links & Rules' },
  { id: 'analytics:read', label: 'Read Analytics & Logs' },
  { id: 'postbacks:write', label: 'S2S Conversion Postbacks' },
  { id: 'monitor:read', label: 'Health Monitor Telemetry' },
  { id: 'forms:read', label: 'Read Forms & Schemas' },
  { id: 'forms:write', label: 'Create & Manage Forms' },
  { id: 'forms:schema', label: 'Seed & Mutate Form Fields (/schema)' },
];

export default function IntegrationsHubPage() {
  const [tab, setTab] = useState<ActiveTab>('api_keys');

  // API Keys state
  const [keys, setKeys] = useState<any[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['evaluate:read', 'postbacks:write', 'analytics:read']);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Health Monitor & Webhooks state
  const [monitorLinks, setMonitorLinks] = useState<any[]>([]);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whChannel, setWhChannel] = useState<'webhook' | 'slack' | 'discord'>('webhook');
  const [checkingLinkId, setCheckingLinkId] = useState<string | null>(null);

  // Team RBAC state
  const [members, setMembers] = useState<any[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'buyer' | 'analyst'>('buyer');

  const loadAll = async () => {
    try {
      const [kRes, mRes, tRes] = await Promise.allSettled([
        api.get('/api/v1/traffic-director/developer/keys'),
        api.get('/api/v1/traffic-director/monitor/health'),
        api.get('/api/v1/traffic-director/team'),
      ]);
      if (kRes.status === 'fulfilled') setKeys(kRes.value.data?.data?.keys || []);
      if (mRes.status === 'fulfilled') {
        setMonitorLinks(mRes.value.data?.data?.links || []);
        setWebhooks(mRes.value.data?.data?.webhooks || []);
      }
      if (tRes.status === 'fulfilled') setMembers(tRes.value.data?.data?.members || []);
    } catch {}
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return toast.error('Enter an API key name');
    try {
      const res = await api.post('/api/v1/traffic-director/developer/keys', {
        name: newKeyName.trim(),
        scopes: selectedScopes,
      });
      const data = res.data?.data;
      setCreatedSecret(data?.secret || null);
      setNewKeyName('');
      await loadAll();
      toast.success('Scoped API key generated — copy it now');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to create API key');
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    try {
      await api.delete(`/api/v1/traffic-director/developer/keys/${keyId}`);
      await loadAll();
      toast.success('API key revoked');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to revoke API key');
    }
  };

  const handleRunHealthCheck = async (linkId: string) => {
    setCheckingLinkId(linkId);
    try {
      await api.post(`/api/v1/traffic-director/monitor/check/${linkId}`, {});
      await loadAll();
      toast.success('Destination HTTP & TLS check completed');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Health check failed');
    } finally {
      setCheckingLinkId(null);
    }
  };

  const handleAddWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whUrl.trim()) return toast.error('Webhook URL is required');
    try {
      await api.post('/api/v1/traffic-director/monitor/webhooks', {
        name: whName.trim() || 'Alert Webhook',
        url: whUrl.trim(),
        channel: whChannel,
      });
      setWhName('');
      setWhUrl('');
      await loadAll();
      toast.success('Alert webhook added');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to add webhook');
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    try {
      await api.delete(`/api/v1/traffic-director/monitor/webhooks/${id}`);
      await loadAll();
      toast.success('Webhook deleted');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to delete webhook');
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return toast.error('Email is required');
    try {
      await api.post('/api/v1/traffic-director/team', {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteEmail('');
      await loadAll();
      toast.success('Team member added');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to invite team member');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    try {
      await api.delete(`/api/v1/traffic-director/team/${memberId}`);
      await loadAll();
      toast.success('Team member removed');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to remove member');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Blocks className="w-6 h-6 text-emerald-500" />
            Integrations, Developer API &amp; Operations Hub
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Manage scoped API keys, S2S conversion postbacks, destination uptime monitors, team RBAC seats, and edge connectors.
          </p>
        </div>
        <Link
          href="/traffic-director/plugin-guide"
          title="How to use plugins in all supported platforms"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-400 border border-violet-500/25 text-xs font-semibold transition shrink-0 self-start sm:self-center"
        >
          <Info className="w-4 h-4" />
          <span>Plugin Setup Guide</span>
        </Link>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        {[
          { id: 'api_keys', label: 'Developer API Keys', icon: Key },
          { id: 'health_monitor', label: 'Health Monitor & Webhooks', icon: Activity },
          { id: 'team_rbac', label: 'Team & RBAC', icon: Users },
          { id: 'ecosystem', label: 'Connectors & S2S Guide', icon: Server },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ActiveTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                active
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                  : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'api_keys' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateKey} className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Create Scoped Machine Key (`td_live_...`)</h2>
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g., WordPress Production Origin / Keitaro S2S"
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              {AVAILABLE_SCOPES.map((s) => {
                const checked = selectedScopes.includes(s.id);
                return (
                  <label key={s.id} className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedScopes((prev) => (checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]))
                      }
                    />
                    <span>{s.label}</span>
                  </label>
                );
              })}
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              Generate API Key
            </button>

            {createdSecret && (
              <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-2">
                <div className="text-[11px] font-bold text-emerald-400">Copy your secret key now — it cannot be retrieved again:</div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs font-mono text-white break-all">{createdSecret}</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(createdSecret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 1500);
                    }}
                    className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </form>

          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Active API Keys ({keys.length})</h2>
            {keys.length === 0 ? (
              <p className="text-xs text-zinc-500">No developer API keys issued yet.</p>
            ) : (
              <div className="space-y-2.5">
                {keys.map((k) => (
                  <div key={k.id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-white">{k.name}</div>
                      <div className="text-[11px] font-mono text-zinc-500">{k.prefix} • {k.scopes?.join(', ')}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeKey(k.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      title="Revoke key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'health_monitor' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-emerald-500" />
              Destination Uptime &amp; TLS Expiry Checks
            </h2>
            {monitorLinks.length === 0 ? (
              <p className="text-xs text-zinc-500">Create a Smart Link first to run destination health probes.</p>
            ) : (
              <div className="space-y-2.5">
                {monitorLinks.map((item) => {
                  const h = item.health;
                  return (
                    <div key={item.linkId} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">{item.name}</div>
                        <div className="text-[11px] font-mono text-zinc-500 truncate">{item.fallbackUrl}</div>
                        {h && (
                          <div className="mt-1 flex items-center gap-2 text-[10px] font-mono">
                            <span className={h.status === 'healthy' ? 'text-emerald-500' : 'text-amber-500'}>
                              {h.status.toUpperCase()} ({h.statusCode || 'ERR'}) • {h.latencyMs}ms
                            </span>
                            {typeof h.sslDaysRemaining === 'number' && (
                              <span className="text-zinc-400">SSL: {h.sslDaysRemaining}d left</span>
                            )}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRunHealthCheck(item.linkId)}
                        disabled={checkingLinkId === item.linkId}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <RefreshCw className={`w-3 h-3 ${checkingLinkId === item.linkId ? 'animate-spin' : ''}`} />
                        Check
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form onSubmit={handleAddWebhook} className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-violet-500" />
              SSRF-Verified Alert Webhooks
            </h2>
            <input
              type="text"
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              placeholder="Slack #ops-alerts"
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white"
            />
            <div className="flex gap-2">
              <CustomSelect
                size="sm"
                searchable={false}
                className="w-40 shrink-0"
                value={whChannel}
                onChange={(e: any) => setWhChannel((e?.target?.value ?? e ?? 'webhook') as any)}
                options={[
                  { value: 'webhook', label: 'JSON Webhook' },
                  { value: 'slack', label: 'Slack' },
                  { value: 'discord', label: 'Discord' },
                ]}
              />
              <input
                type="url"
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://hooks.slack.com/services/..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer">
              Add Alert Webhook
            </button>

            <div className="pt-2 space-y-2">
              {webhooks.map((wh) => (
                <div key={wh.id} className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                  <div className="truncate">
                    <span className="font-semibold text-zinc-900 dark:text-white">{wh.name}</span>
                    <span className="text-zinc-500 ml-2 font-mono">{wh.url}</span>
                  </div>
                  <button type="button" onClick={() => handleDeleteWebhook(wh.id)} className="text-rose-500 p-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {tab === 'team_rbac' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleInviteMember} className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Invite Team Seat (RBAC)</h2>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="buyer@agency.com"
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white"
            />
            <CustomSelect
              size="sm"
              searchable={false}
              value={inviteRole}
              onChange={(e: any) => setInviteRole((e?.target?.value ?? e ?? 'buyer') as any)}
              options={[
                { value: 'admin', label: 'Admin (Links, Rules, Team & API Keys)' },
                { value: 'buyer', label: 'Media Buyer (Links, Rules & Analytics)' },
                { value: 'analyst', label: 'Analyst (Read-Only Logs & Monitor)' },
              ]}
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer">
              Invite Member
            </button>
          </form>

          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Workspace Members ({members.length})</h2>
            {members.length === 0 ? (
              <p className="text-xs text-zinc-500">Only workspace owner currently has access.</p>
            ) : (
              members.map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-zinc-900 dark:text-white">{m.email}</div>
                    <div className="text-[11px] uppercase font-mono text-emerald-500">{m.role} • {m.status}</div>
                  </div>
                  <button type="button" onClick={() => handleRemoveMember(m.id)} className="text-rose-500 p-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'ecosystem' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'S2S Affiliate Postbacks',
              badge: 'Keitaro / Binom / Voluum',
              desc: 'Forward server-verified conversions cleanly to CAPI with click_id deduplication.',
              snippet: 'GET /postback/{slug}?click_id={subid}&event=Purchase&payout={payout}&currency=USD',
            },
            {
              title: '1-Click WordPress Plugin (.zip)',
              badge: 'DONOTCACHEPAGE + 1.5s Fail-Open',
              desc: 'Download an installable .zip directly from any Smart Link Deployment drawer—no core file edits required.',
              snippet: 'GET /api/v1/traffic-director/links/{linkId}/wordpress-plugin.zip',
            },
            {
              title: 'Cloudflare Workers Edge Cache',
              badge: 'worker.template.js',
              desc: 'Caches tag/pixel responses at 300+ Cloudflare edge PoPs with HMAC IP signing and fail-open timeout guards.',
              snippet: 'Header: X-TD-Edge-Cache: HIT | MISS | FAILOPEN',
            },
          ].map((card) => (
            <div key={card.title} className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-zinc-900 dark:text-white">{card.title}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 font-mono">{card.badge}</span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{card.desc}</p>
              <code className="block p-2.5 rounded-xl bg-zinc-950 text-emerald-300 text-[10px] font-mono overflow-x-auto">{card.snippet}</code>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
