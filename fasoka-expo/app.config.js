// Complète app.json (qui garde l'identifiant du projet et l'adresse des mises à jour)
const fs = require('fs');

module.exports = ({ config }) => ({
  ...config,
  version: '1.1.0',
  runtimeVersion: { policy: 'appVersion' }, // les anciens APK ne reçoivent pas ce nouveau code
  splash: { ...config.splash, backgroundColor: '#F5F1E9' },
  plugins: [...(config.plugins || []), ['expo-notifications', { color: '#0E2A6E' }]],
  android: {
    ...config.android,
    adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: '#0E2A6E' },
    ...(fs.existsSync('./google-services.json') ? { googleServicesFile: './google-services.json' } : {}),
  },
});
