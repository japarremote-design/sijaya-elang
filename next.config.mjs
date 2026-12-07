/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ['exceljs', '@xmldom/xmldom', 'jszip'],
};
export default nextConfig;
