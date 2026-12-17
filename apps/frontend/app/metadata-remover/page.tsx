import type { Metadata } from 'next';
import CreativeSanitizerClient from './CreativeSanitizerClient';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: 'Free Ad Creative Metadata Remover (EXIF, XMP, C2PA & Video) | 180 Traffic Director',
  description:
    'Strip EXIF, XMP, IPTC, GPS, Adobe history, PNG prompts, and C2PA Content Credentials from image and video ad creatives with Auto & Manual pixel/grain controls.',
  keywords: [
    'metadata remover',
    'ad creative metadata remover',
    'strip exif metadata',
    'remove c2pa content credentials',
    'video metadata remover',
    'clean image metadata online',
    'remove xmp iptc creative',
  ],
  alternates: {
    canonical: `${BASE_URL}/metadata-remover`,
  },
  openGraph: {
    title: 'Free Ad Creative Metadata Remover & Media Sanitizer | 180 Traffic Director',
    description:
      'Zero-upload browser image sanitizer and bitexact FFmpeg MP4 cleaner with Auto & Manual creative variant controls.',
    url: `${BASE_URL}/metadata-remover`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Ad Creative Metadata Remover | 180 Traffic Director',
    description:
      'Remove EXIF, GPS, XMP, IPTC, and C2PA manifests from image and video ad creatives cleanly.',
  },
};

const JSON_LD_APP = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: '180 Traffic Director Ad Creative Metadata Remover',
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Web',
  url: `${BASE_URL}/metadata-remover`,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  description:
    'Privacy-first EXIF, XMP, IPTC, C2PA, and MP4/MOV container metadata remover and pixel/video sanitizer for ad creatives.',
};

const JSON_LD_FAQ = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What metadata is removed from images and videos?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Images are re-encoded from raw pixel buffers to discard JPEG APP1/APP11/APP13, EXIF GPS tags, Adobe XMP edit history, IPTC author blocks, PNG text/prompt chunks, and C2PA JUMBF manifests. Videos strip moov/udta/meta atoms, QuickTime GPS, creation timestamps, chapter markers, and encoder signatures.',
      },
    },
    {
      '@type': 'Question',
      name: 'Does stripping metadata alone alter visual perceptual hashes?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Stripping container headers changes the cryptographic SHA-256 hash immediately, while visual perceptual hashes (dHash, pHash, PDQ, TMK) depend on pixel and frame data. Auto and Manual modes let you apply subtle crop/pixel-shift, micro-rotation, film grain, sharpness, and re-encoding.',
      },
    },
  ],
};

export default function MetadataRemoverPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_APP) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_FAQ) }}
      />
      <CreativeSanitizerClient />
    </>
  );
}
