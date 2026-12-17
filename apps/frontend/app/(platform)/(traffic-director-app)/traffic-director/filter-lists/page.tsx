"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, Plus, Search, Trash2, Edit3, Check, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { Drawer } from '@/components/ui/Drawer';
import CustomSelect from '@/components/ui/CustomSelect';
import { LogoLoader, ConfirmModal } from '@workspace/ui';

interface FilterListItem {
  id: string;
  name: string;
  label?: string | null;
  listType: 'BLACKLIST' | 'ALLOWLIST';
  ips: string[];
  isps: string[];
  asns: string[];
  userAgents: string[];
  countries: string[];
  referrers: string[];
  isActive: boolean;
  createdAt: string;
  _count?: { links: number };
}

export default function FilterListsPage() {
  const [lists, setLists] = useState<FilterListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BLACKLIST' | 'ALLOWLIST'>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | '7D' | '30D'>('ALL');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingList, setEditingList] = useState<FilterListItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [listType, setListType] = useState<'BLACKLIST' | 'ALLOWLIST'>('BLACKLIST');
  const [ipsText, setIpsText] = useState('');
  const [ispsText, setIspsText] = useState('');
  const [asnsText, setAsnsText] = useState('');
  const [uaText, setUaText] = useState('');
  const [countriesText, setCountriesText] = useState('');
  const [referrersText, setReferrersText] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<{ open: boolean; list: FilterListItem | null; loading: boolean }>({
    open: false,
    list: null,
    loading: false,
  });

  const loadLists = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/v1/traffic-director/filter-lists');
      setLists(res.data?.data?.lists || []);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to load filter lists');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLists();
  }, []);

  const openCreate = () => {
    setEditingList(null);
    setName('');
    setLabel('');
    setListType('BLACKLIST');
    setIpsText('');
    setIspsText('');
    setAsnsText('');
    setUaText('');
    setCountriesText('');
    setReferrersText('');
    setDrawerOpen(true);
  };

  const openEdit = (item: FilterListItem) => {
    setEditingList(item);
    setName(item.name || '');
    setLabel(item.label || '');
    setListType(item.listType || 'BLACKLIST');
    setIpsText((item.ips || []).join('\n'));
    setIspsText((item.isps || []).join('\n'));
    setAsnsText((item.asns || []).join('\n'));
    setUaText((item.userAgents || []).join('\n'));
    setCountriesText((item.countries || []).join(', '));
    setReferrersText((item.referrers || []).join('\n'));
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('List Name is required');
      return;
    }

    const splitLines = (v: string) => v.split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
    const payload = {
      name: name.trim(),
      label: label.trim() || undefined,
      listType,
      ips: splitLines(ipsText),
      isps: splitLines(ispsText),
      asns: splitLines(asnsText),
      userAgents: splitLines(uaText),
      countries: splitLines(countriesText),
      referrers: splitLines(referrersText),
    };

    try {
      setSaving(true);
      if (editingList) {
        await api.put(`/api/v1/traffic-director/filter-lists/${editingList.id}`, payload);
        toast.success('Filter List updated');
      } else {
        await api.post('/api/v1/traffic-director/filter-lists', payload);
        toast.success('Filter List created');
      }
      setDrawerOpen(false);
      loadLists();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to save filter list');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget.list) return;
    try {
      setDeleteTarget((p) => ({ ...p, loading: true }));
      await api.delete(`/api/v1/traffic-director/filter-lists/${deleteTarget.list.id}`);
      toast.success('Filter List deleted');
      setDeleteTarget({ open: false, list: null, loading: false });
      loadLists();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Delete failed');
      setDeleteTarget((p) => ({ ...p, loading: false }));
    }
  };

  const filteredLists = useMemo(() => {
    const now = Date.now();
    return lists.filter((item) => {
      if (typeFilter !== 'ALL' && item.listType !== typeFilter) return false;
      if (dateFilter !== 'ALL') {
        const createdMs = new Date(item.createdAt).getTime();
        if (dateFilter === 'TODAY') {
          const startOfToday = new Date();
          startOfToday.setHours(0, 0, 0, 0);
          if (createdMs < startOfToday.getTime()) return false;
        } else if (dateFilter === '7D' && now - createdMs > 7 * 86400_000) {
          return false;
        } else if (dateFilter === '30D' && now - createdMs > 30 * 86400_000) {
          return false;
        }
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        (item.label || '').toLowerCase().includes(q)
      );
    });
  }, [lists, searchQuery, typeFilter, dateFilter]);

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-violet-600 dark:text-violet-400" />
            <span>Global Filter Lists</span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">
            Create reusable IPv4/IPv6 CIDR, ISP, ASN, User-Agent, Country, and Referrer Allow/Black lists and enforce them across multiple Smart Links.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-md shadow-violet-500/20 transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create List</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-gray-200 dark:border-white/10 backdrop-blur-md">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name or label..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            {(['ALL', 'BLACKLIST', 'ALLOWLIST'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  typeFilter === t
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-gray-50 dark:bg-zinc-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-zinc-700'
                }`}
              >
                {t === 'ALL' ? 'All Lists' : t === 'BLACKLIST' ? 'Black List' : 'Allow List'}
              </button>
            ))}
          </div>
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
          >
            <option value="ALL">All Dates</option>
            <option value="TODAY">Created Today</option>
            <option value="7D">Last 7 Days</option>
            <option value="30D">Last 30 Days</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-gray-200 dark:border-white/10 overflow-hidden backdrop-blur-md">
        {loading ? (
          <div className="py-16 flex justify-center">
            <LogoLoader className="w-6 h-6 animate-spin text-violet-600" />
          </div>
        ) : filteredLists.length === 0 ? (
          <div className="py-14 text-center space-y-3 px-4">
            <ShieldCheck className="w-10 h-10 mx-auto text-gray-300 dark:text-zinc-700" />
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">No Filter Lists configured yet</p>
            <p className="text-xs text-gray-500 dark:text-zinc-400 max-w-md mx-auto">
              Create your first Allow List or Black List once, then attach it to any Smart Link inside Threat Shield.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 dark:bg-zinc-950/60 border-b border-gray-200 dark:border-white/10 text-gray-500 dark:text-zinc-400 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Label</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">List Type</th>
                  <th className="px-4 py-3">Conditions Summary</th>
                  <th className="px-4 py-3">Attached Flows</th>
                  <th className="px-4 py-3 text-right">Management</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/70 dark:divide-white/5">
                {filteredLists.map((item) => {
                  const totalConditions =
                    (item.ips?.length || 0) +
                    (item.isps?.length || 0) +
                    (item.asns?.length || 0) +
                    (item.userAgents?.length || 0) +
                    (item.countries?.length || 0) +
                    (item.referrers?.length || 0);
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/60 dark:hover:bg-zinc-800/40 transition">
                      <td className="px-4 py-3 font-mono text-gray-500 dark:text-zinc-400 whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        {item.label ? (
                          <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-semibold text-gray-700 dark:text-gray-300">
                            {item.label}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">{item.name}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.listType === 'ALLOWLIST'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                        }`}>
                          {item.listType === 'ALLOWLIST' ? 'Allow List' : 'Black List'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-zinc-300 font-mono">
                        {totalConditions} entries ({item.ips?.length || 0} IP/CIDR, {item.asns?.length || 0} ASN, {item.isps?.length || 0} ISP, {item.userAgents?.length || 0} UA)
                      </td>
                      <td className="px-4 py-3 font-semibold text-violet-600 dark:text-violet-400">
                        {item._count?.links ?? 0} links
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEdit(item)}
                            className="p-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-600 dark:text-gray-300 cursor-pointer"
                            title="Edit List"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget({ open: true, list: item, loading: false })}
                            className="p-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-gray-400 hover:text-rose-600 cursor-pointer"
                            title="Delete List"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Drawer */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingList ? `Edit Filter List: ${editingList.name}` : 'List Creation'}
        description="Define reusable IPv4/IPv6 CIDR, ISP, ASN, User-Agent, Country, and Referrer entries."
        maxWidth="max-w-xl"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save List'}</span>
            </button>
          </div>
        }
      >
        <form onSubmit={handleSave} className="space-y-4 p-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Verified Office & QA Team"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Security / Ops"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">List Type</label>
            <CustomSelect
              searchable={false}
              value={listType}
              onChange={(e: any) => setListType((e?.target?.value ?? e) as any)}
              options={[
                { value: 'BLACKLIST', label: 'Black List (Block Matching Visitors to Safe Fallback)' },
                { value: 'ALLOWLIST', label: 'Allow List (Bypass Firewalls & Route Directly)' },
              ]}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">IP / CIDR Subnets (IPv4 & IPv6, one per line)</label>
            <textarea
              rows={3}
              value={ipsText}
              onChange={(e) => setIpsText(e.target.value)}
              placeholder={"198.51.100.45\n203.0.113.0/24\n2a03:2880::/32"}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono text-gray-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">ISP Names (one per line)</label>
              <textarea
                rows={3}
                value={ispsText}
                onChange={(e) => setIspsText(e.target.value)}
                placeholder={"DigitalOcean\nAmazon\nOVH"}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">ASNs (one per line)</label>
              <textarea
                rows={3}
                value={asnsText}
                onChange={(e) => setAsnsText(e.target.value)}
                placeholder={"32934\n16509\n14061"}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">User-Agent Signatures (one per line)</label>
            <textarea
              rows={2}
              value={uaText}
              onChange={(e) => setUaText(e.target.value)}
              placeholder={"HeadlessChrome\nPlaywright\nAdPlexity"}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono text-gray-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Country ISO Codes</label>
              <input
                type="text"
                value={countriesText}
                onChange={(e) => setCountriesText(e.target.value)}
                placeholder="IE, RU, CN"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Referrer Domains</label>
              <input
                type="text"
                value={referrersText}
                onChange={(e) => setReferrersText(e.target.value)}
                placeholder="spytool.io, crawler.net"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono text-gray-900 dark:text-white"
              />
            </div>
          </div>
        </form>
      </Drawer>

      <ConfirmModal
        isOpen={deleteTarget.open}
        title="Delete Filter List"
        message={`Delete "${deleteTarget.list?.name || ''}"? It will be detached from all linked flows.`}
        confirmText="Delete List"
        cancelText="Cancel"
        variant="danger"
        loading={deleteTarget.loading}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget({ open: false, list: null, loading: false })}
      />
    </div>
  );
}
