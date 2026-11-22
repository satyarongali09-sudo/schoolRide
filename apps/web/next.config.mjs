/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@schoolride/types', '@schoolride/validators'],
  async redirects() {
    return [
      {
        source: '/students',
        destination: '/institution/students',
        permanent: false,
      },
      {
        source: '/students/import',
        destination: '/institution/students/import',
        permanent: false,
      },
      {
        source: '/fleet',
        destination: '/institution/fleet',
        permanent: false,
      },
      {
        source: '/drivers',
        destination: '/institution/drivers',
        permanent: false,
      },
      {
        source: '/routes',
        destination: '/institution/routes',
        permanent: false,
      },
      {
        source: '/routes/assign',
        destination: '/institution/routes/assign',
        permanent: false,
      },
      {
        source: '/institution',
        destination: '/institution/dashboard',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
