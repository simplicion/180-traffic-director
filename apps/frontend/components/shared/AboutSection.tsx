'use client';

import React from 'react';
import { ShieldCheck, Globe, Zap, Building2 } from 'lucide-react';

export function AboutSection() {
  const highlights = [
    {
      icon: Zap,
      label: 'Sub-5ms Edge Engine',
      description: 'Built from the ground up for zero-lag click evaluation and transparent HTTP 200 reverse proxying.',
    },
    {
      icon: ShieldCheck,
      label: 'Sovereign Ad Protection',
      description: 'Purpose-built bot intelligence and ad review shielding to protect media buyers and ad accounts.',
    },
    {
      icon: Globe,
      label: 'Global Edge Infrastructure',
      description: 'Anycast routing engineered for high-volume attribution across Meta, Google, TikTok, and native networks.',
    },
  ];

  return (
    <section
      id="about"
      className="py-16 md:py-24 bg-white/70 dark:bg-zinc-950/40 border-t border-zinc-200/80 dark:border-white/10"
    >
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 text-xs font-bold uppercase tracking-wider mb-4 border border-primary-200 dark:border-primary-800">
            About Us
          </div>
          <h2 className="section-h2 mb-4">
            Engineering Sovereign Ad-Tech Infrastructure
          </h2>
          <p className="body-lead text-base sm:text-lg">
            180 Traffic Director was built by SIMPLICION PRIVATE LIMITED to give performance marketers, media buyers, and digital brands complete control over every click, route, and conversion signal.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Corporate Identity Card */}
          <div className="lg:col-span-5 glass-card p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800">
                  <Building2 className="w-3.5 h-3.5" />
                  Corporate Entity
                </span>
                <span className="text-xs font-mono font-semibold text-zinc-500 dark:text-zinc-400">
                  180 TRAFFIC DIRECTOR
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950 dark:text-white mb-2">
                SIMPLICION PRIVATE LIMITED
              </h3>
              <p className="text-xs font-mono text-primary-600 dark:text-primary-400 mb-5">
                CIN: U62099DL2026PTC469027
              </p>

              <p className="body-standard text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Headquartered in New Delhi, India, SIMPLICION PRIVATE LIMITED builds high-speed edge routing, identity, and payment infrastructure under the 180 ecosystem.
              </p>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-200/80 dark:border-white/10 text-xs text-zinc-500 dark:text-zinc-400 space-y-1">
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">Registered Office</p>
              <p>DPT 808B, F-79 &amp; 80, DLF Prime Tower, Okhla Industrial Area Phase-I, New Delhi - 110020</p>
            </div>
          </div>

          {/* Company Mission & Pillars */}
          <div className="lg:col-span-7 grid grid-cols-1 gap-4">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="glass-card-interactive p-6 flex items-start gap-4"
                >
                  <div className="w-11 h-11 rounded-2xl bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-800/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white mb-1">
                      {item.label}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
