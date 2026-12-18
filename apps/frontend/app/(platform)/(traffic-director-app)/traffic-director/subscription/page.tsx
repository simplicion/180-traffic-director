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
  trialStartedAt?: string;
  trialEndsAt?: string;
  isTrialing?: boolean;
  trialDaysLeft?: number;
  isTrialExpired?: boolean;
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
        if (res.data.subscription?.planTier) {
          setSelectedTier(res.data.subscription.planTier);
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

  const handleSubscribe = async (tier: 'STARTER' | 'PRO' | 'ENTERPRISE' | 'LIFETIME') => {
    const planLabel =
      tier === 'LIFETIME'
        ? 'Lifetime Sovereign'
        : tier === 'ENTERPRISE'
        ? 'Enterprise Sovereign'
        : tier === 'PRO'
        ? 'Pro Armor'
        : 'Starter Edge';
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
  const isTrial = subData?.isTrialing || currentTier === 'FREE' || subData?.status === 'TRIALING';
  const targetPlan = plans.find((p) => p.tier === selectedTier) || plans[0] || {
    price: selectedTier === 'STARTER' ? 24 : selectedTier === 'PRO' ? 35 : selectedTier === 'LIFETIME' ? 1199 : 119,
    name: selectedTier,
    currency: 'USD',
    currencySymbol: '$',
    basePriceUsd: selectedTier === 'STARTER' ? 24 : selectedTier === 'PRO' ? 35 : selectedTier === 'LIFETIME' ? 1199 : 119,
  };

  const starterPlan = plans.find((p) => p.tier === 'STARTER') || {
    tier: 'STARTER' as const,
    name: 'Starter Edge',
    price: 24,
    currency: 'USD',
    currencySymbol: '$',
    basePriceUsd: 24,
    interval: 'monthly',
    maxLinks: 1,
    features: [],
  };
  const proPlan = plans.find((p) => p.tier === 'PRO') || {
    tier: 'PRO' as const,
    name: 'Pro Armor',
    price: 35,
    currency: 'USD',
    currencySymbol: '$',
    basePriceUsd: 35,
    interval: 'monthly',
    maxLinks: 3,
    features: [],
  };
  const enterprisePlan = plans.find((p) => p.tier === 'ENTERPRISE') || {
    tier: 'ENTERPRISE' as const,
    name: 'Enterprise Sovereign',
    price: 119,
    currency: 'USD',
    currencySymbol: '$',
    basePriceUsd: 119,
    interval: 'monthly',
    maxLinks: 11,
    features: [],
  };
  const lifetimePlan = plans.find((p) => p.tier === 'LIFETIME') || {
    tier: 'LIFETIME' as const,
    name: 'Lifetime Sovereign',
    price: 1199,
    currency: 'USD',
    currencySymbol: '$',
    basePriceUsd: 1199,
    interval: 'lifetime',
    maxLinks: 33,
    features: [],
  };

  const discountedPrice = appliedCoupon ? appliedCoupon.finalPrice : targetPlan.price;

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400 border border-violet-200/50 dark:border-violet-800/50">
              Sovereign Subscriptions
            </span>
            <span className="text-xs text-zinc-400">· Powered by 180 Pay</span>
          </div>
          <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-white tracking-tight mt-1">
            Subscription & Resource Quota Management
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl">
            Every account starts with a 7-day free trial including 1 Smart Link, 1 Form, 1 Website, and 1 Creative Cloaking Frame. Upgrade anytime to expand your unified Limits across all modules.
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
                  ? (subData?.planName || (currentTier === 'LIFETIME' ? 'Lifetime Sovereign' : currentTier === 'ENTERPRISE' ? 'Enterprise Sovereign' : currentTier === 'PRO' ? 'Pro Armor' : 'Starter Edge'))
                  : '7-Day Free Trial'}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50'
                  : subData?.isTrialExpired
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50'
                  : 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400 border border-violet-200 dark:border-violet-800/50'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-500 animate-pulse' : subData?.isTrialExpired ? 'bg-rose-500' : 'bg-violet-500 animate-pulse'}`} />
                {isPaid ? (isLifetime ? 'LIFETIME' : 'ACTIVE') : subData?.isTrialExpired ? 'EXPIRED' : 'TRIAL ACTIVE'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              {isPaid
                ? (() => {
                    const m = subData?.maxLinks ?? (currentTier === 'LIFETIME' ? 33 : currentTier === 'ENTERPRISE' ? 11 : currentTier === 'PRO' ? 3 : 1);
                    return `${m} Links · ${subData?.maxForms ?? m} Forms · ${subData?.maxWebsites ?? m} Websites · ${subData?.maxImageFrames ?? m} Creative`;
                  })()
                : `${subData?.trialDaysLeft ?? 7} Days Remaining · 1 Link · 1 Form · 1 Website · 1 Creative`}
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
                  <span className="text-xs text-zinc-400 font-normal"> / trial period</span>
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
                  <ShieldCheck className="w-3.5 h-3.5 text-violet-500" />
                  <span>Free Trial (No Card Required)</span>
                </>
              )}
            </div>
          </div>

          {/* Renewal Date */}
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">
              {isLifetime ? 'License Validity' : isPaid ? 'Next Billing Date' : 'Trial Status'}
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
                  : subData?.isTrialExpired
                  ? 'Trial Period Expired'
                  : `${subData?.trialDaysLeft ?? 7} Days Remaining`}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              {isLifetime
                ? 'Never expires — zero recurring fees'
                : isPaid
                ? 'Automatic renewal from sovereign wallet'
                : 'Upgrade below to unlock unlimited links & cloaking'}
            </p>
          </div>

          {/* Unified Resource Usage Quotas (Links, Forms, Websites, Creative Cloaking) */}
          <div className="space-y-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400 block">Plan Quota Usage</span>
            {(() => {
              const fallbackMax = currentTier === 'LIFETIME' ? 33 : currentTier === 'ENTERPRISE' ? 11 : currentTier === 'PRO' ? 3 : 1;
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

      {/* 4-Tier Pricing Plan Matrix */}
      <div>
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            7-Day Free Trial: 1 Link · 1 Form · 1 Website · 1 Creative Cloaking Free
          </div>
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
            Choose Your Edge Routing, Forms, Websites &amp; Creative Cloaking Tier
          </h2>
          <p className="text-xs text-zinc-500">
            Pricing is anchored in USD and automatically converted to your local currency (e.g. INR) via live exchange rates.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* STARTER TIER */}
          <AliveListCard
            index={0}
            hoverLift={-4}
            className={`p-5 rounded-3xl border transition-colors transition-shadow relative flex flex-col justify-between ${
              selectedTier === 'STARTER'
                ? 'border-violet-600 bg-white dark:bg-zinc-900 shadow-xl shadow-violet-500/10'
                : 'border-zinc-200 dark:border-white/10 bg-white/70 dark:bg-zinc-950/60 hover:border-zinc-300 dark:hover:border-white/20 hover:shadow-lg'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                  Starter Edge
                </span>
                {isPaid && currentTier === 'STARTER' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50">
                    Active Plan
                  </span>
                )}
              </div>

              <div className="mb-4">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                    {starterPlan.currencySymbol}{starterPlan.price.toLocaleString()}
                  </span>
                  <span className="text-xs text-zinc-400 font-medium"> / month</span>
                  {starterPlan.currency !== 'USD' && (
                    <span className="text-[11px] font-medium text-zinc-400 ml-1">
                      (≈ ${starterPlan.basePriceUsd} USD)
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Ideal for solo campaign arbitrage with 1 complete funnel stack.
                </p>
              </div>

              {/* Quota highlight */}
              <div className="p-2.5 rounded-2xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/50 dark:border-violet-800/40 mb-4">
                <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  1 Link · 1 Form · 1 Website · 1 Creative
                </span>
              </div>

              {/* Features */}
              <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>1 Active Smart Link</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>1 180 Form &amp; Lead Endpoint</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>1 Published Website</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>1 Creative Cloaking Frame</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Anycast Routing &amp; Bot Shields</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 mt-5 border-t border-zinc-100 dark:border-zinc-800">
              <button
                onClick={() => {
                  setSelectedTier('STARTER');
                  handleSubscribe('STARTER');
                }}
                disabled={initiatingPay || (isPaid && currentTier === 'STARTER')}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  isPaid && currentTier === 'STARTER'
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                    : 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-100 shadow-sm'
                }`}
              >
                <span>
                  {isPaid && currentTier === 'STARTER'
                    ? 'Current Active Tier'
                    : `Upgrade (${starterPlan.currencySymbol}${starterPlan.price.toLocaleString()}/mo)`}
                </span>
              </button>
            </div>
          </AliveListCard>

          {/* PRO TIER (Featured) */}
          <AliveListCard
            index={1}
            hoverLift={-5}
            className={`p-5 rounded-3xl border transition-colors transition-shadow relative flex flex-col justify-between ${
              selectedTier === 'PRO'
                ? 'border-violet-500 bg-white dark:bg-zinc-900 shadow-2xl shadow-violet-500/15 ring-2 ring-violet-500/20'
                : 'border-zinc-200 dark:border-white/10 bg-white/70 dark:bg-zinc-950/60 hover:border-zinc-300 dark:hover:border-white/20 hover:shadow-lg'
            }`}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-violet-600 to-purple-600 text-white font-bold text-[9px] uppercase tracking-wider shadow-md">
              Most Popular
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200/50 dark:border-violet-800/50">
                  Pro Armor
                </span>
                {isPaid && currentTier === 'PRO' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50">
                    Active Plan
                  </span>
                )}
              </div>

              <div className="mb-4">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                    {proPlan.currencySymbol}{proPlan.price.toLocaleString()}
                  </span>
                  <span className="text-xs text-zinc-400 font-medium"> / month</span>
                  {proPlan.currency !== 'USD' && (
                    <span className="text-[11px] font-medium text-zinc-400 ml-1">
                      (≈ ${proPlan.basePriceUsd} USD)
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Engineered for performance buyers running multi-ad network funnels.
                </p>
              </div>

              {/* Quota highlight */}
              <div className="p-2.5 rounded-2xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/50 dark:border-violet-800/40 mb-4">
                <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  3 Links · 3 Forms · 3 Websites · 3 Creative
                </span>
              </div>

              {/* Features */}
              <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span className="font-semibold text-zinc-900 dark:text-white">Up to 3 of Every Core Module</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span>Full Forensic Analytics &amp; Live Logs</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span>Dynamic Client-Side Shield Injection</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span>Subpath Reverse Proxy &amp; Meta CAPI</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span>3 Custom Domain Allocations</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 mt-5 border-t border-zinc-100 dark:border-zinc-800">
              <button
                onClick={() => {
                  setSelectedTier('PRO');
                  handleSubscribe('PRO');
                }}
                disabled={initiatingPay || (isPaid && currentTier === 'PRO')}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  isPaid && currentTier === 'PRO'
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                    : 'bg-violet-600 hover:bg-violet-700 text-white shadow-md shadow-violet-500/25 active:scale-95'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {isPaid && currentTier === 'PRO'
                    ? 'Current Active Tier'
                    : `Upgrade (${proPlan.currencySymbol}${proPlan.price.toLocaleString()}/mo)`}
                </span>
              </button>
            </div>
          </AliveListCard>

          {/* ENTERPRISE TIER */}
          <AliveListCard
            index={2}
            hoverLift={-4}
            className={`p-5 rounded-3xl border transition-colors transition-shadow relative flex flex-col justify-between ${
              selectedTier === 'ENTERPRISE'
                ? 'border-purple-600 bg-white dark:bg-zinc-900 shadow-xl shadow-purple-500/10'
                : 'border-zinc-200 dark:border-white/10 bg-white/70 dark:bg-zinc-950/60 hover:border-zinc-300 dark:hover:border-white/20 hover:shadow-lg'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/50 dark:border-purple-800/50">
                  Enterprise Sovereign
                </span>
                {isPaid && currentTier === 'ENTERPRISE' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50">
                    Active Plan
                  </span>
                )}
              </div>

              <div className="mb-4">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                    {enterprisePlan.currencySymbol}{enterprisePlan.price.toLocaleString()}
                  </span>
                  <span className="text-xs text-zinc-400 font-medium"> / month</span>
                  {enterprisePlan.currency !== 'USD' && (
                    <span className="text-[11px] font-medium text-zinc-400 ml-1">
                      (≈ ${enterprisePlan.basePriceUsd} USD)
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Full agency allocation with 11 funnels, Tor RAM sets &amp; team RBAC.
                </p>
              </div>

              {/* Quota highlight */}
              <div className="p-2.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/50 dark:border-purple-800/40 mb-4">
                <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  11 Links · 11 Forms · 11 Websites · 11 Creative
                </span>
              </div>

              {/* Features */}
              <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  <span className="font-semibold text-zinc-900 dark:text-white">Up to 11 of Every Core Module</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  <span>Zero-DB Tor RAM &amp; Spy-Tool Shields</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  <span>11 Custom Domains &amp; Safe Pages</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  <span>Team RBAC, Scoped API Keys &amp; Health Monitor</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  <span>Dedicated Traffic Architect Support</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 mt-5 border-t border-zinc-100 dark:border-zinc-800">
              <button
                onClick={() => {
                  setSelectedTier('ENTERPRISE');
                  handleSubscribe('ENTERPRISE');
                }}
                disabled={initiatingPay || (isPaid && currentTier === 'ENTERPRISE')}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  isPaid && currentTier === 'ENTERPRISE'
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                    : 'bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/25 active:scale-95'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isPaid && currentTier === 'ENTERPRISE'
                    ? 'Current Active Tier'
                    : `Upgrade (${enterprisePlan.currencySymbol}${enterprisePlan.price.toLocaleString()}/mo)`}
                </span>
              </button>
            </div>
          </AliveListCard>

          {/* LIFETIME TIER */}
          <AliveListCard
            index={3}
            hoverLift={-5}
            className={`p-5 rounded-3xl border transition-colors transition-shadow relative flex flex-col justify-between ${
              selectedTier === 'LIFETIME'
                ? 'border-amber-500 bg-white dark:bg-zinc-900 shadow-2xl shadow-amber-500/15 ring-2 ring-amber-500/20'
                : 'border-amber-200/80 dark:border-amber-500/30 bg-gradient-to-b from-amber-50/40 to-white dark:from-amber-950/15 dark:to-zinc-950/80 hover:border-amber-400 dark:hover:border-amber-500/50 hover:shadow-lg'
            }`}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-[9px] uppercase tracking-wider shadow-md whitespace-nowrap">
              One-Time Lifetime
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50">
                  Lifetime Sovereign
                </span>
                {isPaid && currentTier === 'LIFETIME' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50">
                    Active License
                  </span>
                )}
              </div>

              <div className="mb-4">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                    {lifetimePlan.currencySymbol}{lifetimePlan.price.toLocaleString()}
                  </span>
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold"> / lifetime</span>
                  {lifetimePlan.currency !== 'USD' && (
                    <span className="text-[11px] font-medium text-zinc-400 ml-1">
                      (≈ ${lifetimePlan.basePriceUsd?.toLocaleString()} USD)
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Pay once, own 33 slots across all modules permanently with zero renewals.
                </p>
              </div>

              {/* Quota highlight */}
              <div className="p-2.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 mb-4">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  33 Links · 33 Forms · 33 Websites · 33 Creative
                </span>
              </div>

              {/* Features */}
              <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="font-semibold text-zinc-900 dark:text-white">33 of Every Core Module Forever</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>One-Time Payment · Zero Monthly Fees</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>33 Custom Domains &amp; Hosted Safe Pages</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Full Forensic Telemetry, CAPI &amp; API Access</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>VIP Priority Support &amp; All Future Updates</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 mt-5 border-t border-zinc-100 dark:border-zinc-800">
              <button
                onClick={() => {
                  setSelectedTier('LIFETIME');
                  handleSubscribe('LIFETIME');
                }}
                disabled={initiatingPay || (isPaid && currentTier === 'LIFETIME')}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  isPaid && currentTier === 'LIFETIME'
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white shadow-md shadow-amber-500/25 active:scale-95'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isPaid && currentTier === 'LIFETIME'
                    ? 'Lifetime License Active'
                    : `Unlock Lifetime (${lifetimePlan.currencySymbol}${lifetimePlan.price.toLocaleString()})`}
                </span>
              </button>
            </div>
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
