import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';

export default function AcceptableUsePage() {
  return (
    <DocumentPageLayout
      category="Compliance"
      title="Acceptable Use Policy"
      subtitle="Operational boundaries and anti-abuse rules protecting the integrity of 180 Traffic Director’s global edge network."
      sections={[
        {
          heading: '1. Permitted Commercial Use',
          body: [
            '180 Traffic Director is engineered for legitimate performance marketing, affiliate attribution, click-fraud mitigation, A/B traffic splitting, and authorized ad-spend protection.',
          ],
        },
        {
          heading: '2. Strictly Prohibited Activities',
          body: [
            'Operators may not route traffic toward malware, ransomware, phishing kits, credential-stealing clones, unauthorized crypto-drainers, child exploitation material, or illegal goods and services.',
            'Using our Reverse Proxy or SSRF-protected endpoints to probe internal networks, cloud metadata endpoints, or launch denial-of-service attacks is strictly forbidden.',
          ],
        },
        {
          heading: '3. Enforcement & Abuse Reporting',
          body: [
            'We enforce automated SSRF blocking, rate limiting, and abuse monitoring across all edge gateways. Verified abuse reports sent to simplicion.com@gmail.com are investigated promptly and may result in immediate link suspension.',
          ],
        },
      ]}
    />
  );
}
