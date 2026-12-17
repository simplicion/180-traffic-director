"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Server, Plus, RefreshCw, Trash2, CheckCircle2, Clock, AlertTriangle, ExternalLink, Search } from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { LogoLoader, ConfirmModal } from '@workspace/ui';
import CustomSelect from '@/components/ui/CustomSelect';

interface DomainItem {
  id: string;
  domain: string;
  type: string;
  targetId: string;
  status: string;
  sslStatus: string;
  createdAt: string;
  verifiedAt?: string | null;
  lastCheckedAt?: string | null;
}

export default function CustomDomainsConsolePage() {
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [links, setLinks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<'ALL' | 'CONNECTED' | 'WAITING' | 'NOT_CONNECTED' | 'FLAGGED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [newDomain, setNewDomain] = useState('');
  const [targetLinkId, setTargetLinkId] = useState('');
  const [adding, setAdding] = useState(false);
  const [verifyingDomain, setVerifyingDomain] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ open: boolean; domain: string; loading: boolean; typedConfirm: string }>({
    open: false,
    domain: '',
    loading: false,
    typedConfirm: '',
  });
  const [expandedDnsDomain, setExpandedDnsDomain] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [domRes, linksRes] = await Promise.all([
        api.get('/api/v1/domains').catch(() => ({ data: { data: { domains: [] } } })),
        api.get('/api/v1/traffic-director/links', { params: { limit: 100 } }).catch(() => ({ data: { data: { links: [] } } })),
      ]);
      const domList: DomainItem[] = domRes.data?.data?.domains || [];
      const linkList: any[] = linksRes.data?.data?.links || [];
      setDomains(domList);
      setLinks(linkList);
      if (!targetLinkId && linkList.length > 0) {
        setTargetLinkId(linkList[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newDomain.trim().toLowerCase().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    if (!clean) {
      toast.error('Enter a valid hostname (e.g. go.yourdomain.com)');
      return;
    }
    if (!targetLinkId) {
      toast.error('Select a Smart Link to bind');
      return;
    }

    try {
      setAdding(true);
      await api.post('/api/v1/domains', {
        domain: clean,
        type: 'TRAFFIC_LINK',
        targetId: targetLinkId,
      });
      toast.success(`Added ${clean} — point CNAME/A DNS records and verify`);
      setNewDomain('');
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.error || err.message || 'Failed to add domain');
    } finally {
      setAdding(false);
    }
  };

  const handleVerify = async (domain: string) => {
    try {
      setVerifyingDomain(domain);
      const res = await api.post(`/api/v1/domains/${encodeURIComponent(domain)}/verify`);
      toast.success(res.data?.message || `Verified ${domain}`);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'DNS verification pending or failed');
    } finally {
      setVerifyingDomain(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget.domain) return;
    if (deleteTarget.typedConfirm.trim().toLowerCase() !== deleteTarget.domain.toLowerCase()) {
      toast.error(`Type "${deleteTarget.domain}" exactly to confirm permanent deletion`);
      return;
    }
    try {
      setDeleteTarget((p) => ({ ...p, loading: true }));
      await api.delete(`/api/v1/domains/${encodeURIComponent(deleteTarget.domain)}`);
      toast.success(`Removed ${deleteTarget.domain}`);
      setDeleteTarget({ open: false, domain: '', loading: false, typedConfirm: '' });
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to delete domain');
      setDeleteTarget((p) => ({ ...p, loading: false }));
    }
  };

  const filteredDomains = useMemo(() => {
    return domains.filter((d) => {
      if (statusTab === 'CONNECTED' && d.status !== 'ACTIVE') return false;
      if (statusTab === 'WAITING' && d.status !== 'PENDING_VERIFICATION') return false;
      if (statusTab === 'NOT_CONNECTED' && d.status !== 'FAILED' && d.status !== 'REMOVED') return false;
      if (statusTab === 'FLAGGED' && d.sslStatus !== 'FAILED') return false;
      if (searchQuery.trim() && !d.domain.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [domains, statusTab, searchQuery]);

  const linkMap = useMemo(() => new Map(links.map((l) => [l.id, l])), [links]);

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2.5">
          <Server className="w-6 h-6 text-violet-600 dark:text-violet-400" />
          <span>Custom Domains &amp; Edge Routing</span>
        </h1>
        <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">
          Bind your first-party domain for zero-redirect HTTP 200 OK delivery and automatic SSL provisioning without uploading PHP files.
        </p>
      </div>

      {/* Add Domain Card */}
      <form
        onSubmit={handleAddDomain}
        className="relative z-30 p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-gray-200 dark:border-white/10 backdrop-blur-md space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
              Hostname (No http/https) *
            </label>
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="go.example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm font-mono text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
              Bind to Smart Link *
            </label>
            <CustomSelect
              value={targetLinkId}
              onChange={(e: any) => setTargetLinkId(e?.target?.value ?? e)}
              options={links.map((l) => ({ value: l.id, label: `${l.name} (/${l.slug})` }))}
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="h-10 px-5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{adding ? 'Connecting...' : 'Add Custom Domain'}</span>
          </button>
        </div>
        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
          Important: Deleting a bound domain permanently detaches routing and SSL bindings for that hostname.
        </p>
      </form>

      {/* Status Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ALL', label: 'All Domains' },
            { id: 'CONNECTED', label: 'Connected' },
            { id: 'WAITING', label: 'Waiting DNS' },
            { id: 'NOT_CONNECTED', label: 'Not Connected' },
            { id: 'FLAGGED', label: 'SSL Warnings' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                statusTab === tab.id
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-zinc-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter hostname..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-gray-900 dark:text-white"
          />
        </div>
      </div>

      {/* Domains Table */}
      <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-gray-200 dark:border-white/10 overflow-hidden backdrop-blur-md">
        {loading ? (
          <div className="py-14 flex justify-center">
            <LogoLoader className="w-6 h-6 animate-spin text-violet-600" />
          </div>
        ) : filteredDomains.length === 0 ? (
          <div className="py-14 text-center text-sm text-gray-500 dark:text-zinc-400">
            No domains found in this view.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 dark:bg-zinc-950/60 border-b border-gray-200 dark:border-white/10 text-gray-500 dark:text-zinc-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">Bound Smart Link</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">SSL</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/70 dark:divide-white/5">
                {filteredDomains.map((item: any) => {
                  const linked = linkMap.get(item.targetId);
                  const isExpanded = expandedDnsDomain === item.domain;
                  const records: Array<{ type: string; name: string; value: string; description?: string }> =
                    Array.isArray(item.verificationData?.records) && item.verificationData.records.length > 0
                      ? item.verificationData.records
                      : item.isApex
                        ? [
                            { type: 'A', name: '@', value: 'Edge Server Anycast IP', description: 'Apex domain routing record' },
                            { type: 'CNAME', name: 'www', value: 'cname.vercel-dns.com', description: 'WWW alias routing' },
                          ]
                        : [
                            { type: 'CNAME', name: item.domain.split('.')[0] || 'go', value: 'cname.vercel-dns.com', description: 'Point subdomain CNAME to 180 edge gateway' },
                          ];
                  return (
                    <React.Fragment key={item.id}>
                      <tr className="hover:bg-gray-50/60 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3 font-mono text-gray-500 dark:text-zinc-400 whitespace-nowrap">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                          <span>{item.domain}</span>
                          <a href={`https://${item.domain}`} target="_blank" rel="noreferrer" className="text-gray-400 hover:text-violet-500">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                        <td className="px-4 py-3">
                          {linked ? (
                            <Link href={`/traffic-director/links/${linked.id}`} className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                              {linked.name} (/{linked.slug})
                            </Link>
                          ) : (
                            <span className="font-mono text-gray-400">{item.targetId}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {item.status === 'ACTIVE' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">
                              <CheckCircle2 className="w-3 h-3" /> Connected
                            </span>
                          ) : item.status === 'PENDING_VERIFICATION' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-[10px]">
                              <Clock className="w-3 h-3" /> Waiting DNS
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-[10px]">
                              <AlertTriangle className="w-3 h-3" /> Not Connected
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-gray-600 dark:text-zinc-300">{item.sslStatus}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setExpandedDnsDomain(isExpanded ? null : item.domain)}
                              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-700 dark:text-gray-300 font-semibold text-[11px] whitespace-nowrap cursor-pointer"
                            >
                              {isExpanded ? 'Hide DNS' : 'DNS Records'}
                            </button>
                            <button
                              onClick={() => handleVerify(item.domain)}
                              disabled={verifyingDomain === item.domain}
                              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-zinc-700 hover:bg-violet-50 dark:hover:bg-violet-950/30 text-violet-600 dark:text-violet-400 font-semibold text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <RefreshCw className={`w-3 h-3 ${verifyingDomain === item.domain ? 'animate-spin' : ''}`} />
                              <span>Verify</span>
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ open: true, domain: item.domain, loading: false, typedConfirm: '' })}
                              className="p-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-gray-400 hover:text-rose-600 cursor-pointer"
                              title="Delete Domain"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-gray-50/70 dark:bg-zinc-950/70">
                          <td colSpan={6} className="px-6 py-4 space-y-2">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                              Required Registrar DNS Records for {item.domain}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {records.map((rec, idx) => (
                                <div key={idx} className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-xs font-mono space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 font-bold">{rec.type}</span>
                                    <span className="text-gray-700 dark:text-gray-200">Host: <strong>{rec.name}</strong></span>
                                  </div>
                                  <div className="text-emerald-600 dark:text-emerald-400 break-all">Value: {rec.value}</div>
                                  {rec.description && <div className="text-[10px] font-sans text-gray-400">{rec.description}</div>}
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteTarget.open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Permanently Remove Custom Domain
            </h3>
            <p className="text-xs text-gray-600 dark:text-zinc-400 leading-relaxed">
              Deleting <strong className="font-mono text-rose-500">{deleteTarget.domain}</strong> will immediately disable edge routing and SSL mapping. Type the exact hostname below to confirm:
            </p>
            <input
              type="text"
              value={deleteTarget.typedConfirm}
              onChange={(e) => setDeleteTarget((p) => ({ ...p, typedConfirm: e.target.value }))}
              placeholder={deleteTarget.domain}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 text-xs font-mono text-gray-900 dark:text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget({ open: false, domain: '', loading: false, typedConfirm: '' })}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  deleteTarget.loading ||
                  deleteTarget.typedConfirm.trim().toLowerCase() !== deleteTarget.domain.toLowerCase()
                }
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {deleteTarget.loading ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
