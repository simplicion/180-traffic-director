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
            'Paid subscription plans—Starter Edge, Pro Armor, Enterprise Sovereign, and Lifetime Sovereign—unlock Smart Links, 180 Forms, Websites, Creative Cloaking, reverse proxying, and pixel CAPI dispatching immediately upon checkout completion.',
          ],
        },
        {
          heading: '2. Subscription Tiers & Cancellation',
          body: [
            'Paid monthly plans—Starter Edge ($24/mo for 1 each), Pro Armor ($35/mo for 3 each), and Enterprise Sovereign ($119/mo for 11 each)—renew monthly, while Lifetime Sovereign ($1,199 one-time for 33 each) grants permanent access with no recurring billing. You may cancel or manage auto-renewal anytime through the 180 Pay Subscription Manager.',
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
