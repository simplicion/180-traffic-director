import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '180 Traffic Director',
    short_name: '180 TD',
    description:
      'Edge traffic protection, HTTP 200 reverse proxy routing, Server-Side Meta CAPI attribution, 180 Forms, and free marketing tools.',
    start_url: '/',
    display: 'standalone',
    background_color: '#090a0f',
    theme_color: '#0060FD',
    icons: [
      {
        src: '/traffic-director-icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
