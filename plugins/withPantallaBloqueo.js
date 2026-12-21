// Plugin de Expo: permite que la pantalla de alarma se muestre encima de la
// pantalla de bloqueo y encienda la pantalla (como la app Reloj).
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = function withPantallaBloqueo(config) {
  return withAndroidManifest(config, (cfg) => {
    const actividad = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    actividad.$['android:showWhenLocked'] = 'true';
    actividad.$['android:turnScreenOn'] = 'true';
    return cfg;
  });
};
