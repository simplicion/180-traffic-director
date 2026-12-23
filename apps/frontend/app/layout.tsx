import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import { AnalyticsProvider } from '@/components/analytics/AnalyticsProvider';
import {
  StructuredData,
  buildOrganizationSchema,
  buildWebSiteSchema,
} from '@/components/seo/StructuredData';

const ibmPlexSans = localFont({
  src: './fonts/ibm-plex-sans-latin.woff2',
  weight: '100 700',
  style: 'normal',
  variable: '--font-sans',
  display: 'swap',
});

const ibmPlexMono = localFont({
  src: [
    { path: './fonts/ibm-plex-mono-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/ibm-plex-mono-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/ibm-plex-mono-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/ibm-plex-mono-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-mono',
  display: 'swap',
});

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: '180 Traffic Director | Sovereign Edge Traffic Engine',
  description:
    'Enterprise-grade edge traffic routing, server-side Meta CAPI attribution, managed growth services, and advertising masterclasses for performance advertisers.',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: '180 Traffic Director',
    title: '180 Traffic Director | Sovereign Edge Traffic Engine',
    description:
      'Edge traffic intelligence, Server-Side Meta CAPI infrastructure, managed performance ads services, and operator courses.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: '180 Traffic Director — Edge Bot Screening, HTTP 200 Proxy & Server-Side Meta CAPI',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '180 Traffic Director | Sovereign Edge Traffic Engine',
    description:
      'Protect ad spend from bot clicks, preserve fbclid/gclid across HTTP 200 reverse proxies, and dispatch deduplicated Server-Side Meta CAPI.',
    images: ['/og-image.png'],
  },
  icons: {
    icon: '/traffic-director-icon.svg',
    shortcut: '/traffic-director-icon.svg',
    apple: '/traffic-director-icon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${ibmPlexSans.variable} ${ibmPlexMono.variable}`} suppressHydrationWarning>
      <head>
        <StructuredData
          data={{
            '@context': 'https://schema.org',
            '@graph': [buildOrganizationSchema(), buildWebSiteSchema()],
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var stored = localStorage.getItem('180_theme');
                var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                var isDark = stored ? stored === 'dark' : prefersDark;
                if (isDark) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className={`${ibmPlexSans.className} min-h-screen bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 antialiased selection:bg-primary-600 selection:text-white transition-colors duration-200`}>
        <AnalyticsProvider />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            className: 'text-sm font-medium border border-zinc-200 dark:border-white/10 bg-white/95 dark:bg-zinc-900/95 text-zinc-900 dark:text-zinc-100 shadow-xl backdrop-blur-md rounded-2xl',
          }}
        />
        {children}
      </body>
    </html>
  );
}
