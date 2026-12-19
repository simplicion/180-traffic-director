'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import CustomSelect from '@/components/ui/CustomSelect';
import { Drawer } from '@/components/ui/Drawer';
import { UniversalSkeleton } from '@workspace/ui';
import { adminFetch, downloadCsvFile } from '@/lib/admin-api';

export interface OfferingSummary {
  slug: string;
  offeringType: 'course' | 'service';
  title: string;
  category: string;
  badge: string;
  defaultPriceInr: number;
  defaultPriceUsd: number;
  billingCycle: string;
  totalFillouts: number;
  paidCount: number;
  unpaidCount: number;
  revenueInr: number;
  revenueUsd: number;
  unpaidPipelineInr: number;
}

export interface SubmissionLeadRow {
  submissionId: string;
  submittedAt: string;
  offeringType: 'course' | 'service';
  selectedOffering: string;
  offeringTitle: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  websiteUrl: string;
  monthlyBudget: string;
  experienceLevel: string;
  targetVertical: string;
  primaryGoal: string;
  requirementsNotes: string;
  sourcePage: string;
  utmSource: string;
  utmCampaign: string;
  fbclid: string;
  paymentStatus: 'PAID' | 'UNPAID';
  amount: number;
  currency: 'INR' | 'USD';
  pipelineStage: string;
  paymentReference: string | null;
  adminNote: string | null;
  markedPaidAt: string | null;
}

interface OfferingDetailResponse {
  offering: OfferingSummary;
  submissions: SubmissionLeadRow[];
}

const PAYMENT_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Fill-outs' },
  { value: 'PAID', label: 'Paid Only' },
  { value: 'UNPAID', label: 'Unpaid Only' },
];

const PIPELINE_STAGE_OPTIONS = [
  { value: 'NEW', label: 'New Inquiry' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'PROPOSAL_SENT', label: 'Proposal Sent' },
  { value: 'PAID', label: 'Paid / Active' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const CURRENCY_OPTIONS = [
  { value: 'INR', label: 'INR (₹)' },
  { value: 'USD', label: 'USD ($)' },
];

export function OfferingDetailManager({
  offeringType,
  slug,
}: {
  offeringType: 'course' | 'service';
  slug: string;
}) {
  const [data, setData] = useState<OfferingDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [selectedLead, setSelectedLead] = useState<SubmissionLeadRow | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editCurrency, setEditCurrency] = useState<'INR' | 'USD'>('INR');
  const [editPaymentStatus, setEditPaymentStatus] = useState<'PAID' | 'UNPAID'>('UNPAID');
  const [editStage, setEditStage] = useState('NEW');
  const [editReference, setEditReference] = useState('');
  const [editNote, setEditNote] = useState('');
  const [savingDrawer, setSavingDrawer] = useState(false);

  const baseApiPath = offeringType === 'course' ? 'courses' : 'services';

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (paymentFilter !== 'ALL') qs.set('paymentStatus', paymentFilter);
      if (searchQ.trim()) qs.set('q', searchQ.trim());
      const res = await adminFetch<OfferingDetailResponse>(
        `/api/v1/admin/offerings/${baseApiPath}/${encodeURIComponent(slug)}?${qs.toString()}`
      );
      setData(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load offering submissions.');
    } finally {
      setLoading(false);
    }
  }, [baseApiPath, slug, paymentFilter, searchQ]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const quickTogglePaid = async (lead: SubmissionLeadRow) => {
    const nextStatus = lead.paymentStatus === 'PAID' ? 'UNPAID' : 'PAID';
    const defaultAmt =
      nextStatus === 'PAID'
        ? lead.amount > 0
          ? lead.amount
          : lead.currency === 'USD'
          ? data?.offering.defaultPriceUsd || 0
          : data?.offering.defaultPriceInr || 0
        : 0;

    setUpdatingId(lead.submissionId);
    try {
      await adminFetch(`/api/v1/admin/offerings/submissions/${lead.submissionId}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({
          paymentStatus: nextStatus,
          amount: defaultAmt,
          currency: lead.currency || 'INR',
        }),
      });
      toast.success(
        nextStatus === 'PAID'
          ? `Marked ${lead.fullName} as PAID`
          : `Marked ${lead.fullName} as UNPAID`
      );
      await loadDetail();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update payment status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const openLeadDrawer = (lead: SubmissionLeadRow) => {
    setSelectedLead(lead);
    const defaultAmt =
      lead.amount > 0
        ? lead.amount
        : lead.currency === 'USD'
        ? data?.offering.defaultPriceUsd || 0
        : data?.offering.defaultPriceInr || 0;
    setEditAmount(String(defaultAmt));
    setEditCurrency(lead.currency || 'INR');
    setEditPaymentStatus(lead.paymentStatus);
    setEditStage(lead.pipelineStage || 'NEW');
    setEditReference(lead.paymentReference || '');
    setEditNote(lead.adminNote || '');
  };

  const saveDrawerUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;
    setSavingDrawer(true);
    try {
      await adminFetch(
        `/api/v1/admin/offerings/submissions/${selectedLead.submissionId}/payment`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            paymentStatus: editPaymentStatus,
            amount: Number(editAmount) || 0,
            currency: editCurrency,
            pipelineStage: editStage,
            paymentReference: editReference,
            adminNote: editNote,
          }),
        }
      );
      toast.success('Payment & lead status updated.');
      setSelectedLead(null);
      await loadDetail();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save changes.');
    } finally {
      setSavingDrawer(false);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    downloadCsvFile(
      `${slug}-submissions.csv`,
      [
        'Submitted At',
        'Name',
        'Email',
        'Phone',
        'Company',
        'Payment Status',
        'Amount',
        'Currency',
        'Stage',
        'Payment Ref',
        'Budget / Experience',
        'Vertical',
        'Notes',
      ],
      data.submissions.map((s) => [
        s.submittedAt,
        s.fullName,
        s.email,
        s.phone,
        s.company,
        s.paymentStatus,
        s.amount,
        s.currency,
        s.pipelineStage,
        s.paymentReference || '',
        s.monthlyBudget || s.experienceLevel,
        s.targetVertical,
        s.requirementsNotes,
      ])
    );
  };

  const buildWhatsappHref = (lead: SubmissionLeadRow) => {
    const digits = lead.phone.replace(/\D/g, '');
    if (!digits) return null;
    const text = encodeURIComponent(
      `Hi ${lead.fullName}, reaching out from 180 Traffic Director regarding your inquiry for ${
        data?.offering.title || lead.selectedOffering
      }.`
    );
    return `https://wa.me/${digits}?text=${text}`;
  };

  const offering = data?.offering;

  return (
    <AdminShell
      title={offering?.title || slug}
      subtitle={
        offering
          ? `${offering.category} · Default Pricing ₹${offering.defaultPriceInr.toLocaleString()} / $${offering.defaultPriceUsd} (${offering.billingCycle})`
          : 'Loading offering details...'
      }
      actions={
        <>
          <Link
            href={offeringType === 'course' ? '/courses' : '/services'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {offeringType === 'course' ? 'Courses' : 'Services'}</span>
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </>
      }
    >
      {/* Recalculated Financial & Enrollment Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Total Form Fill-outs
          </p>
          <p className="text-3xl font-black text-zinc-950 dark:text-white mt-1">
            {offering?.totalFillouts ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {offeringType === 'course' ? 'Enrolled Students (Paid)' : 'Paid Clients'}
          </p>
          <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {offering?.paidCount ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Pending / Unpaid Leads
          </p>
          <p className="text-3xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {offering?.unpaidCount ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-primary-500/25 bg-white dark:bg-[#101117] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Collected Finance Revenue
          </p>
          <p className="text-3xl font-black text-zinc-950 dark:text-white mt-1">
            ₹{(offering?.revenueInr ?? 0).toLocaleString()}
          </p>
          {(offering?.revenueUsd ?? 0) > 0 && (
            <p className="font-mono text-xs text-primary-600 dark:text-primary-400 mt-0.5">
              + ${offering?.revenueUsd.toLocaleString()} USD
            </p>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search by name, email, phone, company, or payment ref..."
            className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] pl-10 pr-3.5 py-2 text-xs sm:text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2.5 sm:w-64">
          <CustomSelect
            value={paymentFilter}
            onChange={(v: string) => setPaymentFilter(v)}
            options={PAYMENT_FILTER_OPTIONS}
            searchable={false}
            size="sm"
          />
          <button
            type="button"
            onClick={loadDetail}
            aria-label="Refresh submissions"
            className="p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Submissions Table */}
      {loading && !data ? (
        <UniversalSkeleton type="table" count={5} />
      ) : (
      <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141620] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="py-3 px-4">Lead / Student</th>
                <th className="py-3 px-4">Context</th>
                <th className="py-3 px-4">Payment Status</th>
                <th className="py-3 px-4">Realized Amount</th>
                <th className="py-3 px-4">Submitted</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/10 text-xs sm:text-sm">
              {!data?.submissions.length ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                    {loading
                      ? 'Loading form submissions...'
                      : 'No form fill-outs recorded for this offering yet.'}
                  </td>
                </tr>
              ) : (
                data.submissions.map((lead) => {
                  const waHref = buildWhatsappHref(lead);
                  const isPaid = lead.paymentStatus === 'PAID';
                  return (
                    <tr
                      key={lead.submissionId}
                      className="hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-zinc-950 dark:text-white">{lead.fullName}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{lead.email}</p>
                        <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                          {lead.phone}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px]">
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                          {lead.company || lead.targetVertical || '—'}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {lead.monthlyBudget || lead.experienceLevel || lead.primaryGoal || 'Direct inquiry'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                            isPaid
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                          }`}
                        >
                          {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Wallet className="w-3 h-3" />}
                          {lead.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-zinc-950 dark:text-white">
                        {isPaid
                          ? `${lead.currency === 'USD' ? '$' : '₹'}${lead.amount.toLocaleString()}`
                          : '—'}
                        {lead.paymentReference && (
                          <span className="block text-[10px] font-normal text-zinc-400">
                            Ref: {lead.paymentReference}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {new Date(lead.submittedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => quickTogglePaid(lead)}
                            disabled={updatingId === lead.submissionId}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                              isPaid
                                ? 'border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            {isPaid ? 'Mark Unpaid' : 'Mark Paid'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openLeadDrawer(lead)}
                            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
                          >
                            Details
                          </button>
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Follow up on WhatsApp"
                              className="p-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {lead.email && (
                            <a
                              href={`mailto:${lead.email}`}
                              title="Send Email"
                              className="p-1.5 rounded-lg border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 transition"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </a>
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
      </div>
      )}

      {/* Submission Details & Payment Ledger Drawer */}
      <Drawer
        isOpen={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.fullName || 'Lead Details'}
        description={selectedLead ? `${selectedLead.email} · ${selectedLead.phone}` : ''}
        maxWidth="max-w-lg"
      >
        {selectedLead && (
          <form onSubmit={saveDrawerUpdate} className="space-y-5">
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Company / Role:</span>
                <span className="font-semibold text-zinc-900 dark:text-white">{selectedLead.company || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Budget / Experience:</span>
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {selectedLead.monthlyBudget || selectedLead.experienceLevel || '—'}
                </span>
              </div>
              {selectedLead.targetVertical && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Vertical:</span>
                  <span className="font-semibold text-zinc-900 dark:text-white">{selectedLead.targetVertical}</span>
                </div>
              )}
              {selectedLead.websiteUrl && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Website:</span>
                  <a
                    href={selectedLead.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 underline truncate max-w-[240px]"
                  >
                    <span>{selectedLead.websiteUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">UTM / Attribution:</span>
                <span className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                  {selectedLead.utmSource || 'direct'} / {selectedLead.utmCampaign || '—'}
                </span>
              </div>
              {selectedLead.requirementsNotes && (
                <div className="pt-2 border-t border-zinc-200 dark:border-white/10">
                  <span className="block text-zinc-500 mb-1">Submitted Notes:</span>
                  <p className="text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
                    {selectedLead.requirementsNotes}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <CustomSelect
                  label="Payment Status"
                  value={editPaymentStatus}
                  onChange={(v: any) => setEditPaymentStatus(v)}
                  options={[
                    { value: 'PAID', label: 'PAID' },
                    { value: 'UNPAID', label: 'UNPAID' },
                  ]}
                  searchable={false}
                />
                <CustomSelect
                  label="Sales Pipeline Stage"
                  value={editStage}
                  onChange={(v: string) => setEditStage(v)}
                  options={PIPELINE_STAGE_OPTIONS}
                  searchable={false}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Realized Amount
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none"
                  />
                </div>
                <CustomSelect
                  label="Currency"
                  value={editCurrency}
                  onChange={(v: any) => setEditCurrency(v)}
                  options={CURRENCY_OPTIONS}
                  searchable={false}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Payment Reference / UPI UTR / Invoice ID
                </label>
                <input
                  type="text"
                  value={editReference}
                  onChange={(e) => setEditReference(e.target.value)}
                  placeholder="e.g. UPI-512904819 or INV-2026-08"
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Internal Admin Note
                </label>
                <textarea
                  rows={3}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Payment verification details, call follow-up notes..."
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] px-3 py-2 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingDrawer}
                className="w-full rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-5 py-3 text-sm font-bold text-white transition cursor-pointer"
              >
                {savingDrawer ? 'Saving...' : 'Save Payment & Lead Status'}
              </button>
            </div>
          </form>
        )}
      </Drawer>
    </AdminShell>
  );
}
