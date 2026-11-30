'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Globe, Activity, ArrowUpRight } from 'lucide-react';

export function MarketingFooter() {
  const footerSections = [
    {
      title: 'Product',
      links: [
        { label: 'Changelog', href: '#capabilities' },
        { label: 'Features', href: '#capabilities' },
        { label: 'Edge Routing', href: '#capabilities' },
        { label: 'Bot Shield & Cloaking', href: '#simulator' },
        { label: 'Dynamic Tag Injection', href: '#capabilities' },
        { label: 'In-Place Reverse Proxy', href: '#capabilities' },
      ]
    },
    {
      title: 'Resources',
      links: [
        { label: 'Blog', href: '#playbook' },
        { label: '180 Academy', href: '#playbook' },
        { label: 'Traffic Simulation', href: '#simulator' },
        { label: 'Bot Intelligence Feeds', href: '#capabilities' },
        { label: 'System Status (99.99%)', href: '/health', external: true },
      ]
    },
    {
      title: 'Help',
      links: [
        { label: 'How to install', href: '#playbook' },
        { label: 'Documentation', href: '#playbook' },
        { label: 'FAQ', href: '#faqs' },
        { label: 'API Reference', href: '/?format=json', external: true },
        { label: 'Enterprise Support', href: 'mailto:support@180trafficdirector.pro' },
      ]
    },
    {
      title: 'Social',
      links: [
        { label: 'LinkedIn', href: 'https://linkedin.com', external: true },
        { label: 'X (Twitter)', href: 'https://x.com', external: true },
        { label: 'Telegram', href: 'https://t.me', external: true },
        { label: 'Facebook', href: 'https://facebook.com', external: true },
        { label: 'Instagram', href: 'https://instagram.com', external: true },
        { label: 'YouTube', href: 'https://youtube.com', external: true },
      ]
    },
    {
      title: 'Company',
      links: [
        { label: 'About us', href: '/about' },
        { label: 'Founder: Rahul Mishra', href: '/about' },
        { label: 'Careers', href: '/' },
        { label: 'Contact us', href: 'mailto:contact@180trafficdirector.pro' },
        { label: 'Security & Trust', href: '/#capabilities' },
        { label: 'Media Kit', href: '/' },
      ]
    },
    {
      title: 'Legal',
      links: [
        { label: 'Trust & Safety', href: '/' },
        { label: 'Terms of Use', href: '/' },
        { label: 'Privacy Policy', href: '/' },
        { label: 'DPA & GDPR', href: '/' },
        { label: 'Cookie Preferences', href: '/' },
      ]
    }
  ];

  return (
    <footer className="relative bg-white dark:bg-[#07080c] border-t border-zinc-200/80 dark:border-white/10 pt-20 pb-12 overflow-hidden transition-colors duration-200">
      
      {/* Keitaro Watermark Brand Typography in Background */}
      <div 
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 select-none text-[15vw] sm:text-[18vw] font-black tracking-tighter text-zinc-900/[0.03] dark:text-white/[0.025] leading-none whitespace-nowrap z-0"
      >
        180 TRAFFIC
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* 6-Column Navigation Directory (Keitaro Standard) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-8 pb-16">
          {footerSections.map((section) => (
            <div key={section.title} className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-white">
                {section.title}
              </h4>
              <ul className="space-y-2.5">
                {section.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 transition inline-flex items-center gap-0.5 group"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </a>
                    ) : link.href.startsWith('/') && !link.href.startsWith('/#') ? (
                      <Link
                        href={link.href}
                        className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 transition"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 transition"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar: Operational Status Pill + Copyright */}
        <div className="border-t border-zinc-200/80 dark:border-white/10 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              Global Edge Network: <span className="text-emerald-600 dark:text-emerald-400 font-bold">300+ Anycast PoPs Operational</span> (Sub-5ms)
            </span>
          </div>

          <div className="text-xs text-zinc-500 dark:text-zinc-500 text-center sm:text-right">
            &copy; {new Date().getFullYear()} 180 Traffic Director. Sovereign High-Speed Ad-Tech Engine &bull; Founded by{' '}
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Rahul Mishra</span>.
          </div>
        </div>

      </div>

      {/* Floating Keitaro-style Live Status / Quick Contact Widget */}
      <div className="fixed bottom-6 right-6 z-40 hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-white/10 shadow-xl backdrop-blur-md">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-xs font-bold text-zinc-900 dark:text-white">Live Edge Sentinel Active</span>
      </div>

    </footer>
  );
}
