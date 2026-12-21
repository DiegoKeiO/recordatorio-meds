// Punto de entrada único para las alarmas: elige la implementación según la plataforma.
//  - Android: react-native-notify-kit → alarma real (suena en bucle con la app cerrada).
//  - iOS: expo-notifications → notificación + pantalla de alarma al abrir la app.
import { Platform } from 'react-native';
import * as android from './android';
import * as ios from './ios';

export type { DatosAlarma, ProblemaPermiso } from './comun';

const impl = Platform.OS === 'android' ? android : ios;
const esWeb = Platform.OS === 'web';

export const esAndroid = Platform.OS === 'android';

export const configurarNotificaciones = () => (esWeb ? Promise.resolve(true) : impl.configurar());
export const reprogramarAlarmas = () => (esWeb ? Promise.resolve(0) : impl.reprogramar());
export const alarmaDePrueba = (segundos = 10, medicamentoIds: number[] = []) => impl.prueba(segundos, medicamentoIds);
export const aplicarAjustesAlarma = () => (esWeb ? Promise.resolve() : impl.aplicarAjustes());
export const aceptarAlarma = impl.aceptar;
export const posponerAlarma = impl.posponer;
export const detenerAlarma = impl.detener;
export const escucharAlarmas = (abrir: Parameters<typeof impl.escuchar>[0]) => (esWeb ? () => {} : impl.escuchar(abrir));
export const revisarPermisos = () => (esWeb ? Promise.resolve([]) : impl.revisarPermisos());
