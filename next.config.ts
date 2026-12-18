import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Enable image optimization
  images: {
    remotePatterns: [],
  },
  turbopack: {
    rules: {
      '*.svg': {
        condition: {
          not: { query: /[?&]url(?:&|$)/ },
        },
        loaders: ['@svgr/webpack'],
        as: '*.js',
      },
    },
  },
};

export default nextConfig;
