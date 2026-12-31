"use client";

import { LogoLoader, FeatureLock } from "@workspace/ui";
import { useState, useEffect, useRef } from 'react';
import { Plus, Globe, Lock } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import WebsiteCard from "@/app/(platform)/(advertising-app)/_components/WebsiteCard";
import CreateWebsiteModal from "@/app/(platform)/(advertising-app)/_components/CreateWebsiteModal";
import { useSubscription } from '@/lib/useSubscription';
import { WEBSITE_BUILDER_COMING_SOON } from '@/lib/feature-flags';
import WebsiteBuilderComingSoon from '@/components/shared/WebsiteBuilderComingSoon';

export default function AdvertisingPage() {
    if (WEBSITE_BUILDER_COMING_SOON) {
        return <WebsiteBuilderComingSoon />;
    }
    return <AdvertisingPageContent />;
}

function AdvertisingPageContent() {
    const router = useRouter();
    const {
        hasApp,
        loading: subLoading,
        canCreateMoreWebsites,
        maxWebsites,
        isUnlimited,
        isTrialExpired,
        refresh: refreshSub,
    } = useSubscription();
    const isAppEnabled = hasApp('advertising') || hasApp('website-builder');

    const [websites, setWebsites] = useState<any[]>([]);
    const [companyData, setCompanyData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

    useEffect(() => {
        if (isAppEnabled) {
            fetchWebsites();
        }
    }, [isAppEnabled]);

    // Fast In-Memory SWR Cache for 0ms Instant Navigation
    const swrCacheRef = useRef<Map<string, { data: any; timestamp: number }>>(new Map());

    const fetchWebsites = async () => {
        const cacheKey = 'advertising:websites:all';
        const cached = swrCacheRef.current.get(cacheKey);

        if (cached) {
            setWebsites(cached.data.websites || []);
            setCompanyData(cached.data.company || null);
            setLoading(false);
        } else {
            setLoading(true);
        }

        try {
            const res = await api.get('/api/websites');
            const fetchedWebsites = res.data?.websites || res.data?.data?.websites || [];
            const fetchedCompany = res.data?.company || res.data?.data?.company || null;
            setWebsites(fetchedWebsites);
            setCompanyData(fetchedCompany);
            swrCacheRef.current.set(cacheKey, {
                data: { websites: fetchedWebsites, company: fetchedCompany },
                timestamp: Date.now()
            });
        } catch (error: any) {
            if (!cached) {
                toast.error(error?.response?.data?.error || error?.message || 'Failed to load websites');
            }
        } finally {
            setLoading(false);
        }
    };

    if (!subLoading && !isAppEnabled) {
        return (
            <div className="p-6">
                <FeatureLock
                    requiredApp="Website Builder"
                    title="Website Builder Locked"
                    description="The Website Builder app must be enabled on your workspace plan to create and manage custom marketing websites."
                />
            </div>
        );
    }

    const filteredWebsites = websites.filter((w) => {
        if (statusFilter === 'published') return Boolean(w.isPublished);
        if (statusFilter === 'draft') return !w.isPublished;
        return true;
    });

    const quotaLimit = isUnlimited ? 999999 : (maxWebsites ?? 1);
    const isLimitReached = !isUnlimited && websites.length >= quotaLimit;
    const canCreateWebsite = !isTrialExpired && !isLimitReached && canCreateMoreWebsites;
    const publishedCount = websites.filter(w => w.isPublished).length;
    const draftCount = Math.max(0, websites.length - publishedCount);

    const handleOpenCreateModal = () => {
        if (isTrialExpired) {
            toast.error('An active subscription is required to create new websites.');
            router.push('/traffic-director/subscription');
            return;
        }
        if (isLimitReached || !canCreateMoreWebsites) {
            toast.error(`Website quota limit reached (${websites.length}/${isUnlimited ? '∞' : quotaLimit}). Upgrade your plan to create more websites.`);
            router.push('/traffic-director/subscription');
            return;
        }
        setIsCreateModalOpen(true);
    };

    return (
        <div className="space-y-6 pb-16">
            <CreateWebsiteModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onSuccess={() => {
                    fetchWebsites();
                    refreshSub();
                }}
                websiteCount={websites.length}
                companyData={companyData}
            />

            {/* Compact Single-Row Header & Quota Toolbar */}
            <div className="px-4 py-3 rounded-2xl bg-white/90 dark:bg-zinc-900/85 backdrop-blur-md border border-zinc-200/80 dark:border-white/10 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
                        Website Builder
                    </h1>

                    <div className="inline-flex items-center p-1 rounded-xl bg-zinc-100/90 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-white/10 text-xs font-semibold">
                        {(
                            [
                                { id: 'all', label: `All (${websites.length})` },
                                { id: 'published', label: `Published (${publishedCount})` },
                                { id: 'draft', label: `Drafts (${draftCount})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={clsx(
                                    'px-2.5 py-1 rounded-lg transition cursor-pointer',
                                    statusFilter === tab.id
                                        ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-2xs'
                                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <Link
                        href="/traffic-director/subscription"
                        title="Manage Plan & Quotas"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100/90 dark:bg-zinc-800/90 border border-zinc-200/80 dark:border-white/10 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:border-violet-400 transition"
                    >
                        {isUnlimited ? (
                            <span>Used: <strong className="font-mono text-zinc-900 dark:text-white">{websites.length}</strong> / ∞</span>
                        ) : (
                            <>
                                <span><strong className="font-mono text-zinc-900 dark:text-white">{websites.length}/{quotaLimit}</strong> Used</span>
                                <span className="text-zinc-300 dark:text-zinc-600">·</span>
                                <span className="font-semibold text-violet-600 dark:text-violet-400 font-mono">{Math.max(0, quotaLimit - websites.length)} Left</span>
                            </>
                        )}
                    </Link>
                </div>

                <button
                    onClick={handleOpenCreateModal}
                    className={clsx(
                        "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-sm transition cursor-pointer shrink-0",
                        canCreateWebsite
                            ? "bg-violet-600 hover:bg-violet-700 text-white shadow-violet-500/20 active:scale-95"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 hover:border-amber-400"
                    )}
                    title={canCreateWebsite ? 'Create a new Website' : 'Upgrade subscription to create more websites'}
                >
                    {canCreateWebsite ? <Plus className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-amber-500" />}
                    <span>Create Website</span>
                    {!canCreateWebsite && (
                        <span className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded font-mono font-bold">
                            Upgrade
                        </span>
                    )}
                </button>
            </div>

            {/* Websites Grid */}
            {loading ? (
                <div className="flex flex-col items-center justify-center py-20">
                    <LogoLoader className="w-8 h-8 animate-spin text-violet-600" />
                    <p className="text-zinc-500 dark:text-zinc-400 text-sm mt-4">Loading your websites...</p>
                </div>
            ) : filteredWebsites.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {filteredWebsites.map((website, idx) => (
                        <WebsiteCard
                            key={website.id}
                            index={idx}
                            website={website}
                            companyData={companyData}
                            onRefresh={() => {
                                fetchWebsites();
                                refreshSub();
                            }}
                        />
                    ))}
                </div>
            ) : (
                <div className="bg-white dark:bg-zinc-900/80 rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800 p-12 text-center">
                    <div className="w-20 h-20 rounded-full bg-zinc-50 dark:bg-zinc-800/80 flex items-center justify-center mx-auto mb-6">
                        <Globe className="w-10 h-10 text-zinc-300 dark:text-zinc-600" />
                    </div>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-2">No websites found</h3>
                    <p className="text-zinc-500 dark:text-zinc-400 text-sm max-w-sm mx-auto mb-8">
                        Create your first marketing website to start capturing leads for your campaigns.
                    </p>
                    <button
                        className="inline-flex items-center gap-2 bg-violet-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-violet-700 transition-all shadow-lg shadow-violet-500/20 cursor-pointer"
                        onClick={handleOpenCreateModal}
                    >
                        {canCreateWebsite ? <Plus className="w-5 h-5" /> : <Lock className="w-4 h-4 text-amber-300" />}
                        <span>{canCreateWebsite ? 'Create My First Website' : 'Upgrade to Create Website'}</span>
                    </button>
                </div>
            )}
        </div>
    );
}
