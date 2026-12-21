import React from 'react';
import { DocumentPageLayout } from '@/components/layout/DocumentPageLayout';

export default function RefundPolicyPage() {
  return (
    <DocumentPageLayout
      category="Compliance"
      title="Billing, Subscriptions & Refund Policy"
      subtitle="Clear terms for paid plans, monthly upgrades, lifetime licenses, cancellations, and refund eligibility via 180 Pay."
      sections={[
        {
          heading: '1. Account Activation & Plans',
          body: [
            'The All-in-One Sovereign subscription ($35/mo, auto-converted to INR/local currency) unlocks 11 Smart Links, 11 180 Forms, 11 Websites, 11 Creative Cloaking frames, reverse proxying, forensic analytics, and all server-side CAPI dispatching immediately upon checkout completion.',
          ],
        },
        {
          heading: '2. Subscription Tiers & Cancellation',
          body: [
            'The unified All-in-One Sovereign plan ($35/mo, all modules and server-side tracking included) renews monthly. You may cancel or manage auto-renewal anytime through the 180 Pay Subscription Manager.',
            'Upon cancellation, your active quota remains available until the end of the current billing period.',
          ],
        },
        {
          heading: '3. Refund Eligibility',
          body: [
            'Duplicate charges or verified billing errors are refunded 100% upon review. For billing inquiries or refund requests within 7 days of an unintended renewal, contact simplicion.com@gmail.com with your 180 Pay transaction ID.',
          ],
        },
      ]}
    />
  );
}
