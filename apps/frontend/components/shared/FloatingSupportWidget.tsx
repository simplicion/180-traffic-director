'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Copy,
  LifeBuoy,
  Mail,
  MessageSquarePlus,
  Phone,
  Send,
  X,
  AlertCircle,
} from 'lucide-react';
import CustomSelect from '@/components/ui/CustomSelect';
import { getApiBase, getAuthToken } from '@/lib/api';

const SUPPORT_EMAIL = 'simplicion.com@gmail.com';
const SUPPORT_PHONES = [
  { display: '+91 6205170591', href: 'tel:+916205170591', wa: 'https://wa.me/916205170591' },
  { display: '+91 9540136589', href: 'tel:+919540136589', wa: 'https://wa.me/919540136589' },
];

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

export function FloatingSupportWidget() {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);

  const [category, setCategory] = useState('GENERAL');
  const [priority, setPriority] = useState('NORMAL');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentInfo, setSentInfo] = useState<{
    mailtoUrl: string;
    plainSummary: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const extractLinkIdFromPath = (): string | undefined => {
    const match = pathname.match(/\/traffic-director\/links\/([^/?]+)/);
    return match?.[1] && match[1] !== 'default' ? match[1] : undefined;
  };

  const triggerMailto = (mailtoUrl: string) => {
    try {
      const anchor = document.createElement('a');
      anchor.href = mailtoUrl;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      window.location.href = mailtoUrl;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (trimmedSubject.length < 3) {
      setErrorMsg('Please enter a short subject (at least 3 characters).');
      return;
    }
    if (trimmedMessage.length < 5) {
      setErrorMsg('Please describe your issue (at least 5 characters).');
      return;
    }

    const linkId = extractLinkIdFromPath();
    const emailSubject = `[180 Support][${priority}][${category}] ${trimmedSubject}`;
    const bodyLines = [
      `Category: ${category}`,
      `Priority: ${priority}`,
      `Route: ${pathname}`,
      linkId ? `Smart Link ID: ${linkId}` : null,
      '',
      'Details:',
      trimmedMessage,
    ].filter((line): line is string => line !== null);
    const plainSummary = `${emailSubject}\n\n${bodyLines.join('\n')}`;
    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;

    // Open user's email client directly on submit
    triggerMailto(mailtoUrl);

    // Optional background server log / webhook relay if signed in
    const token = getAuthToken();
    if (token) {
      fetch(`${getApiBase()}/api/v1/support/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category,
          priority,
          subject: trimmedSubject,
          message: trimmedMessage,
          pagePath: pathname,
          linkId,
        }),
      }).catch(() => {});
    }

    setSentInfo({ mailtoUrl, plainSummary });
    setSubject('');
    setMessage('');
  };

  const handleCopyDetails = async () => {
    if (!sentInfo) return;
    try {
      await navigator.clipboard.writeText(sentInfo.plainSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard fallback errors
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
            <div className="px-4 py-3.5 border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/80 dark:bg-[#141620] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary-600/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                    <LifeBuoy className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-zinc-950 dark:text-white leading-tight">
                      180 Direct Support
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      {SUPPORT_EMAIL}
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
              <div className="flex flex-wrap items-center gap-1.5">
                {SUPPORT_PHONES.map((num) => (
                  <a
                    key={num.display}
                    href={num.href}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-2 py-1 text-[10px] font-mono font-semibold text-zinc-700 dark:text-zinc-200 hover:border-primary-500/50 hover:text-primary-600 dark:hover:text-primary-400 transition"
                  >
                    <Phone className="w-3 h-3 text-emerald-500" />
                    <span>{num.display}</span>
                  </a>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="p-4 max-h-[440px] overflow-y-auto">
              {sentInfo ? (
                <div className="py-5 text-center space-y-3">
                  <div className="mx-auto w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-zinc-950 dark:text-white">
                    Email Draft Opened
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Your email app was opened to send directly to{' '}
                    <strong className="font-mono text-zinc-900 dark:text-zinc-200">{SUPPORT_EMAIL}</strong>.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <a
                      href={sentInfo.mailtoUrl}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-xs font-semibold text-white transition"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Open Email App</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyDetails}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copied ? 'Copied!' : 'Copy Details'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSentInfo(null)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                    >
                      New Message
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
                    <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 truncate max-w-[170px]">
                      Route: {pathname}
                    </span>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Email Support</span>
                    </button>
                  </div>
                </form>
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
