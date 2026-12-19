import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { Toaster } from 'react-hot-toast';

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

export const metadata: Metadata = {
  title: '180 Traffic Director | Operations Admin Portal',
  description: 'Internal operations portal for courses, services, support tickets, and user management.',
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    icon: '/traffic-director-icon.svg',
    shortcut: '/traffic-director-icon.svg',
  },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ibmPlexSans.variable} ${ibmPlexMono.variable}`} suppressHydrationWarning>
      <head>
        <meta name="robots" content="noindex, nofollow, noarchive" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var stored = localStorage.getItem('180_theme');
                  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  if (stored === 'dark' || (!stored && prefersDark)) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body>
        <Toaster
          position="top-right"
          toastOptions={{
            className: '!bg-[#101117] !text-white !border !border-white/10 !text-xs !font-medium',
          }}
        />
        {children}
      </body>
    </html>
  );
}
