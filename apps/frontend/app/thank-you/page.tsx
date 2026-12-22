import type { Metadata } from 'next';
import CourseThankYouClient from '../courses/thank-you/CourseThankYouClient';

export const metadata: Metadata = {
  title: 'Thank You — Enrollment Confirmed | 180 Advertising Masterclass',
  description:
    'Your payment and enrollment in the 6-Hour English & Hindi 180 Advertising & Growth Masterclass are confirmed.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ThankYouPage() {
  return <CourseThankYouClient />;
}
