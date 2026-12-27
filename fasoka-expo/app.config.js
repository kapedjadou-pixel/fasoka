// Complète app.json (qui garde l'identifiant du projet et l'adresse des mises à jour)
const fs = require('fs');

module.exports = ({ config }) => ({
  ...config,
  version: '1.2.0',
  runtimeVersion: { policy: 'appVersion' }, // les anciens APK ne reçoivent pas ce nouveau code
  splash: { ...config.splash, backgroundColor: '#F5F1E9' },
  plugins: [...(config.plugins || []), ['expo-notifications', { color: '#0E2A6E' }],
    ['expo-location', { locationWhenInUsePermission: 'FASOKA utilise votre position pour la livraison.' }]],
  android: {
    ...config.android,
    versionCode: 3,
    // Installation des mises à jour (à retirer avant une publication sur le Play Store)
    permissions: [...(config.android?.permissions || []), 'REQUEST_INSTALL_PACKAGES'],
    adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: '#0E2A6E' },
    ...(fs.existsSync('./google-services.json') ? { googleServicesFile: './google-services.json' } : {}),
  },
});
