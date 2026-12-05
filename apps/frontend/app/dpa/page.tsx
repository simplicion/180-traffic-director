import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';

export default function DpaPage() {
  return (
    <DocumentPageLayout
      category="Compliance"
      title="Data Processing Addendum (DPA)"
      subtitle="GDPR and international data-protection commitments governing Customer-controlled traffic telemetry processed by SIMPLICION PRIVATE LIMITED."
      sections={[
        {
          heading: '1. Roles of the Parties',
          body: [
            'With respect to visitor click and conversion telemetry collected via Smart Links, the Customer acts as the Data Controller and SIMPLICION PRIVATE LIMITED acts as the Data Processor operating strictly under Customer configuration and instructions.',
          ],
        },
        {
          heading: '2. Purpose & Scope of Processing',
          body: [
            'Processing is limited to real-time conditional traffic evaluation, bot/fraud mitigation, analytics aggregation, and Customer-authorized server-side conversion API (CAPI) dispatches.',
          ],
        },
        {
          heading: '3. Technical & Organizational Measures',
          body: [
            'We maintain encrypted transport (HTTPS), strict userId tenant scoping, parameterized SQL/ORM queries, automated CAPI token health sweeps, and SHA-256 hashing of PII fields prior to ad-network CAPI transmission.',
          ],
        },
        {
          heading: '4. Subprocessors & Deletion Requests',
          body: [
            'Infrastructure subprocessors are limited to cloud compute, managed PostgreSQL, and DNS/SSL edge providers. Customers may request data export or deletion at any time via simplicion.com@gmail.com.',
          ],
        },
      ]}
    />
  );
}
