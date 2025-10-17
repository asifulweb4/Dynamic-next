import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    domains: ['lh3.googleusercontent.com'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/**',
      },
    ],
    // Only disable optimization in production builds
    unoptimized: process.env.NODE_ENV === 'production',
  },
  // Only use static export for production builds
  ...(process.env.NODE_ENV === 'production' && {
    output: 'export', // Static export for Firebase Hosting
    trailingSlash: true, // Ensures proper routing for static export
  }),
};

export default nextConfig;
