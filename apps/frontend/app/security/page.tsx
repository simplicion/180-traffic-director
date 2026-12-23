import type { Metadata } from 'next';
import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Security, Encryption & Tenant Isolation | 180 Traffic Director',
  description:
    'Multi-tenant userId isolation, AES-256-GCM encrypted Meta CAPI secrets, HMAC-SHA256 sticky cookies, SSRF protection, and TLS transport across 180 Traffic Director.',
  alternates: { canonical: `${SITE_URL}/security` },
};

export default function SecurityPage() {
  return (
    <DocumentPageLayout
      category="Architecture & Trust"
      title="Security, Encryption & Isolation"
      subtitle="Defense-in-depth engineering across multi-tenant data isolation, TLS transport, SSRF prevention, and cryptographic verification."
      sections={[
        {
          heading: '1. Strict Multi-Tenant User Isolation (userId)',
          body: [
            'Every Smart Link, routing rule, threat list, pixel configuration, and traffic log is strictly scoped by authenticated userId at the service and database query layers. Unauthenticated management API requests are rejected with HTTP 401/403.',
          ],
        },
        {
          heading: '2. Zero-Hardcoded-Secrets & Cryptographic Integrity',
          body: [
            'JWT signing keys, database credentials, and Meta CAPI access tokens are never hardcoded in source control and are injected strictly through environment configuration.',
            'Sticky edge routing tokens (__td_route) are signed with HMAC-SHA256 and verified using constant-time timingSafeEqual comparisons. 180 Pay webhooks are verified with HMAC signatures.',
          ],
        },
        {
          heading: '3. SSRF Prevention & Proxy Sandboxing',
          body: [
            'Before fetching any destination URL or subresource, ReverseProxyService.isSafeUrl validates protocol schemes and blocks localhost, loopback, link-local, and private RFC-1918 IP ranges.',
          ],
        },
        {
          heading: '4. Transport Encryption & Vulnerability Reporting',
          body: [
            'All management APIs, custom CNAME edge endpoints, and server-side CAPI dispatches operate over TLS 1.2/1.3 HTTPS. Report security disclosures directly to simplicion.com@gmail.com.',
          ],
        },
      ]}
    />
  );
}
