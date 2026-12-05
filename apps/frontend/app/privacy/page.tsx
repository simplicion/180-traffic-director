import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';

export default function PrivacyPage() {
  return (
    <DocumentPageLayout
      category="Policies"
      title="Privacy Policy"
      subtitle="How SIMPLICION PRIVATE LIMITED collects, processes, protects, and retains account and edge telemetry data."
      sections={[
        {
          heading: '1. Account & Billing Information',
          body: [
            'When you register via 180 Identity or subscribe through 180 Pay, we collect your name, email address, account identifiers, and subscription billing metadata required to provision your workspace and enforce tier quotas.',
            'Payment card and UPI credentials are processed directly by 180 Pay; 180 Traffic Director does not store raw payment instrument numbers.',
          ],
        },
        {
          heading: '2. Edge Routing & Forensic Telemetry',
          body: [
            'When visitors interact with a Customer Smart Link, our edge nodes process request metadata including IP address, autonomous system number (ASN), ISP, user-agent, referrer domain, click IDs (fbclid, gclid, ttclid), UTM parameters, and client hardware signals.',
            'This telemetry is isolated strictly per Customer userId and used solely to execute the Customer’s routing rules, bot protection, fraud scoring, and conversion attribution.',
          ],
        },
        {
          heading: '3. Data Sharing & Server-Side CAPI',
          body: [
            'We never sell or rent Customer or visitor telemetry data. Server-side conversion events (such as Meta CAPI) are transmitted only to the ad-platform pixel endpoints explicitly configured and authorized by the Customer.',
          ],
        },
        {
          heading: '4. Data Retention & User Rights',
          body: [
            'Customers may export click logs via CSV, delete Smart Links and associated telemetry, or request full account erasure by contacting simplicion.com@gmail.com.',
          ],
        },
      ]}
    />
  );
}
