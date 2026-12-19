'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, GraduationCap, RefreshCw, Users, Wallet } from 'lucide-react';
import { UniversalSkeleton } from '@workspace/ui';
import { AdminShell } from '@/components/layout/AdminShell';
import { adminFetch } from '@/lib/admin-api';
import type { OfferingSummary } from '@/components/offerings/OfferingDetailManager';

interface CoursesListResponse {
  items: OfferingSummary[];
  totals: {
    totalFillouts: number;
    paidCount: number;
    unpaidCount: number;
    revenueInr: number;
    revenueUsd: number;
  };
}

export default function AdminCoursesPage() {
  const [data, setData] = useState<CoursesListResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<CoursesListResponse>('/api/v1/admin/offerings/courses');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  return (
    <AdminShell
      title="Courses & Student Finance"
      subtitle="Click any course track to inspect form fill-outs, mark enrollments Paid/Unpaid, and track collected revenue."
      actions={
        <button
          type="button"
          onClick={loadCourses}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      }
    >
      {/* Aggregate Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Total Enrolled Students (Paid)
          </p>
          <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {data?.totals.paidCount ?? 0}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Across {data?.totals.totalFillouts ?? 0} total form fill-outs ({data?.totals.unpaidCount ?? 0} unpaid)
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Collected Course Revenue (INR)
          </p>
          <p className="text-3xl font-black text-zinc-950 dark:text-white mt-1">
            ₹{(data?.totals.revenueInr ?? 0).toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Collected Course Revenue (USD)
          </p>
          <p className="text-3xl font-black text-primary-600 dark:text-primary-400 mt-1">
            ${(data?.totals.revenueUsd ?? 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Course Cards */}
      {loading && !data ? (
        <UniversalSkeleton type="projects" count={4} />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {(data?.items || []).map((course) => (
          <Link
            key={course.slug}
            href={`/courses/${course.slug}`}
            className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 hover:border-primary-500/45 shadow-sm transition-all flex flex-col justify-between gap-5"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-1 text-[11px] font-bold text-primary-700 dark:text-primary-300">
                  <GraduationCap className="w-3.5 h-3.5" />
                  {course.category}
                </span>
                <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400">
                  ₹{course.defaultPriceInr.toLocaleString()} / ${course.defaultPriceUsd}
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                {course.title}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#151620] p-3.5 text-xs">
              <div>
                <span className="block text-[10px] font-bold uppercase text-zinc-500">Fill-outs</span>
                <span className="text-base font-black text-zinc-950 dark:text-white">{course.totalFillouts}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-zinc-500">Paid Students</span>
                <span className="inline-flex items-center gap-1 text-base font-black text-emerald-600 dark:text-emerald-400">
                  <Users className="w-3.5 h-3.5" />
                  {course.paidCount}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-zinc-500">Revenue</span>
                <span className="inline-flex items-center gap-1 text-base font-black text-zinc-950 dark:text-white">
                  <Wallet className="w-3.5 h-3.5 text-primary-500" />
                  ₹{course.revenueInr.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-semibold text-primary-600 dark:text-primary-400">
              <span>Unpaid inquiries: {course.unpaidCount}</span>
              <span className="inline-flex items-center gap-1">
                Open Student Ledger <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
      )}
    </AdminShell>
  );
}
