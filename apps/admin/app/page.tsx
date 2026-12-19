'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Briefcase,
  CreditCard,
  GraduationCap,
  LifeBuoy,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { UniversalSkeleton } from '@workspace/ui';
import { AdminShell } from '@/components/layout/AdminShell';
import { adminFetch } from '@/lib/admin-api';

const BAR_HEIGHT_STEPS = [
  'h-2',
  'h-4',
  'h-6',
  'h-8',
  'h-10',
  'h-12',
  'h-14',
  'h-16',
  'h-20',
  'h-24',
  'h-28',
  'h-32',
];

function resolveBarHeightClass(value: number, max: number): string {
  if (max <= 0 || value <= 0) return BAR_HEIGHT_STEPS[0];
  const idx = Math.min(
    BAR_HEIGHT_STEPS.length - 1,
    Math.max(1, Math.round((value / max) * (BAR_HEIGHT_STEPS.length - 1)))
  );
  return BAR_HEIGHT_STEPS[idx];
}

interface OverviewResponse {
  users: {
    totalUsers: number;
    activeUsers: number;
    blockedUsers: number;
    softDeletedUsers: number;
    paidUsers: number;
    freeUsers: number;
    todaySignups: number;
    last7dSignups: number;
    last30dSignups: number;
    growthSeries: Array<{ date: string; label: string; signups: number }>;
  };
  courses: {
    totalFillouts: number;
    paidCount: number;
    unpaidCount: number;
    revenueInr: number;
    revenueUsd: number;
    items: Array<{
      slug: string;
      title: string;
      totalFillouts: number;
      paidCount: number;
      unpaidCount: number;
      revenueInr: number;
      revenueUsd: number;
    }>;
  };
  services: {
    totalFillouts: number;
    paidCount: number;
    unpaidCount: number;
    revenueInr: number;
    revenueUsd: number;
    items: Array<{
      slug: string;
      title: string;
      totalFillouts: number;
      paidCount: number;
      unpaidCount: number;
      revenueInr: number;
      revenueUsd: number;
    }>;
  };
  support: {
    openTickets: number;
    inProgressTickets: number;
    urgentOpenTickets: number;
    resolvedTickets: number;
    recentTickets: Array<{
      id: string;
      ticketNumber: string;
      userEmail: string;
      priority: string;
      status: string;
      subject: string;
      createdAt: string;
    }>;
  };
  recentAuditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string;
    adminEmail: string;
    createdAt: string;
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<OverviewResponse>('/api/v1/admin/overview');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const maxDailySignup = Math.max(
    1,
    ...(data?.users.growthSeries.map((g) => g.signups) || [1])
  );

  return (
    <AdminShell
      title="Operations & Growth Overview"
      subtitle="Live platform metrics across users, courses, growth services, and support tickets."
      actions={
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      }
    >
      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {!data && loading ? (
        <div className="space-y-6">
          <UniversalSkeleton type="metrics" />
          <UniversalSkeleton type="table" count={4} />
        </div>
      ) : (
        <>
          {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>Total Platform Users</span>
            <Users className="w-4 h-4 text-primary-600 dark:text-primary-400" />
          </div>
          <p className="text-3xl font-black text-zinc-950 dark:text-white">
            {data ? data.users.totalUsers.toLocaleString() : '—'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Active: <strong className="text-zinc-900 dark:text-zinc-200">{data?.users.activeUsers ?? 0}</strong> &middot;
            Blocked: <strong className="text-amber-600 dark:text-amber-400">{data?.users.blockedUsers ?? 0}</strong> &middot;
            Deleted: <strong>{data?.users.softDeletedUsers ?? 0}</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>Paid vs. Free Users</span>
            <CreditCard className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-black text-zinc-950 dark:text-white">
            {data ? `${data.users.paidUsers} / ${data.users.freeUsers}` : '—'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            <strong className="text-emerald-600 dark:text-emerald-400">{data?.users.paidUsers ?? 0} Paid</strong> SaaS subscribers &middot; {data?.users.freeUsers ?? 0} Free tier
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>User Growth</span>
            <TrendingUp className="w-4 h-4 text-primary-600 dark:text-primary-400" />
          </div>
          <p className="text-3xl font-black text-zinc-950 dark:text-white">
            +{data?.users.last30dSignups ?? 0}
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 ml-1.5">30d</span>
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Today: <strong className="text-zinc-900 dark:text-zinc-200">+{data?.users.todaySignups ?? 0}</strong> &middot;
            7 Days: <strong className="text-zinc-900 dark:text-zinc-200">+{data?.users.last7dSignups ?? 0}</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span>Course & Service Revenue</span>
            <GraduationCap className="w-4 h-4 text-primary-600 dark:text-primary-400" />
          </div>
          <p className="text-3xl font-black text-zinc-950 dark:text-white">
            ₹{((data?.courses.revenueInr || 0) + (data?.services.revenueInr || 0)).toLocaleString()}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            + ${((data?.courses.revenueUsd || 0) + (data?.services.revenueUsd || 0)).toLocaleString()} USD &middot;{' '}
            <strong className="text-amber-600 dark:text-amber-400">
              {(data?.courses.unpaidCount || 0) + (data?.services.unpaidCount || 0)} Unpaid
            </strong>
          </p>
        </div>
      </div>

      {/* 14-Day Signup Trend + Support Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                14-Day User Registration Trend
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Daily active signups across 180trafficdirector.pro
              </p>
            </div>
            <Link
              href="/users"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
            >
              <span>Manage Users</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4">
            {(data?.users.growthSeries || []).map((pt) => {
              const barHeightClass = resolveBarHeightClass(pt.signups, maxDailySignup);
              return (
                <div key={pt.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                    {pt.signups}
                  </span>
                  <div
                    className={`w-full rounded-t-md bg-primary-600/80 dark:bg-primary-500/80 transition-all ${barHeightClass}`}
                    title={`${pt.date}: ${pt.signups} signups`}
                  />
                  <span className="font-mono text-[9px] text-zinc-400">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Open Support Queue ({(data?.support.openTickets || 0) + (data?.support.inProgressTickets || 0)})
              </h2>
            </div>
            <Link
              href="/support"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
            >
              <span>Open Inbox</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {!data?.support.recentTickets.length ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-8 text-center">
                Zero open support tickets right now.
              </p>
            ) : (
              data.support.recentTickets.map((t) => (
                <Link
                  key={t.id}
                  href="/support"
                  className="block rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#151620] p-3 hover:border-primary-500/40 transition"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-zinc-500">{t.ticketNumber}</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400">{t.priority}</span>
                  </div>
                  <p className="text-xs font-bold text-zinc-950 dark:text-white truncate mt-0.5">
                    {t.subject}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {t.userEmail}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Courses & Services Snapshot Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Courses & Student Enrollments
              </h2>
            </div>
            <Link href="/courses" className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline">
              All Courses →
            </Link>
          </div>
          <div className="space-y-2.5">
            {(data?.courses.items || []).map((course) => (
              <Link
                key={course.slug}
                href={`/courses/${course.slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/60 dark:bg-[#151620] px-4 py-3 hover:border-primary-500/40 transition"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
                    {course.title}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Fill-outs: {course.totalFillouts} &middot; Paid Students:{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">{course.paidCount}</strong>
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-zinc-950 dark:text-white shrink-0">
                  ₹{course.revenueInr.toLocaleString()}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Services & Lead Pipeline
              </h2>
            </div>
            <Link href="/services" className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline">
              All Services →
            </Link>
          </div>
          <div className="space-y-2.5">
            {(data?.services.items || []).map((svc) => (
              <Link
                key={svc.slug}
                href={`/services/${svc.slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/60 dark:bg-[#151620] px-4 py-3 hover:border-primary-500/40 transition"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
                    {svc.title}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Inquiries: {svc.totalFillouts} &middot; Paid:{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">{svc.paidCount}</strong>
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-zinc-950 dark:text-white shrink-0">
                  ₹{svc.revenueInr.toLocaleString()}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Admin Audit Trail */}
      <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Recent Admin Audit Trail
            </h2>
          </div>
          <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
            Last 10 sensitive operations
          </span>
        </div>
        {!data?.recentAuditLogs?.length ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4 text-center">
            No administrative audit events recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/10 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2 pr-4">Target</th>
                  <th className="py-2 pr-4">Administrator</th>
                  <th className="py-2 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-white/10">
                {data.recentAuditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 font-mono font-bold text-primary-600 dark:text-primary-400">
                      {log.action}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-zinc-700 dark:text-zinc-300">
                      {log.targetType}: {log.targetId}
                    </td>
                    <td className="py-2.5 pr-4 text-zinc-600 dark:text-zinc-400">{log.adminEmail}</td>
                    <td className="py-2.5 text-right font-mono text-zinc-500 dark:text-zinc-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}
    </AdminShell>
  );
}
