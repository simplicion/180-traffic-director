'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface PlatformBadge {
  name: string;
  color: string;
  bg: string;
  borderColor: string;
  svg: React.ReactNode;
  positionClass: string;
  delay: number;
}

export function OrbitingPlatformBadges() {
  const platforms: PlatformBadge[] = [
    {
      name: 'Google Ads',
      color: '#4285F4',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'top-8 right-[14%] xl:right-[18%]',
      delay: 0,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z" fill="#4285F4"/>
        </svg>
      )
    },
    {
      name: 'Meta Ads',
      color: '#0081FB',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'bottom-10 right-[8%] xl:right-[12%]',
      delay: 0.2,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#0081FB">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
        </svg>
      )
    },
    {
      name: 'Instagram',
      color: '#E4405F',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'top-28 right-[3%] xl:right-[6%]',
      delay: 0.4,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none">
          <rect width="24" height="24" rx="6" fill="url(#ig-grad)"/>
          <path d="M12 7a5 5 0 100 10 5 5 0 000-10zm0 8.2a3.2 3.2 0 110-6.4 3.2 3.2 0 010 6.4zm5.2-8.4a1.2 1.2 0 11-2.4 0 1.2 1.2 0 012.4 0z" fill="#fff"/>
          <defs>
            <linearGradient id="ig-grad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F58529"/>
              <stop offset="0.5" stopColor="#DD2A7B"/>
              <stop offset="1" stopColor="#8134AF"/>
            </linearGradient>
          </defs>
        </svg>
      )
    },
    {
      name: 'TikTok Ads',
      color: '#000000',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'bottom-20 left-[4%] xl:left-[7%]',
      delay: 0.3,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-1.01-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.24 1.19 2.22 2.42 2.44 1.01.21 2.07-.06 2.85-.72.63-.52 1.01-1.28 1.06-2.1.04-3.76.01-7.53.02-11.29V.02z"/>
        </svg>
      )
    },
    {
      name: 'Shopify',
      color: '#95BF47',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'bottom-6 right-[24%] xl:right-[28%]',
      delay: 0.5,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#95BF47">
          <path d="M15.337 2.148c-.042-.25-.26-.43-.51-.43-.04 0-.08.01-.12.02l-3.34 1.03c-.22.07-.37.26-.37.49v.03l.31 1.45 2.18-.68 1.85-1.91zm5.82 5.09c-.19-.15-.45-.18-.67-.09-.22.09-1.27.53-1.27.53l-2.07-5.18c-.08-.21-.29-.35-.51-.35h-.06c-.22.02-.41.18-.47.39l-1.37 5.03-3.61 1.12-2.48-1.98c-.14-.11-.33-.14-.5-.08-.17.06-.29.21-.32.39l-1.92 12.19c-.03.2.04.4.19.53.15.13.35.17.55.1l13.56-4.22c.26-.08.44-.32.44-.6l.48-7.79zm-7.74 3.79l-2.88.9-.76-3.55 3.64-1.13v3.78z"/>
        </svg>
      )
    },
    {
      name: 'LinkedIn',
      color: '#0A66C2',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'top-28 left-[3%] xl:left-[6%]',
      delay: 0.1,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#0A66C2">
          <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
        </svg>
      )
    },
    {
      name: 'Snapchat',
      color: '#FFFC00',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'bottom-6 left-[20%] xl:left-[24%]',
      delay: 0.6,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#FFCC00">
          <path d="M12.002 2c-3.5 0-5.998 2.5-5.998 5.5 0 .8.2 1.6.5 2.3-.6.2-1.3.6-1.5 1.1-.3.6-.1 1.3.4 1.6.3.2.7.3 1 .3-.1.3-.2.7-.2 1 0 1.2.7 2.2 1.8 2.6.2.6.6 1.2 1.2 1.6-1.1.3-2.6.8-3.7 1.8-.3.3-.4.7-.2 1.1.2.4.6.6 1 .5 2.1-.4 4.1-.7 5.7-.7s3.6.3 5.7.7c.4.1.8-.1 1-.5.2-.4.1-.8-.2-1.1-1.1-1-2.6-1.5-3.7-1.8.6-.4 1-1 1.2-1.6 1.1-.4 1.8-1.4 1.8-2.6 0-.3-.1-.7-.2-1 .3 0 .7-.1 1-.3.5-.3.7-1 .4-1.6-.2-.5-.9-.9-1.5-1.1.3-.7.5-1.5.5-2.3 0-3-2.498-5.5-5.998-5.5z"/>
        </svg>
      )
    },
    {
      name: 'Microsoft Bing Ads',
      color: '#008373',
      bg: 'bg-white dark:bg-zinc-900',
      borderColor: 'border-zinc-200 dark:border-white/10',
      positionClass: 'top-8 left-[14%] xl:left-[18%]',
      delay: 0.35,
      svg: (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="#008373">
          <path d="M5 3v18l6 3 8-4.5V9l-6 2.5v7l-4-2.5V3H5z"/>
        </svg>
      )
    }
  ];

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none -z-5">
      {platforms.map((p) => (
        <motion.div
          key={p.name}
          initial={{ opacity: 0, scale: 0.8, y: 15 }}
          animate={{ 
            opacity: 1, 
            scale: 1, 
            y: [0, -8, 0],
          }}
          transition={{
            opacity: { duration: 0.6, delay: p.delay },
            scale: { duration: 0.6, delay: p.delay },
            y: {
              duration: 4.5 + p.delay * 2,
              repeat: Infinity,
              ease: "easeInOut"
            }
          }}
          className={`absolute ${p.positionClass} hidden lg:flex items-center gap-2 px-3 py-2 rounded-2xl ${p.bg} ${p.borderColor} border shadow-lg shadow-black/5 dark:shadow-white/[0.02] backdrop-blur-md`}
        >
          {p.svg}
          <span className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200 pr-1">
            {p.name}
          </span>
        </motion.div>
      ))}
    </div>
  );
}
