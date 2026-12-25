const { i18n } = require('./next-i18next.config.js');
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

module.exports = withBundleAnalyzer({
  reactStrictMode: false,
  async redirects() {
    return [
      { source: '/welcome', destination: '/', permanent: true },
      { source: '/features', destination: '/', permanent: false },
      { source: '/about', destination: '/#about', permanent: false },
    ];
  },
  i18n,
});
