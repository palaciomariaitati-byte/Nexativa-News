import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  cacheOnFrontEndNav: false,
  aggressiveFrontEndNavCaching: false,
  reloadOnOnline: true,
  workboxOptions: {
    disableDevLogs: true,
    ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /_rsc/],
  },
});

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.219', 'localhost:9025'],
  turbopack: {},
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "xeheuscrttrbfnojwwqt.supabase.co",
      }
    ],
  },
  async redirects() {
    return [
      {
        source: '/noraitu',
        destination: '/market',
        permanent: true,
      },
      {
        source: '/noraitu/:path*',
        destination: '/market',
        permanent: true,
      },
      {
        source: '/setting/admin',
        destination: '/admin/settings',
        permanent: true,
      },
      {
        source: '/inmuebles',
        destination: '/guia/inmuebles',
        permanent: true,
      },
      {
        source: '/guia-comercial',
        destination: '/guia',
        permanent: true,
      },
    ];
  },
};

export default withPWA(nextConfig);
