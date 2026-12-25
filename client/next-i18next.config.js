/** @type {import('next-i18next').UserConfig} */
const path = require('path');
module.exports = {
  i18n: {
    locales: ['en', 'nl', 'de', 'es', 'zh', 'fr', 'pt', 'it', 'ja', 'sv', 'el'],
    defaultLocale: 'en',
  },
  fallbackLng: 'en',
  localePath: path.resolve('./public/locales')
};
