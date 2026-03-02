
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: {
    // Snoowrap lacks proper type declarations; ignore for build
    ignoreBuildErrors: true,
  },
  // Ensure server-side only modules are not bundled for client
  serverExternalPackages: ['snoowrap', 'request-promise', 'request', 'cls-bluebird'],
};

module.exports = nextConfig;
