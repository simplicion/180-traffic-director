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
      title: 'Platform',
      links: [
        { label: 'Home', href: '/' },
        { label: 'Capabilities', href: '/capabilities' },
        { label: 'Growth Services', href: '/services' },
        { label: 'Advertising Courses', href: '/courses' },
        { label: 'Free UTM Builder', href: '/utm-builder' },
        { label: 'Free Metadata Remover', href: '/metadata-remover' },
        { label: 'Free CAPI Checker', href: '/capi-checker' },
        { label: 'UTM & CAPI Templates', href: '/templates' },
        { label: 'Pricing', href: '/pricing' },
        { label: 'Smart Links', href: '/traffic-director/links' },
      ],
    },
    {
      title: 'Architecture',
      links: [
        { label: 'Docs', href: '/docs' },
        { label: 'Blog & Playbooks', href: '/blog' },
        { label: 'Meta Ads & CAPI Guide', href: '/docs/meta-ads' },
        { label: 'Ad-Tech Glossary', href: '/glossary' },
        { label: 'CAPI Benchmarks', href: '/research/meta-capi-emq-benchmarks' },
        { label: 'Compare Platforms', href: '/vs' },
        { label: 'Alternatives', href: '/alternatives' },
        { label: 'Solutions by Industry', href: '/for' },
        { label: 'Security', href: '/security' },
        { label: 'API Status', href: 'https://api.180trafficdirector.pro/health', external: true },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'For Agencies', href: '/for/performance-agencies' },
        { label: 'Partner Program', href: '/partners' },
        { label: 'Press & Media Kit', href: '/press' },
        { label: 'Contact Us', href: '/contact' },
        { label: '180 Profile & Wallet', href: 'https://core.180core.cloud', external: true },
      ],
    },
    {
      title: 'Compliance',
      links: [
        { label: 'Data Processing (DPA)', href: '/dpa' },
        { label: 'Acceptable Use Policy', href: '/acceptable-use' },
        { label: 'Refund & Billing Policy', href: '/refund-policy' },
      ],
    },
    {
      title: 'Policies',
      links: [
        { label: 'Privacy Policy', href: '/privacy' },
        { label: 'Cookie Policy', href: '/cookies' },
        { label: 'Security & Trust', href: '/security' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Terms & Conditions', href: '/terms' },
        { label: 'Privacy Policy', href: '/privacy' },
        { label: 'Contact Legal', href: '/contact' },
      ],
    },
  ];

  return (
    <footer className="relative bg-white dark:bg-[#07080c] border-t border-zinc-200/80 dark:border-white/10 pt-16 pb-4 overflow-hidden transition-colors duration-200">
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* 6-Column Dedicated Page Navigation */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-8 pb-12">
          {footerSections.map((section) => (
            <div key={section.title} className="space-y-3.5">
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white">
                {section.title}
              </h4>
              <ul className="space-y-2.5">
                {section.links.map((link) => (
                  <li key={`${section.title}-${link.label}`}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-primary-600 dark:hover:text-primary-400 transition inline-flex items-center gap-0.5 group"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-primary-600 dark:hover:text-primary-400 transition"
                      >
                        {link.label}
                      </Link>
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
              Business Contact &amp; Support
            </p>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 font-mono text-[11px] space-y-1">
              <span className="block">
                Email:{' '}
                <a
                  href="mailto:simplicion.com@gmail.com"
                  className="hover:text-primary-600 dark:hover:text-primary-400 transition"
                >
                  simplicion.com@gmail.com
                </a>
              </span>
              <span className="block">
                Support:{' '}
                <a
                  href="tel:+916205170591"
                  className="hover:text-primary-600 dark:hover:text-primary-400 transition"
                >
                  +91 6205170591
                </a>{' '}
                &middot;{' '}
                <a
                  href="tel:+919540136589"
                  className="hover:text-primary-600 dark:hover:text-primary-400 transition"
                >
                  +91 9540136589
                </a>
              </span>
            </p>
          </div>
        </div>

        {/* Copyright & Operational Status Row */}
        <div className="border-t border-zinc-200/80 dark:border-white/10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <p>
            &copy; {new Date().getFullYear()} SIMPLICION PRIVATE LIMITED (180 Traffic Director). All rights reserved.
          </p>
          <div className="inline-flex items-center gap-2 font-mono text-xs text-zinc-600 dark:text-zinc-300">
            <span className="w-2 h-2 rounded-full bg-primary-600 animate-pulse" />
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
    </footer>
  );
}
