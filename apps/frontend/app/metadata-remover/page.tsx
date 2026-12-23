import type { Metadata } from 'next';
import CreativeSanitizerClient from './CreativeSanitizerClient';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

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
    canonical: `${SITE_URL}/metadata-remover`,
  },
  openGraph: {
    title: 'Free Ad Creative Metadata Remover & Media Sanitizer | 180 Traffic Director',
    description:
      'Zero-upload browser image sanitizer and bitexact FFmpeg MP4 cleaner with Auto & Manual creative variant controls.',
    url: `${SITE_URL}/metadata-remover`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Ad Creative Metadata Remover | 180 Traffic Director',
    description:
      'Remove EXIF, GPS, XMP, IPTC, and C2PA manifests from image and video ad creatives cleanly.',
  },
};

const SANITIZER_GRAPH_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: '180 Traffic Director Ad Creative Metadata Remover',
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Web',
      url: `${SITE_URL}/metadata-remover`,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      description:
        'Privacy-first EXIF, XMP, IPTC, C2PA, and MP4/MOV container metadata remover and pixel/video sanitizer for ad creatives.',
    },
    buildBreadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Free Metadata Remover', path: '/metadata-remover' },
    ]),
  ],
};

export default function MetadataRemoverPage() {
  return (
    <>
      <StructuredData data={SANITIZER_GRAPH_JSON_LD} />
      <CreativeSanitizerClient />
    </>
  );
}
