/** @type {import('next').NextConfig} */
export default { output: 'export', trailingSlash: true, images: { unoptimized: true }, reactStrictMode: false, devIndicators: false, turbopack: { root: import.meta.dirname } };
