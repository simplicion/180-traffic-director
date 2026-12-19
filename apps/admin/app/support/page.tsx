'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LifeBuoy, Mail, RefreshCw, Search } from 'lucide-react';
import { UniversalSkeleton } from '@workspace/ui';
import { AdminShell } from '@/components/layout/AdminShell';
import CustomSelect from '@/components/ui/CustomSelect';
import { Drawer } from '@/components/ui/Drawer';
import { adminFetch } from '@/lib/admin-api';

interface SupportTicketRow {
  id: string;
  ticketNumber: string;
  userId: string;
  userEmail: string;
  userName: string;
  planTierSnapshot: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  message: string;
  pagePath?: string | null;
  linkId?: string | null;
  adminReply?: string | null;
  internalNote?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

interface TicketsResponse {
  tickets: SupportTicketRow[];
  pagination: { page: number; total: number; totalPages: number };
  summary: { openCount: number; urgentCount: number };
}

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
];

const PRIORITY_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Priorities' },
  { value: 'URGENT', label: 'Urgent' },
  { value: 'HIGH', label: 'High' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'LOW', label: 'Low' },
];

const CATEGORY_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'GENERAL', label: 'General' },
  { value: 'CAPI_TRACKING', label: 'CAPI / Tracking' },
  { value: 'DOMAIN_SSL', label: 'Domain / SSL' },
  { value: 'BILLING', label: 'Billing' },
  { value: 'BUG', label: 'Technical Issue' },
  { value: 'FEATURE', label: 'Feature Request' },
];

export default function AdminSupportPage() {
  const [data, setData] = useState<TicketsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<SupportTicketRow | null>(null);
  const [editStatus, setEditStatus] = useState('OPEN');
  const [editPriority, setEditPriority] = useState('NORMAL');
  const [editReply, setEditReply] = useState('');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '25',
      });
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (priorityFilter !== 'ALL') qs.set('priority', priorityFilter);
      if (categoryFilter !== 'ALL') qs.set('category', categoryFilter);
      if (searchQ.trim()) qs.set('q', searchQ.trim());
      const res = await adminFetch<TicketsResponse>(`/api/v1/admin/support/tickets?${qs.toString()}`);
      setData(res);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load support tickets.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, priorityFilter, categoryFilter, searchQ]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openTicketDrawer = (ticket: SupportTicketRow) => {
    setSelected(ticket);
    setEditStatus(ticket.status);
    setEditPriority(ticket.priority);
    setEditReply(ticket.adminReply || '');
    setEditNote(ticket.internalNote || '');
  };

  const handleSaveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await adminFetch(`/api/v1/admin/support/tickets/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          priority: editPriority,
          adminReply: editReply,
          internalNote: editNote,
        }),
      });
      toast.success(`Ticket ${selected.ticketNumber} updated.`);
      setSelected(null);
      await loadTickets();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update ticket.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Support Tickets Inbox"
      subtitle={`Tickets submitted from the floating support popover on 180trafficdirector.pro (${data?.summary.openCount ?? 0} open, ${data?.summary.urgentCount ?? 0} urgent).`}
      actions={
        <button
          type="button"
          onClick={loadTickets}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      }
    >
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4 items-center">
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => {
              setPage(1);
              setSearchQ(e.target.value);
            }}
            placeholder="Search ticket ID (TD-...), email, or subject..."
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
            options={STATUS_FILTER_OPTIONS}
            searchable={false}
            size="sm"
          />
        </div>
        <div className="md:col-span-2">
          <CustomSelect
            value={priorityFilter}
            onChange={(v: string) => {
              setPage(1);
              setPriorityFilter(v);
            }}
            options={PRIORITY_FILTER_OPTIONS}
            searchable={false}
            size="sm"
          />
        </div>
        <div className="md:col-span-3">
          <CustomSelect
            value={categoryFilter}
            onChange={(v: string) => {
              setPage(1);
              setCategoryFilter(v);
            }}
            options={CATEGORY_FILTER_OPTIONS}
            searchable={false}
            size="sm"
          />
        </div>
      </div>

      {/* Tickets Table */}
      {loading && !data ? (
        <UniversalSkeleton type="table" count={5} />
      ) : (
      <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141620] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Reporter & Plan</th>
                <th className="py-3 px-4">Subject & Route</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/10 text-xs sm:text-sm">
              {!data?.tickets.length ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                    {loading ? 'Loading support queue...' : 'No support tickets match the selected filters.'}
                  </td>
                </tr>
              ) : (
                data.tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                      {ticket.ticketNumber}
                      <span className="block text-[10px] font-normal text-zinc-400">
                        {new Date(ticket.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-zinc-950 dark:text-white">{ticket.userName}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{ticket.userEmail}</p>
                      <span className="inline-block mt-0.5 rounded bg-zinc-100 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">
                        {ticket.planTierSnapshot}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="font-bold text-zinc-950 dark:text-white truncate">{ticket.subject}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{ticket.message}</p>
                      {ticket.pagePath && (
                        <span className="font-mono text-[10px] text-zinc-400 truncate block">
                          {ticket.pagePath}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-bold">
                      <span
                        className={
                          ticket.priority === 'URGENT'
                            ? 'text-rose-600 dark:text-rose-400'
                            : ticket.priority === 'HIGH'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-zinc-600 dark:text-zinc-300'
                        }
                      >
                        {ticket.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center rounded-full border border-zinc-200 dark:border-white/10 px-2.5 py-0.5 text-[11px] font-bold">
                        {ticket.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openTicketDrawer(ticket)}
                        className="px-3.5 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-xs font-semibold text-white transition cursor-pointer"
                      >
                        Respond
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && data.pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-zinc-200/80 dark:border-white/10 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} tickets)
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

      {/* Ticket Response Drawer */}
      <Drawer
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.ticketNumber} · ${selected.subject}` : 'Ticket Details'}
        description={selected ? `${selected.userName} (${selected.userEmail}) · Plan: ${selected.planTierSnapshot}` : ''}
        icon={<LifeBuoy className="w-5 h-5 text-primary-600" />}
        maxWidth="max-w-lg"
      >
        {selected && (
          <form onSubmit={handleSaveTicket} className="space-y-4">
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Category:</span>
                <span className="font-bold text-zinc-900 dark:text-white">{selected.category}</span>
              </div>
              {selected.pagePath && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Page Context:</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate">{selected.pagePath}</span>
                </div>
              )}
              {selected.linkId && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Link ID:</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300">{selected.linkId}</span>
                </div>
              )}
              <div className="pt-2 border-t border-zinc-200 dark:border-white/10">
                <span className="block text-zinc-500 mb-1">User Message:</span>
                <p className="text-sm text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap leading-relaxed">
                  {selected.message}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <CustomSelect
                label="Status"
                value={editStatus}
                onChange={(v: string) => setEditStatus(v)}
                options={STATUS_FILTER_OPTIONS.filter((o) => o.value !== 'ALL')}
                searchable={false}
              />
              <CustomSelect
                label="Priority"
                value={editPriority}
                onChange={(v: string) => setEditPriority(v)}
                options={PRIORITY_FILTER_OPTIONS.filter((o) => o.value !== 'ALL')}
                searchable={false}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                Public Reply (Visible in User Support Popover)
              </label>
              <textarea
                rows={4}
                value={editReply}
                onChange={(e) => setEditReply(e.target.value)}
                placeholder="Write a helpful response visible to the customer inside their dashboard..."
                className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                Internal Admin Note (Hidden from User)
              </label>
              <textarea
                rows={2}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Internal engineering/ops notes..."
                className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <a
                href={`mailto:${selected.userEmail}?subject=${encodeURIComponent(
                  `Re: [${selected.ticketNumber}] ${selected.subject}`
                )}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email User</span>
              </a>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-6 py-2.5 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
              >
                {saving ? 'Updating...' : 'Save Ticket Update'}
              </button>
            </div>
          </form>
        )}
      </Drawer>
    </AdminShell>
  );
}
