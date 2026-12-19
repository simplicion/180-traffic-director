'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Ban,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { ConfirmModal, UniversalSkeleton } from '@workspace/ui';
import { AdminShell } from '@/components/layout/AdminShell';
import CustomSelect from '@/components/ui/CustomSelect';
import { Drawer } from '@/components/ui/Drawer';
import { adminFetch, downloadCsvFile } from '@/lib/admin-api';

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  isActive: boolean;
  blockedReason?: string | null;
  blockedAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  trafficDirectorSubscription?: {
    planTier: string;
    status: string;
    maxLinks: number;
    amountCharged: number;
    currency: string;
  } | null;
  _count?: {
    trafficLinks: number;
    forms: number;
    supportTickets: number;
  };
}

interface UsersListResponse {
  users: AdminUserRow[];
  pagination: { page: number; total: number; totalPages: number };
}

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Accounts' },
  { value: 'ACTIVE', label: 'Active Only' },
  { value: 'BLOCKED', label: 'Blocked Only' },
  { value: 'DELETED', label: 'Soft Deleted' },
];

const PLAN_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Plans (Paid + Free)' },
  { value: 'PAID', label: 'Paid Users Only' },
  { value: 'FREE', label: 'Free Users Only' },
];

const PLAN_TIER_OPTIONS = [
  { value: 'FREE', label: 'FREE (1 Asset)' },
  { value: 'STARTER', label: 'STARTER (3 Assets)' },
  { value: 'PRO', label: 'PRO (11 Assets)' },
  { value: 'ENTERPRISE', label: 'ENTERPRISE (33 Assets)' },
];

export default function AdminUsersPage() {
  const [data, setData] = useState<UsersListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [page, setPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [overrideTier, setOverrideTier] = useState('FREE');
  const [overrideAmount, setOverrideAmount] = useState('0');
  const [overrideCurrency, setOverrideCurrency] = useState<'USD' | 'INR'>('USD');
  const [actionLoading, setActionLoading] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    type: 'block' | 'soft_delete';
    user: AdminUserRow;
  } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '25',
      });
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (planFilter !== 'ALL') qs.set('plan', planFilter);
      if (searchQ.trim()) qs.set('q', searchQ.trim());

      const res = await adminFetch<UsersListResponse>(`/api/v1/admin/users?${qs.toString()}`);
      setData(res);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load platform users.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, planFilter, searchQ]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleUnblock = async (user: AdminUserRow) => {
    try {
      await adminFetch(`/api/v1/admin/users/${user.id}/unblock`, { method: 'POST' });
      toast.success(`Unblocked ${user.email}`);
      await loadUsers();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to unblock user.');
    }
  };

  const handleRestore = async (user: AdminUserRow) => {
    try {
      await adminFetch(`/api/v1/admin/users/${user.id}/restore`, { method: 'POST' });
      toast.success(`Restored ${user.email}`);
      await loadUsers();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to restore user.');
    }
  };

  const handleConfirmModeration = async (reasonInput?: string) => {
    if (!confirmAction) return;
    setActionLoading(true);
    try {
      const reasonText = (reasonInput || '').trim();
      if (confirmAction.type === 'block') {
        await adminFetch(`/api/v1/admin/users/${confirmAction.user.id}/block`, {
          method: 'POST',
          body: JSON.stringify({ reason: reasonText || 'Suspended by administrator' }),
        });
        toast.success(`Blocked ${confirmAction.user.email} and paused links.`);
      } else {
        await adminFetch(`/api/v1/admin/users/${confirmAction.user.id}`, {
          method: 'DELETE',
          body: JSON.stringify({ reason: reasonText || 'Soft deleted by administrator' }),
        });
        toast.success(`Soft-deleted ${confirmAction.user.email}. Logs preserved.`);
      }
      setConfirmAction(null);
      await loadUsers();
    } catch (err: any) {
      toast.error(err?.message || 'Moderation action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const openUserInspector = (u: AdminUserRow) => {
    setSelectedUser(u);
    setOverrideTier(u.trafficDirectorSubscription?.planTier || 'FREE');
    setOverrideAmount(String(u.trafficDirectorSubscription?.amountCharged || 0));
    setOverrideCurrency(u.trafficDirectorSubscription?.currency === 'INR' ? 'INR' : 'USD');
  };

  const savePlanOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setActionLoading(true);
    try {
      await adminFetch(`/api/v1/admin/users/${selectedUser.id}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({
          planTier: overrideTier,
          amountCharged: Number(overrideAmount) || 0,
          currency: overrideCurrency,
        }),
      });
      toast.success(`Updated subscription plan for ${selectedUser.email}`);
      setSelectedUser(null);
      await loadUsers();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update plan.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    downloadCsvFile(
      '180-platform-users.csv',
      ['User ID', 'Name', 'Email', 'Plan', 'Status', 'Links', 'Forms', 'Created At'],
      data.users.map((u) => [
        u.id,
        u.name,
        u.email,
        u.trafficDirectorSubscription?.planTier || 'FREE',
        u.deletedAt ? 'SOFT_DELETED' : u.isActive ? 'ACTIVE' : 'BLOCKED',
        u._count?.trafficLinks ?? 0,
        u._count?.forms ?? 0,
        u.createdAt,
      ])
    );
  };

  return (
    <AdminShell
      title="Users & Account Moderation"
      subtitle="View all registered users, manage plan overrides, block abusive accounts, or soft-delete accounts (data & logs strictly preserved)."
      actions={
        <>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4 items-center">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => {
              setPage(1);
              setSearchQ(e.target.value);
            }}
            placeholder="Search by user email, name, or ID..."
            className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] pl-10 pr-3.5 py-2 text-xs sm:text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <CustomSelect
            value={statusFilter}
            onChange={(v: string) => {
              setPage(1);
              setStatusFilter(v);
            }}
            options={STATUS_OPTIONS}
            searchable={false}
            size="sm"
          />
        </div>
        <div className="md:col-span-3">
          <CustomSelect
            value={planFilter}
            onChange={(v: string) => {
              setPage(1);
              setPlanFilter(v);
            }}
            options={PLAN_FILTER_OPTIONS}
            searchable={false}
            size="sm"
          />
        </div>
      </div>

      {/* Users Table */}
      {loading && !data ? (
        <UniversalSkeleton type="table" count={5} />
      ) : (
      <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141620] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Plan Tier</th>
                <th className="py-3 px-4">Assets Usage</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4 text-right">Moderation Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/10 text-xs sm:text-sm">
              {!data?.users.length ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                    {loading ? 'Loading registered accounts...' : 'No matching user accounts found.'}
                  </td>
                </tr>
              ) : (
                data.users.map((u) => {
                  const isSoftDeleted = Boolean(u.deletedAt);
                  const isBlocked = !isSoftDeleted && u.isActive === false;
                  const planTier = u.trafficDirectorSubscription?.planTier || 'FREE';
                  const isPaid =
                    u.trafficDirectorSubscription?.status === 'ACTIVE' &&
                    (planTier !== 'FREE' || (u.trafficDirectorSubscription?.amountCharged || 0) > 0);

                  return (
                    <tr key={u.id} className="hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-zinc-950 dark:text-white">{u.name}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold border ${
                            isPaid
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                              : 'bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/10'
                          }`}
                        >
                          {planTier}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                        {u._count?.trafficLinks ?? 0} links &middot; {u._count?.forms ?? 0} forms &middot;{' '}
                        {u._count?.supportTickets ?? 0} tickets
                      </td>
                      <td className="py-3.5 px-4">
                        {isSoftDeleted ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 px-2.5 py-0.5 text-[11px] font-bold">
                            <Trash2 className="w-3 h-3" /> Soft Deleted
                          </span>
                        ) : isBlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25 px-2.5 py-0.5 text-[11px] font-bold">
                            <Ban className="w-3 h-3" /> Blocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openUserInspector(u)}
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
                          >
                            Plan
                          </button>
                          {isSoftDeleted ? (
                            <button
                              type="button"
                              onClick={() => handleRestore(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Restore
                            </button>
                          ) : (
                            <>
                              {isBlocked ? (
                                <button
                                  type="button"
                                  onClick={() => handleUnblock(u)}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition cursor-pointer"
                                >
                                  Unblock
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmAction({ type: 'block', user: u })}
                                  className="px-2.5 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 text-xs font-semibold transition cursor-pointer"
                                >
                                  Block
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ type: 'soft_delete', user: u })}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 text-xs font-semibold transition cursor-pointer"
                              >
                                Soft Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Simple Pagination */}
        {data && data.pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-zinc-200/80 dark:border-white/10 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} users)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-zinc-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-lg border border-zinc-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* User Inspector & Plan Override Drawer */}
      <Drawer
        isOpen={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser?.name || 'User Subscription'}
        description={selectedUser?.email}
        icon={<Users className="w-5 h-5 text-primary-600" />}
        maxWidth="max-w-md"
      >
        {selectedUser && (
          <form onSubmit={savePlanOverride} className="space-y-4">
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">User ID:</span>
                <span className="font-mono text-zinc-800 dark:text-zinc-200 truncate max-w-[220px]">{selectedUser.id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Phone:</span>
                <span className="font-mono text-zinc-800 dark:text-zinc-200">{selectedUser.phone || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Assets:</span>
                <span className="font-mono text-zinc-800 dark:text-zinc-200">
                  {selectedUser._count?.trafficLinks ?? 0} links · {selectedUser._count?.forms ?? 0} forms · {selectedUser._count?.supportTickets ?? 0} tickets
                </span>
              </div>
              {selectedUser.blockedReason && (
                <div className="flex justify-between gap-2 pt-1 border-t border-zinc-200 dark:border-white/10">
                  <span className="text-amber-600 dark:text-amber-400">Reason:</span>
                  <span className="text-zinc-800 dark:text-zinc-200 text-right">{selectedUser.blockedReason}</span>
                </div>
              )}
            </div>

            <CustomSelect
              label="Assigned Plan Tier"
              value={overrideTier}
              onChange={(v: string) => setOverrideTier(v)}
              options={PLAN_TIER_OPTIONS}
              searchable={false}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Amount Charged
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={overrideAmount}
                  onChange={(e) => setOverrideAmount(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none"
                />
              </div>
              <CustomSelect
                label="Currency"
                value={overrideCurrency}
                onChange={(v: any) => setOverrideCurrency(v)}
                options={[
                  { value: 'USD', label: 'USD ($)' },
                  { value: 'INR', label: 'INR (₹)' },
                ]}
                searchable={false}
              />
            </div>
            <button
              type="submit"
              disabled={actionLoading}
              className="w-full rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-5 py-3 text-sm font-bold text-white transition cursor-pointer"
            >
              {actionLoading ? 'Saving...' : 'Update User Plan'}
            </button>
          </form>
        )}
      </Drawer>

      {/* Block / Soft Delete Shared ConfirmModal */}
      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'soft_delete'
            ? `Soft Delete ${confirmAction?.user.email}?`
            : `Block ${confirmAction?.user.email}?`
        }
        message={
          confirmAction?.type === 'soft_delete'
            ? 'Soft delete sets deletedAt, revokes API & portal access, and pauses active links while strictly preserving all database logs and billing records.'
            : 'Blocking immediately denies API & dashboard access (HTTP 403) and pauses active Smart Links until unblocked.'
        }
        type="prompt"
        variant={confirmAction?.type === 'soft_delete' ? 'danger' : 'warning'}
        placeholder="Enter audit reason (logged in AdminAuditLog)..."
        confirmText={
          confirmAction?.type === 'soft_delete'
            ? 'Confirm Soft Delete'
            : 'Confirm Block User'
        }
        loading={actionLoading}
        onConfirm={(val) => handleConfirmModeration(val)}
        onCancel={() => setConfirmAction(null)}
      />
    </AdminShell>
  );
}
