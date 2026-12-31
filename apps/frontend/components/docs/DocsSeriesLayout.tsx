'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import {
  DocsTopicId,
  getAdjacentDocsTopics,
  getDocsTopicById,
  getGroupedDocs,
} from '@/lib/docs-catalog';
import { DocsTopicContent } from './DocsTopicContent';

export function DocsSeriesLayout({
  activeTopicId,
  convertedFromBlog = false,
}: {
  activeTopicId: DocsTopicId;
  convertedFromBlog?: boolean;
}) {
  const auth = useMarketingAuth({ redirectIfAuthenticated: false });
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileTopicsOpen, setMobileTopicsOpen] = useState(false);

  const grouped = useMemo(() => getGroupedDocs(), []);
  const activeTopic = useMemo(() => getDocsTopicById(activeTopicId)!, [activeTopicId]);
  const { prev, next } = useMemo(() => getAdjacentDocsTopics(activeTopicId), [activeTopicId]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return grouped;
    return grouped
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.shortTitle.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.keywords.some((k) => k.toLowerCase().includes(q))
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [grouped, searchQuery]);

  const SidebarNav = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="space-y-5">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search docs topics..."
          className="w-full pl-8 pr-3 py-2 rounded-xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101117] text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      </div>

      <nav className="space-y-5" aria-label="Documentation topics">
        {filteredGroups.length === 0 ? (
          <p className="text-xs text-zinc-500 px-2">No topics matching &ldquo;{searchQuery}&rdquo;.</p>
        ) : (
          filteredGroups.map((group) => (
            <div key={group.category} className="space-y-1.5">
              <div className="px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                {group.category}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = item.id === activeTopicId;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition ${
                          isActive
                            ? 'bg-primary-600/10 text-primary-700 dark:text-primary-300 font-bold border border-primary-500/25'
                            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-white/5 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        <span className="truncate">{item.shortTitle}</span>
                        {isActive && <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </nav>
    </div>
  );

  return (
    <div className="relative min-h-screen flex flex-col bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased">
      <MarketingNavbar {...auth} />

      {/* Mobile Topic Switcher Bar */}
      <div className="lg:hidden border-b border-zinc-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0c0e14]/90 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-2 sticky top-16 z-30">
        <button
          type="button"
          onClick={() => setMobileTopicsOpen((v) => !v)}
          className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 dark:text-zinc-100 cursor-pointer"
        >
          {mobileTopicsOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>Docs Menu · {activeTopic.shortTitle}</span>
        </button>
        <span className="text-[11px] font-mono text-zinc-400">{activeTopic.category}</span>
      </div>

      {mobileTopicsOpen && (
        <div className="lg:hidden border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0c0e14] px-4 py-4 z-20">
          <SidebarNav onNavigate={() => setMobileTopicsOpen(false)} />
        </div>
      )}

      {/* 3-Column DocuSeries Workspace */}
      <div className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 lg:py-10 flex gap-8 items-start">
        {/* Left Sticky Sidebar */}
        <aside className="hidden lg:block w-64 xl:w-72 shrink-0 sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
          <SidebarNav />
        </aside>

        {/* Center Reading Pane */}
        <main className="flex-1 min-w-0 max-w-4xl space-y-8">
          {convertedFromBlog && (
            <div className="rounded-xl border border-primary-500/25 bg-primary-50/70 dark:bg-primary-950/20 px-4 py-2.5 text-xs text-primary-800 dark:text-primary-200 flex items-center justify-between gap-2 flex-wrap">
              <span>All engineering playbooks &amp; Meta CAPI guides are now organized inside 180 Documentation.</span>
              <Link href="/docs/playbooks" className="font-bold underline">Jump to Playbooks →</Link>
            </div>
          )}

          {/* Header & Breadcrumbs */}
          <header className="pb-6 border-b border-zinc-200/80 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Docs</span>
                <span className="text-zinc-400">/</span>
                <span>{activeTopic.category}</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                <Clock className="w-3 h-3" />
                {activeTopic.readTime}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
              {activeTopic.title}
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {activeTopic.description}
            </p>
          </header>

          {/* Topic Body */}
          <DocsTopicContent topicId={activeTopicId} />

          {/* Docusaurus Previous / Next Footer Pagination */}
          <nav
            aria-label="Documentation pagination"
            className="pt-8 border-t border-zinc-200/80 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {prev ? (
              <Link
                href={prev.href}
                className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4 hover:border-primary-500/50 transition flex flex-col gap-1"
              >
                <span className="text-[11px] font-mono uppercase text-zinc-400 inline-flex items-center gap-1">
                  <ArrowLeft className="w-3 h-3" /> Previous
                </span>
                <span className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400">
                  {prev.shortTitle}
                </span>
              </Link>
            ) : (
              <div />
            )}
            {next ? (
              <Link
                href={next.href}
                className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4 hover:border-primary-500/50 transition flex flex-col items-end text-right gap-1"
              >
                <span className="text-[11px] font-mono uppercase text-zinc-400 inline-flex items-center gap-1">
                  Next <ArrowRight className="w-3 h-3" />
                </span>
                <span className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400">
                  {next.shortTitle}
                </span>
              </Link>
            ) : (
              <div />
            )}
          </nav>
        </main>

        {/* Right Sticky Table of Contents */}
        <aside className="hidden xl:block w-52 shrink-0 sticky top-24 space-y-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
            On This Page
          </div>
          <ul className="space-y-2 border-l border-zinc-200/80 dark:border-white/10 pl-3">
            {activeTopic.toc.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  className="block text-xs text-zinc-500 dark:text-zinc-400 hover:text-primary-600 dark:hover:text-primary-400 transition leading-snug"
                >
                  {entry.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="pt-4 border-t border-zinc-200/80 dark:border-white/10">
            <Link
              href="/traffic-director/links"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </aside>
      </div>

      <MarketingFooter />
    </div>
  );
}
