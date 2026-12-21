// Alarmas reales en Android con react-native-notify-kit (fork mantenido de Notifee).
//
// - Se programan con AlarmManager.setAlarmClock (el mismo mecanismo que la app Reloj),
//   así que suenan con la app cerrada, el teléfono bloqueado o en reposo.
// - El sonido se repite en bucle (loopSound) hasta que el usuario pulsa "Aceptar"
//   o hasta que pasan 60 s (timeoutAfter).
// - Con el teléfono bloqueado se abre la pantalla de alarma a pantalla completa.
import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  AuthorizationStatus,
  EventType,
  TriggerType,
  type Event,
  type Notification,
} from 'react-native-notify-kit';
import { AppState, Linking } from 'react-native';
import { listarMedicamentos, obtenerMedicamento, registrarToma } from '../data/db';
import {
  ALARMA_DURACION_MS,
  cuerpoAlarma,
  leerDatos,
  POSPONER_MIN,
  tituloAlarma,
  tomasAProgramar,
  type DatosAlarma,
  type ProblemaPermiso,
} from './comun';

// Si cambias el sonido o la importancia, cambia también el id: Android no
// permite modificar un canal ya creado.
export const CANAL = 'alarma-medicamentos-v2';
const PREFIJO_TOMA = 'toma-';
const PREFIJO_POSPUESTA = 'pospuesta-';
const DIAS_VENTANA = 14;
const LIMITE = 150; // Android admite ~500 alarmas por app; dejamos margen.

async function crearCanal() {
  await notifee.createChannel({
    id: CANAL,
    name: 'Alarmas de medicamentos',
    description: 'Suena a la hora de cada toma, aunque la app esté cerrada',
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    sound: 'alarma', // assets/sounds/alarma.wav (copiado a res/raw por el plugin de expo-notifications)
    vibration: true,
    vibrationPattern: [400, 600, 400, 600],
    bypassDnd: true,
  });
}

export async function configurar(): Promise<boolean> {
  await crearCanal();
  const s = await notifee.requestPermission();
  return s.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

function notificacion(
  id: string,
  datos: { medicamentoId: number; fecha: string; hora: string; prueba?: boolean },
  titulo: string,
  cuerpo: string,
  color?: string,
): Notification {
  return {
    id,
    title: titulo,
    body: cuerpo,
    data: {
      tipo: 'alarma',
      medicamentoId: String(datos.medicamentoId),
      fecha: datos.fecha,
      hora: datos.hora,
      prueba: datos.prueba ? '1' : '0',
    },
    android: {
      channelId: CANAL,
      category: AndroidCategory.ALARM,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      color,
      loopSound: true, // el sonido se repite hasta que se cancele la notificación
      ongoing: true, // no se puede descartar deslizando
      autoCancel: false,
      timeoutAfter: ALARMA_DURACION_MS, // se detiene sola
      lightUpScreen: true,
      showTimestamp: true,
      pressAction: { id: 'default', launchActivity: 'default' },
      fullScreenAction: { id: 'default', launchActivity: 'default' },
      actions: [
        { title: '✅ Aceptar · ya la tomé', pressAction: { id: 'aceptar' } },
        { title: `Posponer ${POSPONER_MIN} min`, pressAction: { id: 'posponer' } },
      ],
    },
  };
}

let enCurso: Promise<number> | null = null;

/** Cancela las alarmas futuras y vuelve a programarlas (no toca las pospuestas ni la que esté sonando). */
export function reprogramar(): Promise<number> {
  const anterior = enCurso ?? Promise.resolve(0);
  enCurso = anterior.catch(() => 0).then(async () => {
    await crearCanal();
    const ids = await notifee.getTriggerNotificationIds();
    const viejas = ids.filter((id) => id.startsWith(PREFIJO_TOMA));
    if (viejas.length) await notifee.cancelTriggerNotifications(viejas);

    const meds = await listarMedicamentos();
    const tomas = await tomasAProgramar(meds, DIAS_VENTANA, LIMITE);
    for (const t of tomas) {
      const m = t.medicamento;
      await notifee.createTriggerNotification(
        notificacion(`${PREFIJO_TOMA}${m.id}-${t.fecha}-${t.hora}`, { medicamentoId: m.id, fecha: t.fecha, hora: t.hora }, tituloAlarma(t.hora), cuerpoAlarma(m), m.color),
        { type: TriggerType.TIMESTAMP, timestamp: t.cuando.getTime(), alarmManager: { type: AlarmType.SET_ALARM_CLOCK } },
      );
    }
    return tomas.length;
  });
  return enCurso;
}

async function programarEn(ms: number, id: string, datos: DatosAlarma, titulo: string) {
  const med = datos.medicamentoId ? await obtenerMedicamento(datos.medicamentoId) : null;
  const cuerpo = med ? cuerpoAlarma(med) : 'Si escuchas esto, las alarmas funcionan correctamente.';
  await notifee.createTriggerNotification(notificacion(id, datos, titulo, cuerpo, med?.color), {
    type: TriggerType.TIMESTAMP,
    timestamp: Date.now() + ms,
    alarmManager: { type: AlarmType.SET_ALARM_CLOCK },
  });
}

export async function prueba(segundos: number, medicamentoId?: number) {
  const ahora = new Date();
  const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  await programarEn(segundos * 1000, `prueba-${Date.now()}`, { medicamentoId: medicamentoId ?? 0, fecha: '', hora, prueba: true }, '🔔 Alarma de prueba');
}

export async function detener(notifId?: string) {
  if (notifId) await notifee.cancelNotification(notifId);
  else await notifee.cancelDisplayedNotifications();
}

export async function posponer(datos: DatosAlarma) {
  await detener(datos.notifId);
  await programarEn(POSPONER_MIN * 60_000, `${PREFIJO_POSPUESTA}${Date.now()}`, datos, `⏰ Recordatorio pospuesto · ${datos.hora}`);
}

export async function aceptar(datos: DatosAlarma) {
  await detener(datos.notifId);
  if (!datos.prueba && datos.medicamentoId && datos.fecha) await registrarToma(datos.medicamentoId, datos.fecha, datos.hora);
}

/** Maneja los botones de la notificación. Se usa tanto con la app abierta como cerrada. */
export async function manejarEvento({ type, detail }: Event): Promise<DatosAlarma | null> {
  const n = detail.notification;
  const datos = leerDatos(n?.data as Record<string, unknown> | undefined, n?.id);
  if (!datos) return null;
  if (type === EventType.ACTION_PRESS) {
    if (detail.pressAction?.id === 'aceptar') await aceptar(datos);
    else if (detail.pressAction?.id === 'posponer') await posponer(datos);
    return null;
  }
  if (type === EventType.DELIVERED || type === EventType.PRESS) return datos;
  return null;
}

/** Alarma que esté sonando ahora mismo (p. ej. si la app se abrió desde la pantalla completa). */
async function alarmaSonando(): Promise<DatosAlarma | null> {
  const mostradas = await notifee.getDisplayedNotifications();
  for (const d of mostradas) {
    const n = d.notification;
    if ((n.data as Record<string, unknown> | undefined)?.tipo !== 'alarma') continue;
    const datos = leerDatos(n.data as Record<string, unknown>, n.id ?? d.id);
    if (datos) return datos;
  }
  return null;
}

/** Llama a `abrir` cuando hay que mostrar la pantalla de alarma. Devuelve la función para dejar de escuchar. */
export function escuchar(abrir: (d: DatosAlarma) => void): () => void {
  const off = notifee.onForegroundEvent(async (e) => {
    const d = await manejarEvento(e);
    if (d) abrir(d);
  });
  const revisar = () =>
    alarmaSonando()
      .then((d) => d && abrir(d))
      .catch(() => {});
  notifee
    .getInitialNotification()
    .then((ini) => {
      if (!ini) return revisar();
      const d = leerDatos(ini.notification.data as Record<string, unknown> | undefined, ini.notification.id);
      if (d && ini.pressAction.id === 'aceptar') return aceptar(d);
      if (d && ini.pressAction.id === 'posponer') return posponer(d);
      if (d) abrir(d);
    })
    .catch(() => {});
  const sub = AppState.addEventListener('change', (s) => s === 'active' && revisar());
  return () => {
    off();
    sub.remove();
  };
}

/** Lista de ajustes que faltan para que la alarma suene con la app cerrada. */
export async function revisarPermisos(): Promise<ProblemaPermiso[]> {
  const problemas: ProblemaPermiso[] = [];
  const s = await notifee.getNotificationSettings();
  if (s.authorizationStatus < AuthorizationStatus.AUTHORIZED) {
    problemas.push({
      id: 'notificaciones',
      titulo: 'Notificaciones desactivadas',
      texto: 'Sin este permiso la alarma no puede sonar.',
      corregir: () => notifee.openNotificationSettings(),
    });
  }
  if (s.android.alarm === AndroidNotificationSetting.DISABLED) {
    problemas.push({
      id: 'alarmas',
      titulo: 'Alarmas exactas desactivadas',
      texto: 'Permite "Alarmas y recordatorios" para que suene a la hora exacta.',
      corregir: () => notifee.openAlarmPermissionSettings(),
    });
  }
  if (s.android.fullScreenIntent === AndroidNotificationSetting.DISABLED) {
    problemas.push({
      id: 'pantalla-completa',
      titulo: 'Pantalla completa desactivada',
      texto: 'Permite las notificaciones a pantalla completa para ver la alarma con el teléfono bloqueado.',
      corregir: async () => {
        try {
          await Linking.sendIntent('android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT');
        } catch {
          await Linking.openSettings();
        }
      },
    });
  }
  if (await notifee.isBatteryOptimizationEnabled()) {
    problemas.push({
      id: 'bateria',
      titulo: 'Ahorro de batería activo',
      texto: 'Algunos teléfonos (Xiaomi, Samsung, Huawei…) bloquean alarmas de apps optimizadas. Quita la optimización para esta app.',
      corregir: () => notifee.openBatteryOptimizationSettings(),
    });
  }
  return problemas;
}
