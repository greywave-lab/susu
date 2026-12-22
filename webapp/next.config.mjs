import { apiRewrites, backendUrl } from './lib/api/backend-url.mjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // /api/* goes to the backend (Render on Vercel, localhost:4000 locally, or
  // BACKEND_URL). See lib/api/backend-url.mjs.
  async rewrites() {
    return apiRewrites(backendUrl());
  },
};

export default nextConfig;
