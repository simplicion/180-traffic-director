const path = require('path');

const isExport = process.env.NEXT_EXPORT === 'true' || process.env.CF_PAGES === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(isExport ? { output: 'export', images: { unoptimized: true } } : {}),
  transpilePackages: ['@workspace/ui'],
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    optimizePackageImports: ['lucide-react', '@workspace/ui', 'react-hot-toast', 'framer-motion'],
  },
  ...(!isExport
    ? {
        async rewrites() {
          const backendUrl = (
            process.env.BACKEND_INTERNAL_URL ||
            process.env.NEXT_PUBLIC_API_URL ||
            process.env.NEXT_PUBLIC_BACKEND_URL ||
            ''
          ).replace(/\/+$/, '');
          if (!backendUrl) return [];
          return [
            {
              source: '/api/v1/admin/:path*',
              destination: `${backendUrl}/api/v1/admin/:path*`,
            },
          ];
        },
      }
    : {}),
  outputFileTracingRoot: path.join(__dirname, '../../'),
};

module.exports = nextConfig;
