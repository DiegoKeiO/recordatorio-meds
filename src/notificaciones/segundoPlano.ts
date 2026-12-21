// Se ejecuta al cargar la app, incluso cuando Android la arranca "sin pantalla"
// para atender un botón de la notificación (Aceptar / Posponer) con la app cerrada.
import { Platform } from 'react-native';
import notifee from 'react-native-notify-kit';
import { manejarEvento } from './android';

if (Platform.OS === 'android') {
  notifee.onBackgroundEvent(async (evento) => {
    try {
      await manejarEvento(evento);
    } catch (e) {
      console.error('Error al manejar la alarma en segundo plano', e);
    }
  });
}
