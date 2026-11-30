'use client';

import React from 'react';
import { ShieldCheck, Globe, Zap, UserCheck } from 'lucide-react';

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
      label: '300+ Global Edge PoPs',
      description: 'Anycast infrastructure engineered for high-volume attribution across Meta, Google, TikTok, and native networks.',
    },
  ];

  return (
    <section
      id="about"
      className="py-20 md:py-28 bg-white/70 dark:bg-zinc-950/40 border-t border-zinc-200/80 dark:border-white/10"
    >
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 text-xs font-bold uppercase tracking-wider mb-4 border border-violet-200 dark:border-violet-800">
            About Us
          </div>
          <h2 className="section-h2 mb-4">
            Engineering Sovereign Ad-Tech Infrastructure
          </h2>
          <p className="body-lead text-base sm:text-lg">
            180 Traffic Director was created to give performance marketers, media buyers, and digital brands complete control over every click, route, and conversion signal.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Founder Spotlight Card */}
          <div className="lg:col-span-5 glass-card p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <UserCheck className="w-3.5 h-3.5" />
                  Founder
                </span>
                <span className="text-xs font-mono font-semibold text-zinc-500 dark:text-zinc-400">
                  180 TRAFFIC DIRECTOR
                </span>
              </div>

              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-emerald-500 text-white font-black text-lg flex items-center justify-center shrink-0 shadow-lg shadow-violet-600/20">
                  RM
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
                    Rahul Mishra
                  </h3>
                  <p className="text-xs sm:text-sm font-bold text-violet-600 dark:text-violet-400">
                    Founder, 180 Traffic Director
                  </p>
                </div>
              </div>

              <p className="body-standard text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Founded by <span className="font-semibold text-zinc-900 dark:text-zinc-100">Rahul Mishra</span>, 180 Traffic Director unites low-latency Anycast edge routing, real-time bot shielding, and server-side conversion attribution into a single institutional platform.
              </p>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-200/80 dark:border-white/10 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>Leadership &amp; Architecture</span>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                EDGE V2
              </span>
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
                  <div className="w-11 h-11 rounded-2xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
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
