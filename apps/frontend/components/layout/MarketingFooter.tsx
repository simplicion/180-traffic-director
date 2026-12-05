'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

interface FooterSection {
  title: string;
  links: FooterLink[];
}

export function MarketingFooter() {
  const footerSections: FooterSection[] = [
    {
      title: 'Product',
      links: [
        { label: 'Smart Links & Rules', href: '/#capabilities' },
        { label: 'Bot Shield & Cloaking', href: '/#simulator' },
        { label: 'In-Place Reverse Proxy', href: '/#capabilities' },
        { label: 'Attribution & CAPI', href: '/#capabilities' },
      ],
    },
    {
      title: 'Edge Platform',
      links: [
        { label: 'Universal JS Tag', href: '/#capabilities' },
        { label: 'Custom CNAME Domains', href: '/#capabilities' },
        { label: 'Threat Intel Feeds', href: '/#capabilities' },
        { label: 'Live Traffic Simulator', href: '/#simulator' },
      ],
    },
    {
      title: 'Developers',
      links: [
        { label: 'How It Works', href: '/#playbook' },
        { label: 'Integration Guide', href: '/#playbook' },
        { label: 'Edge Telemetry', href: '/#simulator' },
        { label: 'API Status', href: 'https://api.180trafficdirector.pro/health', external: true },
      ],
    },
    {
      title: 'Portals',
      links: [
        { label: 'Traffic Director App', href: '/traffic-director/links' },
        { label: '180 Profile & Wallet', href: 'https://core.180core.cloud', external: true },
        { label: 'Billing & Plans', href: '/traffic-director/subscription' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'About Us', href: '/about' },
        { label: 'Contact Us', href: 'mailto:simplicion.com@gmail.com' },
        { label: 'Security & Trust', href: '/#capabilities' },
        { label: 'FAQs', href: '/#faqs' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Trust & Safety', href: '/#capabilities' },
        { label: 'Privacy Policy', href: '/about' },
        { label: 'Terms of Service', href: '/about' },
      ],
    },
  ];

  return (
    <footer className="relative bg-white dark:bg-[#07080c] border-t border-zinc-200/80 dark:border-white/10 pt-16 pb-4 overflow-hidden transition-colors duration-200">
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* 6-Column Navigation Directory */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-8 pb-12">
          {footerSections.map((section) => (
            <div key={section.title} className="space-y-3.5">
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white">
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

        {/* 3-Column Corporate & Contact Bar */}
        <div className="border-t border-zinc-200/80 dark:border-white/10 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <p className="font-bold text-zinc-900 dark:text-white uppercase tracking-wide">
              SIMPLICION PRIVATE LIMITED
            </p>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 font-mono text-[11px]">
              CIN: U62099DL2026PTC469027
            </p>
          </div>

          <div>
            <p className="font-bold text-zinc-900 dark:text-white">
              Registered Office
            </p>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
              DPT 808B, F-79 &amp; 80, DLF Prime Tower, Okhla Industrial Area Phase-I,
              New Delhi, South Delhi - 110020, Delhi, India
            </p>
          </div>

          <div>
            <p className="font-bold text-zinc-900 dark:text-white">
              Business Contact
            </p>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 font-mono text-[11px]">
              Phone: +91 9381420546
            </p>
            <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono text-[11px]">
              Email:{' '}
              <a
                href="mailto:simplicion.com@gmail.com"
                className="hover:text-violet-600 dark:hover:text-violet-400 transition"
              >
                simplicion.com@gmail.com
              </a>
            </p>
          </div>
        </div>

        {/* Copyright & Operational Status Row */}
        <div className="border-t border-zinc-200/80 dark:border-white/10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <p>
            &copy; {new Date().getFullYear()} SIMPLICION PRIVATE LIMITED (180 Traffic Director). All rights reserved.
          </p>
          <div className="inline-flex items-center gap-2 font-mono text-xs text-zinc-600 dark:text-zinc-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>180trafficdirector.pro operational</span>
          </div>
        </div>

        {/* Full-Width Bottom Wordmark */}
        <div
          aria-hidden="true"
          className="pt-4 pb-2 select-none text-center overflow-hidden"
        >
          <span className="block text-[7.4vw] xl:text-[106px] font-black tracking-tighter leading-[0.86] text-zinc-900 dark:text-white uppercase whitespace-nowrap">
            180 TRAFFIC DIRECTOR
          </span>
        </div>

      </div>

      {/* Floating Live Edge Sentinel Pill */}
      <div className="fixed bottom-6 right-6 z-40 hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-white/10 shadow-xl backdrop-blur-md">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-xs font-bold text-zinc-900 dark:text-white">Live Edge Sentinel Active</span>
      </div>
    </footer>
  );
}
