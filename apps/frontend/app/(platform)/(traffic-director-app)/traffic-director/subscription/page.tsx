'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  ShieldCheck, Check, Sparkles, CreditCard, ArrowRight, 
  AlertCircle, RefreshCw, Zap, Tag, CheckCircle2, Lock,
  ExternalLink, Layers, Clock, DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { OneEightyPay } from '@/lib/pay';
import { AliveProgressBar, AliveListCard } from '@/components/ui/MotionPrimitives';
import { AdaptiveSkeleton } from '@/components/shared/AdaptiveSkeleton';

interface SubscriptionData {
  id: string;
  userId: string;
  planTier: 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE' | 'LIFETIME';
  planName: string;
  price: number;
  interval?: string;
  isLifetime?: boolean;
  currency: string;
  status: string;
  oneEightySubId?: string;
  amountCharged: number;
  couponApplied?: string;
  discountAmount?: number;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  nextBillingDate?: string;
  autoRenew: boolean;
  maxLinks: number;
  maxForms?: number;
  maxWebsites?: number;
  maxImageFrames?: number;
  isUnlimited: boolean;
  currentLinksCount: number;
  activeLinksCount: number;
  currentFormsCount?: number;
  currentWebsitesCount?: number;
  currentImageFramesCount?: number;
  quotaUsedPercent: number;
  formsQuotaUsedPercent?: number;
  websitesQuotaUsedPercent?: number;
  imageFramesQuotaUsedPercent?: number;
  canCreateMoreLinks: boolean;
  canCreateMoreForms?: boolean;
  canCreateMoreWebsites?: boolean;
  canCreateMoreImageFrames?: boolean;
}

interface PlanTierItem {
  tier: 'STARTER' | 'PRO' | 'ENTERPRISE' | 'LIFETIME';
  name: string;
  price: number;
  currency: string;
  interval: string;
  maxLinks: number;
  maxForms?: number;
  maxWebsites?: number;
  maxImageFrames?: number;
  features: string[];
  basePriceUsd?: number;
  currencySymbol?: string;
  exchangeRate?: number;
}

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(true);
  const [subData, setSubData] = useState<SubscriptionData | null>(null);
  const [plans, setPlans] = useState<PlanTierItem[]>([]);
  const [selectedTier, setSelectedTier] = useState<'STARTER' | 'PRO' | 'ENTERPRISE' | 'LIFETIME'>('PRO');
  
  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);

  // Checkout trigger state
  const [initiatingPay, setInitiatingPay] = useState(false);

  const fetchBillingStatus = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/v1/traffic-director/billing/status');
      if (res.data?.success) {
        setSubData(res.data.subscription);
        if (res.data.availablePlans) {
          setPlans(res.data.availablePlans);
        }
        if (res.data.subscription?.planTier && res.data.subscription.planTier !== 'FREE') {
          setSelectedTier(res.data.subscription.planTier);
        } else {
          setSelectedTier('PRO');
        }
      }
    } catch (err: any) {
      console.error('Failed to load subscription status:', err);
      toast.error(err.message || 'Failed to load billing status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBillingStatus();
  }, []);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) {
      toast.error('Please enter a coupon code');
      return;
    }

    try {
      setValidatingCoupon(true);
      const res = await api.post('/api/v1/traffic-director/billing/validate-coupon', {
        couponCode: couponInput.trim(),
        planTier: selectedTier,
      });

      if (res.data?.success && res.data.valid) {
        setAppliedCoupon(res.data);
        toast.success(res.data.message || 'Coupon applied successfully!');
      } else {
        toast.error(res.data?.error || 'Invalid coupon code');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to apply coupon');
      setAppliedCoupon(null);
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
  };

  const handleSubscribe = async (tier: 'STARTER' | 'PRO' | 'ENTERPRISE' | 'LIFETIME' = 'PRO') => {
    const planLabel =
      tier === 'LIFETIME'
        ? 'Lifetime Sovereign'
        : 'All-in-One Sovereign';
    const toastId = toast.loading('Initializing 180 Pay Sovereign Checkout...');
    try {
      setInitiatingPay(true);

      const res = await api.post('/api/v1/traffic-director/billing/create-checkout', {
        planTier: tier,
        couponCode: appliedCoupon?.couponCode || undefined,
        returnUrl: window.location.href,
        cancelUrl: window.location.href,
      });

      toast.dismiss(toastId);

      if (!res.data?.success || !res.data.sessionId) {
        throw new Error(res.data?.error || 'Failed to initialize payment session');
      }

      const { sessionId, amount, currency } = res.data;

      // Open 180 Pay Drawer / Popup via Universal SDK
      await OneEightyPay.checkout({
        sessionId,
        amount,
        currency,
        planCode: `traffic-${tier.toLowerCase()}`,
        title: `180 Traffic Director ${planLabel}`,
        uxMode: 'popup',
        onSuccess: async (paymentResult: any) => {
          const confirmToast = toast.loading('Activating subscription with Traffic Director...');
          try {
            const sid = paymentResult?.sessionId || sessionId;
            await api.post('/api/v1/traffic-director/billing/confirm-session', {
              sessionId: sid,
            });
            toast.dismiss(confirmToast);
            toast.success(`Subscription activated! Welcome to ${planLabel}!`);
          } catch (confirmErr: any) {
            console.warn('[Subscription] Session confirmation fallback:', confirmErr);
            toast.dismiss(confirmToast);
            toast.success('Payment captured! Refreshing your status...');
          }
          await fetchBillingStatus();
        },
        onError: (err) => {
          toast.error(err.message || 'Payment cancelled or failed');
        },
      });
    } catch (err: any) {
      toast.error(err.message || 'Checkout failed to launch', { id: toastId });
    } finally {
      toast.dismiss(toastId);
      setInitiatingPay(false);
    }
  };

  const handleManageSubscription = () => {
    const subId = subData?.oneEightySubId || subData?.id;
    if (!subId) {
      toast.error('No active subscription found');
      return;
    }
    (OneEightyPay as any).openSubscriptionManager?.({
      subscriptionId: subId,
      onCancelled: () => {
        toast.success('Subscription and recurring mandate cancelled in 180 Pay');
        fetchBillingStatus();
      },
      onClose: () => {
        fetchBillingStatus();
      },
    }) || toast('Subscription manager: Visit 180 Pay to manage mandates');
  };

  if (loading && !subData) {
    return <AdaptiveSkeleton variant="card-grid" cards={3} />;
  }

  const currentTier = subData?.planTier || 'FREE';
  const isPaid = subData?.status === 'ACTIVE' && currentTier !== 'FREE';
  const isLifetime = Boolean(subData?.isLifetime || currentTier === 'LIFETIME');
  const unifiedPlan = plans[0] || {
    tier: 'PRO' as const,
    name: 'All-in-One Sovereign',
    price: 35,
    currency: 'USD',
    currencySymbol: '$',
    basePriceUsd: 35,
    interval: 'monthly',
    maxLinks: 11,
    maxForms: 11,
    maxWebsites: 11,
    maxImageFrames: 11,
    features: [],
  };
  const targetPlan = unifiedPlan;

  const discountedPrice = appliedCoupon ? appliedCoupon.finalPrice : targetPlan.price;

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400 border border-violet-200/50 dark:border-violet-800/50">
              All-in-One Sovereign Plan
            </span>
            <span className="text-xs text-zinc-400">· Powered by 180 Pay</span>
          </div>
          <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-white tracking-tight mt-1">
            Subscription & Resource Quota Management
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl">
            One unified plan unlocking 11 Smart Links, 11 180 Forms, 11 Websites, 11 Creative Cloaking Frames, and all Server-Side CAPI &amp; Forensic Analytics.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row w-full md:w-auto items-stretch sm:items-center gap-2 self-start md:self-auto">
          {isPaid && !isLifetime && (
            <button
              onClick={handleManageSubscription}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span>Manage / Cancel in 180 Pay</span>
            </button>
          )}

          <button
            onClick={fetchBillingStatus}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
        </div>
      </div>

      {/* Active Subscription Status Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-white to-zinc-50 dark:from-zinc-900 dark:to-zinc-950 border border-zinc-200/80 dark:border-white/10 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-violet-500/8 dark:bg-violet-500/15 rounded-full blur-3xl pointer-events-none animate-td-breathe" />

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative z-10">
          {/* Current Tier */}
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">Current Plan</span>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                {isPaid
                  ? (subData?.planName || (currentTier === 'LIFETIME' ? 'Lifetime Sovereign' : 'All-in-One Sovereign'))
                  : 'No Active Plan'}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50'
                  : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                {isPaid ? (isLifetime ? 'LIFETIME' : 'ACTIVE') : 'INACTIVE'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              {isPaid
                ? (() => {
                    const m = subData?.maxLinks ?? (currentTier === 'LIFETIME' ? 33 : currentTier === 'ENTERPRISE' ? 11 : currentTier === 'PRO' ? 3 : 1);
                    return `${m} Links · ${subData?.maxForms ?? m} Forms · ${subData?.maxWebsites ?? m} Websites · ${subData?.maxImageFrames ?? m} Creative`;
                  })()
                : 'Select a plan below to activate quotas'}
            </p>
          </div>

          {/* Pricing & Auto-Renew */}
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">Billed Amount</span>
            <div className="text-xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
              {isPaid ? (
                <>
                  {subData?.currency === 'INR' ? '₹' : '$'}
                  {subData?.amountCharged !== undefined ? subData.amountCharged.toLocaleString('en-US', { minimumFractionDigits: subData?.currency === 'INR' ? 0 : 2, maximumFractionDigits: 2 }) : '24.00'}
                  <span className="text-xs text-zinc-400 font-normal">{isLifetime ? ' one-time' : ' / month'}</span>
                </>
              ) : (
                <>
                  $0.00
                  <span className="text-xs text-zinc-400 font-normal"> / inactive</span>
                </>
              )}
            </div>
            <div className={`flex items-center gap-1.5 text-[11px] font-medium ${isPaid ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
              {isPaid ? (
                <>
                  <Lock className="w-3 h-3" />
                  <span>{isLifetime ? 'Lifetime License (No Renewal)' : '180 Pay Auto-Renew Active'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
                  <span>No Active Subscription</span>
                </>
              )}
            </div>
          </div>

          {/* Renewal Date */}
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">
              {isLifetime ? 'License Validity' : isPaid ? 'Next Billing Date' : 'Subscription Status'}
            </span>
            <div className="text-base font-bold text-zinc-900 dark:text-white tracking-tight flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-violet-500" />
              <span>
                {isLifetime
                  ? 'Lifetime Access'
                  : isPaid
                  ? (subData?.nextBillingDate
                    ? new Date(subData.nextBillingDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : '30 Days From Activation')
                  : 'Activation Required'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              {isLifetime
                ? 'Never expires — zero recurring fees'
                : isPaid
                ? 'Automatic renewal from sovereign wallet'
                : 'Select a plan below to unlock Smart Links & cloaking'}
            </p>
          </div>

          {/* Unified Resource Usage Quotas (Links, Forms, Websites, Creative Cloaking) */}
          <div className="space-y-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400 block">Plan Quota Usage</span>
            {(() => {
              const fallbackMax = currentTier === 'LIFETIME' ? 33 : currentTier === 'STARTER' ? 1 : currentTier !== 'FREE' ? 11 : 0;
              return [
                {
                  label: 'Smart Links',
                  used: subData?.currentLinksCount || 0,
                  max: subData?.maxLinks ?? fallbackMax,
                  pct: subData?.quotaUsedPercent || 0,
                },
                {
                  label: '180 Forms',
                  used: subData?.currentFormsCount || 0,
                  max: subData?.maxForms ?? subData?.maxLinks ?? fallbackMax,
                  pct: subData?.formsQuotaUsedPercent || 0,
                },
                {
                  label: 'Websites',
                  used: subData?.currentWebsitesCount || 0,
                  max: subData?.maxWebsites ?? subData?.maxLinks ?? fallbackMax,
                  pct: subData?.websitesQuotaUsedPercent || 0,
                },
                {
                  label: 'Creative Cloaking',
                  used: subData?.currentImageFramesCount || 0,
                  max: subData?.maxImageFrames ?? subData?.maxLinks ?? fallbackMax,
                  pct: subData?.imageFramesQuotaUsedPercent || 0,
                },
              ];
            })().map((q) => (
              <div key={q.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-600 dark:text-zinc-400">{q.label}</span>
                  <span className="font-bold text-zinc-900 dark:text-white">
                    {subData?.isUnlimited || q.max === -1 ? `${q.used} (Unlimited)` : `${q.used} / ${q.max}`}
                  </span>
                </div>
                <AliveProgressBar
                  heightClass="h-1.5"
                  percent={subData?.isUnlimited || q.max === -1 ? 18 : q.pct}
                  colorClass={
                    q.pct >= 100
                      ? 'bg-gradient-to-r from-rose-500 to-red-500'
                      : q.pct >= 80
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                      : 'bg-gradient-to-r from-violet-600 to-purple-600'
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Single All-Inclusive Plan Card */}
      <div>
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-1.5">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
            All-in-One Plan — All Modules &amp; Server Tracking Included
          </h2>
          <p className="text-xs text-zinc-500">
            Pricing is anchored at $35 USD/month (~₹3,000) and automatically converted to your local currency via live exchange rates.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <AliveListCard
            index={0}
            hoverLift={-4}
            className="p-6 sm:p-8 rounded-3xl border-2 border-violet-500 bg-white dark:bg-zinc-900 shadow-2xl shadow-violet-500/15 ring-2 ring-violet-500/15 relative flex flex-col justify-between"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200/50 dark:border-violet-800/50">
                  {unifiedPlan.name}
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-gradient-to-r from-violet-600 to-purple-600 text-white uppercase tracking-wider">
                  Server CAPI Included
                </span>
              </div>
              {isPaid && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50">
                  {isLifetime ? 'Lifetime Active' : 'Active Plan'}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b border-zinc-100 dark:border-zinc-800">
              <div>
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-4xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                    {unifiedPlan.currencySymbol}{(appliedCoupon ? discountedPrice : unifiedPlan.price).toLocaleString()}
                  </span>
                  <span className="text-xs text-zinc-400 font-medium"> / month</span>
                  {unifiedPlan.currency !== 'USD' && (
                    <span className="text-xs font-medium text-zinc-400 ml-1">
                      (≈ ${unifiedPlan.basePriceUsd} USD)
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                  Every platform capability, server-side CAPI pipeline, and forensic analytics feature unlocked without tier restrictions.
                </p>
              </div>

              <button
                onClick={() => {
                  setSelectedTier('PRO');
                  handleSubscribe('PRO');
                }}
                disabled={initiatingPay || isPaid}
                className={`px-6 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0 ${
                  isPaid
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                    : 'bg-violet-600 hover:bg-violet-700 text-white shadow-md shadow-violet-500/25 active:scale-95'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {isPaid
                    ? 'Plan Currently Active'
                    : `Activate Plan (${unifiedPlan.currencySymbol}${(appliedCoupon ? discountedPrice : unifiedPlan.price).toLocaleString()}/mo)`}
                </span>
              </button>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-700 dark:text-zinc-300">
              {(unifiedPlan.features && unifiedPlan.features.length > 0
                ? unifiedPlan.features
                : [
                    '11 Active Smart Links with sub-5ms edge evaluation',
                    '11 180 Forms, 11 Websites & 11 Creative Cloaking Frames',
                    'All Server-Side Tracking Included (Meta CAPI, S2S Postbacks & Pixel)',
                    'Full Forensic Analytics (ISP, ASN, Risk Score, Visitor Journeys)',
                    '11 Custom CNAME Domains & HTTP 200 Reverse Proxy',
                    'Scoped API Keys, Threat Intel Feeds & Multi-Channel UTMs',
                  ]
              ).map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </AliveListCard>
        </div>
      </div>

      {/* Promotional Discount Coupon Section */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-violet-500" />
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Promotional Discount Coupon</h3>
          </div>
          <span className="text-[11px] text-zinc-400">Uses 180 Workspace Coupon Engine</span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 max-w-xl">
          <input
            type="text"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            placeholder="Enter promo coupon (e.g. LAUNCH20)"
            disabled={validatingCoupon || Boolean(appliedCoupon)}
            className="flex-1 w-full px-4 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />

          {appliedCoupon ? (
            <button
              onClick={handleRemoveCoupon}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 transition-colors cursor-pointer shrink-0"
            >
              Remove Coupon
            </button>
          ) : (
            <button
              onClick={handleApplyCoupon}
              disabled={validatingCoupon || !couponInput.trim()}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white shadow-sm shadow-violet-500/20 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {validatingCoupon ? 'Validating...' : 'Apply Coupon'}
            </button>
          )}
        </div>

        {appliedCoupon && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50 flex items-center justify-between text-xs max-w-xl">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                <strong>{appliedCoupon.couponCode}</strong> applied: You get{' '}
                {appliedCoupon.discountType === 'percentage'
                  ? `${appliedCoupon.discountValue}% off`
                  : `$${appliedCoupon.discountValue} off`}
                !
              </span>
            </div>
            <span className="font-extrabold text-emerald-700 dark:text-emerald-400 text-sm">
              -${appliedCoupon.discountAmount?.toFixed(2)}
            </span>
          </div>
        )}
      </div>

      {/* Security & 180 Sovereign Guarantee Card */}
      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-zinc-950/80 border border-zinc-200/60 dark:border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-200">Sovereign 180 Pay Guarantee</p>
            <p className="text-[11px] text-zinc-400">
              Payments are verified with double-entry accounting. 1-click checkout with zero chargebacks.
            </p>
          </div>
        </div>

        <a
          href={process.env.NEXT_PUBLIC_PAY_URL || process.env.NEXT_PUBLIC_180_AUTH_URL || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-violet-600 dark:text-violet-400 hover:underline shrink-0"
        >
          <span>Manage Sovereign Wallet</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
