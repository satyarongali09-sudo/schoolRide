/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@schoolride/types', '@schoolride/validators'],
};

export default nextConfig;
