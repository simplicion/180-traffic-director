import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';

export default function TermsPage() {
  return (
    <DocumentPageLayout
      category="Legal"
      title="Terms & Conditions"
      subtitle="Terms governing access to and use of the 180 Traffic Director edge routing, telemetry, and campaign management platform."
      sections={[
        {
          heading: '1. Agreement & Contracting Entity',
          body: [
            'These Terms & Conditions ("Terms") form a binding agreement between you ("Customer" or "Operator") and SIMPLICION PRIVATE LIMITED (CIN: U62099DL2026PTC469027), with registered office at DPT 808B, F-79 & 80, DLF Prime Tower, Okhla Industrial Area Phase-I, New Delhi - 110020, India.',
            'By accessing 180trafficdirector.pro, provisioning Smart Links, or integrating our edge APIs and tags, you agree to be bound by these Terms.',
          ],
        },
        {
          heading: '2. Platform Services & Account Responsibility',
          body: [
            '180 Traffic Director provides conditional traffic routing, telemetry analytics, bot filtering, custom domain CNAME routing, In-Place Reverse Proxy streaming, and server-side conversion dispatching.',
            'You are solely responsible for all destination URLs, safe pages, ad creatives, pixels, and configurations deployed under your account, and for maintaining the confidentiality of your credentials and API tokens.',
          ],
        },
        {
          heading: '3. Subscriptions, Quotas & Billing',
          body: [
            'New accounts receive a 7-day free trial limited to 1 Smart Link, 1 Form, 1 Website, and 1 Creative Cloaking Frame. Paid tiers—Starter Edge ($24/mo for 1 each), Pro Armor ($35/mo for 3 each), Enterprise Sovereign ($119/mo for 11 each), and Lifetime Sovereign ($1,199 one-time for 33 each)—are processed through 180 Pay in your local currency.',
            'If a subscription expires or is canceled, active conditional routing automatically pauses and falls back to your configured safe page until restored.',
          ],
        },
        {
          heading: '4. Compliance & Prohibited Conduct',
          body: [
            'You agree not to use the platform for malware distribution, phishing, credential harvesting, deceptive financial fraud, or any unlawful activity prohibited under applicable law or our Acceptable Use Policy.',
            'SIMPLICION PRIVATE LIMITED reserves the right to suspend or terminate accounts that violate these Terms or pose security risks to the edge network.',
          ],
        },
        {
          heading: '5. Limitation of Liability & Governing Law',
          body: [
            'To the maximum extent permitted by law, SIMPLICION PRIVATE LIMITED shall not be liable for indirect, incidental, consequential, or lost-profit damages arising from third-party ad network policy decisions or upstream hosting outages.',
            'These Terms are governed by the laws of India, with exclusive jurisdiction vested in the competent courts of New Delhi, India.',
          ],
        },
      ]}
    />
  );
}
