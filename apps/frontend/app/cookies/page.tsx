import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';

export default function CookiesPage() {
  return (
    <DocumentPageLayout
      category="Policies"
      title="Cookie Policy"
      subtitle="Transparent disclosure of essential authentication, theme, and reverse-proxy session cookies used on 180 Traffic Director."
      sections={[
        {
          heading: '1. Essential Platform Cookies & Storage',
          body: [
            'We use essential authentication cookies and local storage tokens (platform_auth_token) to keep you signed in securely across dashboard sessions, alongside 180_theme to remember your light or dark display preference.',
          ],
        },
        {
          heading: '2. Edge Sticky Routing Cookie (__td_route)',
          body: [
            'When visiting a reverse-proxied Smart Link, our edge server issues a short-lived (30-minute), HttpOnly, HMAC-SHA256 signed __td_route cookie so subsequent API calls and checkout subpages stay bound to the active route without leaking internal tokens upstream.',
          ],
        },
        {
          heading: '3. Managing Cookies',
          body: [
            'You can clear or block cookies in your browser settings at any time; however, disabling essential cookies may prevent dashboard authentication or stateful proxied checkouts from functioning properly.',
          ],
        },
      ]}
    />
  );
}
