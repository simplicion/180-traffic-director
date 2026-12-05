import type { Metadata } from 'next';
import { IBM_Plex_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import { Toaster } from 'react-hot-toast';

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: '180 Traffic Director | Sovereign Edge Traffic Engine',
  description:
    'Enterprise-grade edge traffic routing, dynamic landing pages, safe-page reverse proxying, and hardware bot shielding for performance advertisers.',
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
