'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  LifeBuoy,
  Loader2,
  MessageSquarePlus,
  Send,
  X,
  AlertCircle,
} from 'lucide-react';
import CustomSelect from '@/components/ui/CustomSelect';
import { getApiBase, getAuthToken } from '@/lib/api';

interface UserTicket {
  id: string;
  ticketNumber: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  message: string;
  adminReply?: string | null;
  createdAt: string;
}

const CATEGORY_OPTIONS = [
  { value: 'GENERAL', label: 'General Platform Question' },
  { value: 'CAPI_TRACKING', label: 'Meta CAPI / Pixel / Attribution' },
  { value: 'DOMAIN_SSL', label: 'Custom Domain / Cloudflare SSL' },
  { value: 'BILLING', label: 'Plan / Billing / Upgrade' },
  { value: 'BUG', label: 'Report a Technical Issue' },
  { value: 'FEATURE', label: 'Feature Request' },
];

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low Priority' },
  { value: 'NORMAL', label: 'Normal Priority' },
  { value: 'HIGH', label: 'High Priority' },
  { value: 'URGENT', label: 'Urgent (Campaign Impacted)' },
];

function statusStyle(status: string): string {
  switch (status) {
    case 'RESOLVED':
    case 'CLOSED':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
    case 'IN_PROGRESS':
      return 'bg-primary-600/10 text-primary-600 dark:text-primary-400 border-primary-500/25';
    default:
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25';
  }
}

export function FloatingSupportWidget() {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'new' | 'tickets'>('new');

  const [category, setCategory] = useState('GENERAL');
  const [priority, setPriority] = useState('NORMAL');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdTicketNo, setCreatedTicketNo] = useState<string | null>(null);

  const [tickets, setTickets] = useState<UserTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const extractLinkIdFromPath = (): string | undefined => {
    const match = pathname.match(/\/traffic-director\/links\/([^/?]+)/);
    return match?.[1] && match[1] !== 'default' ? match[1] : undefined;
  };

  const fetchMyTickets = useCallback(async () => {
    const token = getAuthToken();
    if (!token) return;
    setLoadingTickets(true);
    try {
      const res = await fetch(`${getApiBase()}/api/v1/support/tickets`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success && Array.isArray(json.data)) {
        setTickets(json.data);
      }
    } catch {
      // Ignore network hiccup on passive ticket fetch
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  useEffect(() => {
    if (open && tab === 'tickets') {
      fetchMyTickets();
    }
  }, [open, tab, fetchMyTickets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedTicketNo(null);

    const token = getAuthToken();
    if (!token) {
      setErrorMsg('Please sign in again to raise a support ticket.');
      return;
    }
    if (subject.trim().length < 3) {
      setErrorMsg('Please enter a short subject (at least 3 characters).');
      return;
    }
    if (message.trim().length < 5) {
      setErrorMsg('Please describe your issue (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${getApiBase()}/api/v1/support/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category,
          priority,
          subject: subject.trim(),
          message: message.trim(),
          pagePath: pathname,
          linkId: extractLinkIdFromPath(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to submit support ticket.');
      }

      setCreatedTicketNo(json.data?.ticketNumber || 'CREATED');
      setSubject('');
      setMessage('');
      fetchMyTickets();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to create ticket right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[9000] flex flex-col items-end">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="mb-3 w-[calc(100vw-2rem)] sm:w-[390px] rounded-2xl border border-zinc-200/90 dark:border-white/10 bg-white/95 dark:bg-[#101117]/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between bg-zinc-50/80 dark:bg-[#141620]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary-600/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                  <LifeBuoy className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-950 dark:text-white leading-tight">
                    180 Operations Support
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Context-aware priority desk
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close support popover"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Tab Bar */}
            <div className="px-4 pt-3 flex gap-2 border-b border-zinc-200/70 dark:border-white/10 bg-white dark:bg-[#101117]">
              <button
                type="button"
                onClick={() => {
                  setTab('new');
                  setErrorMsg(null);
                }}
                className={`pb-2.5 px-1 text-xs font-semibold border-b-2 transition cursor-pointer ${
                  tab === 'new'
                    ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                New Ticket
              </button>
              <button
                type="button"
                onClick={() => setTab('tickets')}
                className={`pb-2.5 px-1 text-xs font-semibold border-b-2 transition cursor-pointer ${
                  tab === 'tickets'
                    ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                My Tickets {tickets.length > 0 ? `(${tickets.length})` : ''}
              </button>
            </div>

            {/* Body */}
            <div className="p-4 max-h-[420px] overflow-y-auto">
              {tab === 'new' ? (
                createdTicketNo ? (
                  <div className="py-6 text-center space-y-3">
                    <div className="mx-auto w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-zinc-950 dark:text-white">
                      Ticket Raised ({createdTicketNo})
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Our operations & engineering desk received your ticket along with your current screen context.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCreatedTicketNo(null);
                          setTab('tickets');
                        }}
                        className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
                      >
                        View Status
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreatedTicketNo(null)}
                        className="px-3.5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-xs font-semibold text-white transition cursor-pointer"
                      >
                        New Ticket
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3">
                    {errorMsg && (
                      <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <CustomSelect
                      label="Topic"
                      size="sm"
                      value={category}
                      onChange={(v: string) => setCategory(v)}
                      options={CATEGORY_OPTIONS}
                      searchable={false}
                    />

                    <CustomSelect
                      label="Priority"
                      size="sm"
                      value={priority}
                      onChange={(v: string) => setPriority(v)}
                      options={PRIORITY_OPTIONS}
                      searchable={false}
                    />

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1">
                        Subject *
                      </label>
                      <input
                        type="text"
                        required
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="e.g. CAPI event deduplication check"
                        className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-xs sm:text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1">
                        Details *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Describe what happened or what you need help configuring..."
                        className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-xs sm:text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 truncate max-w-[180px]">
                        Route: {pathname}
                      </span>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white shadow-sm transition cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>{submitting ? 'Sending...' : 'Send Ticket'}</span>
                      </button>
                    </div>
                  </form>
                )
              ) : (
                <div className="space-y-2.5">
                  {loadingTickets ? (
                    <div className="py-8 flex items-center justify-center text-xs text-zinc-500 gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading your tickets...</span>
                    </div>
                  ) : tickets.length === 0 ? (
                    <div className="py-8 text-center space-y-2">
                      <Clock className="w-6 h-6 text-zinc-400 mx-auto" />
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        You have not submitted any support tickets yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab('new')}
                        className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
                      >
                        Raise your first ticket →
                      </button>
                    </div>
                  ) : (
                    tickets.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#151620] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                            {t.ticketNumber}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle(t.status)}`}
                          >
                            {t.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-zinc-950 dark:text-white">
                          {t.subject}
                        </p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-2">
                          {t.message}
                        </p>
                        {t.adminReply && (
                          <div className="mt-1.5 rounded-lg border border-primary-500/20 bg-primary-600/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-800 dark:text-zinc-200">
                            <strong className="font-semibold text-primary-600 dark:text-primary-400">
                              Support Reply:{' '}
                            </strong>
                            {t.adminReply}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Support Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle Support Ticket Popover"
        className="group inline-flex items-center gap-2 rounded-full bg-primary-600 hover:bg-primary-700 text-white px-4 py-3 shadow-xl shadow-primary-600/25 border border-white/15 transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
      >
        {open ? (
          <X className="w-4 h-4" />
        ) : (
          <MessageSquarePlus className="w-4 h-4" />
        )}
        <span className="text-xs font-bold tracking-wide">Support</span>
      </button>
    </div>
  );
}
