import type { Metadata } from 'next';
import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Contact & Enterprise Support | 180 Traffic Director',
  description:
    'Contact SIMPLICION PRIVATE LIMITED for 180 Traffic Director technical integration, Meta CAPI onboarding, Growth Services, or Masterclass support.',
  alternates: { canonical: `${SITE_URL}/contact` },
};

export default function ContactPage() {
  return (
    <DocumentPageLayout
      category="Company"
      title="Contact & Enterprise Support"
      subtitle="Reach SIMPLICION PRIVATE LIMITED for technical integration support, enterprise onboarding, billing, or compliance inquiries."
      sections={[
        {
          heading: 'Business & Support Channels',
          body: [
            'Email: simplicion.com@gmail.com',
            'Support Phone / WhatsApp: +91 6205170591 · +91 9540136589',
            'Support hours: Monday through Saturday, 10:00 AM – 7:00 PM IST.',
          ],
        },
        {
          heading: 'Registered Corporate Office',
          body: [
            'SIMPLICION PRIVATE LIMITED (CIN: U62099DL2026PTC469027)',
            'DPT 808B, F-79 & 80, DLF Prime Tower, Okhla Industrial Area Phase-I, New Delhi, South Delhi - 110020, Delhi, India.',
          ],
        },
        {
          heading: 'Security & Legal Disclosures',
          body: [
            'For abuse reports, DMCA/legal notices, DPA execution requests, or responsible vulnerability disclosures, write directly to simplicion.com@gmail.com with relevant Smart Link URLs or timestamps.',
          ],
        },
      ]}
    />
  );
}
