/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  basePath: '/astro-acharya-website-',
  assetPrefix: '/astro-acharya-website-',
  trailingSlash: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
