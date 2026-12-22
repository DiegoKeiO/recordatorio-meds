// Alarmas reales en Android con react-native-notify-kit (fork mantenido de Notifee).
//
// - Se programan con AlarmManager.setAlarmClock (el mismo mecanismo que la app Reloj),
//   así que suenan con la app cerrada, el teléfono bloqueado o en reposo.
// - El sonido se repite en bucle (loopSound) hasta que el usuario pulsa "Aceptar"
//   o hasta que pasa la duración elegida en Ajustes (timeoutAfter).
// - Los medicamentos que tocan a la misma hora suenan en UNA sola alarma.
import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidStyle,
  AndroidVisibility,
  AuthorizationStatus,
  EventType,
  TriggerType,
  type Event,
  type Notification,
} from 'react-native-notify-kit';
import { AppState, Linking } from 'react-native';
import { leerAjustes, listarMedicamentos, obtenerMedicamento, registrarToma } from '../data/db';
import type { Ajustes } from '../domain/ajustes';
import type { Medicamento } from '../domain/tipos';
import { cuerpoAlarma, gruposAProgramar, leerDatos, tituloAlarma, type DatosAlarma, type ProblemaPermiso } from './comun';

const PREFIJO_CANAL = 'alarma-';
const PREFIJO_TOMA = 'toma-';
const PREFIJO_POSPUESTA = 'pospuesta-';
const DIAS_VENTANA = 14;
const LIMITE = 150; // Android admite ~500 alarmas por app; dejamos margen.

// Android no permite cambiar el sonido ni la vibración de un canal ya creado,
// así que hay un canal por cada combinación de tono + vibración.
function idCanal(a: Ajustes) {
  return `${PREFIJO_CANAL}${a.tono}-${a.vibracion ? 'vib' : 'sinvib'}-v3`;
}

async function crearCanal(a: Ajustes): Promise<string> {
  const id = idCanal(a);
  await notifee.createChannel({
    id,
    name: 'Alarmas de medicamentos',
    description: 'Suena a la hora de cada toma, aunque la app esté cerrada',
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    sound: a.tono, // archivo de assets/sounds (copiado a res/raw por el plugin de expo-notifications)
    vibration: a.vibracion,
    vibrationPattern: a.vibracion ? [400, 600, 400, 600] : undefined,
    bypassDnd: true,
  });
  return id;
}

/** Borra los canales de configuraciones anteriores (para no dejar basura en Ajustes del sistema). */
async function limpiarCanales(actual: string) {
  const canales = await notifee.getChannels();
  for (const c of canales) {
    if ((c.id.startsWith(PREFIJO_CANAL) || c.id === 'alarma-medicamentos-v2') && c.id !== actual) {
      await notifee.deleteChannel(c.id);
    }
  }
}

export async function configurar(): Promise<boolean> {
  await crearCanal(await leerAjustes());
  const s = await notifee.requestPermission();
  return s.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

function notificacion(id: string, datos: DatosAlarma, meds: Medicamento[], titulo: string, canal: string, a: Ajustes): Notification {
  const cuerpo = meds.length ? cuerpoAlarma(meds) : 'Si escuchas esto, las alarmas funcionan correctamente.';
  return {
    id,
    title: titulo,
    body: cuerpo,
    data: {
      tipo: 'alarma',
      medicamentoIds: datos.medicamentoIds.join(','),
      fecha: datos.fecha,
      hora: datos.hora,
      prueba: datos.prueba ? '1' : '0',
    },
    android: {
      channelId: canal,
      category: AndroidCategory.ALARM,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      color: meds[0]?.color,
      style: { type: AndroidStyle.BIGTEXT, text: cuerpo }, // muestra todos los medicamentos
      // Foto del medicamento (solo se envía si existe: la librería rechaza el campo vacío)
      ...(meds.length === 1 && meds[0].foto ? { largeIcon: meds[0].foto } : {}),
      loopSound: true, // el sonido se repite hasta que se cancele la notificación
      ongoing: true, // no se puede descartar deslizando
      autoCancel: false,
      timeoutAfter: a.duracionSeg * 1000, // se detiene sola
      lightUpScreen: true,
      showTimestamp: true,
      pressAction: { id: 'default', launchActivity: 'default' },
      fullScreenAction: { id: 'default', launchActivity: 'default' },
      actions: [
        { title: meds.length > 1 ? '✅ Aceptar · ya las tomé' : '✅ Aceptar · ya la tomé', pressAction: { id: 'aceptar' } },
        { title: `Posponer ${a.posponerMin} min`, pressAction: { id: 'posponer' } },
      ],
    },
  };
}

let enCurso: Promise<number> | null = null;

/** Cancela las alarmas futuras y vuelve a programarlas (no toca las pospuestas ni la que esté sonando). */
export function reprogramar(): Promise<number> {
  const anterior = enCurso ?? Promise.resolve(0);
  enCurso = anterior.catch(() => 0).then(async () => {
    const a = await leerAjustes();
    const canal = await crearCanal(a);
    const ids = await notifee.getTriggerNotificationIds();
    const viejas = ids.filter((id) => id.startsWith(PREFIJO_TOMA));
    if (viejas.length) await notifee.cancelTriggerNotifications(viejas);

    const meds = await listarMedicamentos();
    const grupos = await gruposAProgramar(meds, DIAS_VENTANA, LIMITE);
    for (const g of grupos) {
      const datos: DatosAlarma = { medicamentoIds: g.medicamentos.map((m) => m.id), fecha: g.fecha, hora: g.hora };
      await notifee.createTriggerNotification(
        notificacion(`${PREFIJO_TOMA}${g.fecha}-${g.hora}`, datos, g.medicamentos, tituloAlarma(g.hora, g.medicamentos.length), canal, a),
        { type: TriggerType.TIMESTAMP, timestamp: g.cuando.getTime(), alarmManager: { type: AlarmType.SET_ALARM_CLOCK } },
      );
    }
    return grupos.length;
  });
  return enCurso;
}

/** Se llama al cambiar tono / vibración / duración / posponer en Ajustes. */
export async function aplicarAjustes() {
  await reprogramar();
  await limpiarCanales(idCanal(await leerAjustes()));
}

async function programarEn(ms: number, id: string, datos: DatosAlarma, titulo: string) {
  const a = await leerAjustes();
  const canal = await crearCanal(a);
  const meds = (await Promise.all(datos.medicamentoIds.map(obtenerMedicamento))).filter((m): m is Medicamento => !!m);
  await notifee.createTriggerNotification(notificacion(id, datos, meds, titulo, canal, a), {
    type: TriggerType.TIMESTAMP,
    timestamp: Date.now() + ms,
    alarmManager: { type: AlarmType.SET_ALARM_CLOCK },
  });
}

export async function prueba(segundos: number, medicamentoIds: number[] = []) {
  const ahora = new Date();
  const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  await programarEn(segundos * 1000, `prueba-${Date.now()}`, { medicamentoIds, fecha: '', hora, prueba: true }, '🔔 Alarma de prueba');
}

export async function detener(notifId?: string) {
  if (notifId) await notifee.cancelNotification(notifId);
  else await notifee.cancelDisplayedNotifications();
}

export async function posponer(datos: DatosAlarma) {
  await detener(datos.notifId);
  const { posponerMin } = await leerAjustes();
  await programarEn(posponerMin * 60_000, `${PREFIJO_POSPUESTA}${Date.now()}`, datos, `⏰ Recordatorio pospuesto · ${datos.hora}`);
}

export async function aceptar(datos: DatosAlarma) {
  await detener(datos.notifId);
  if (datos.prueba || !datos.fecha) return;
  for (const id of datos.medicamentoIds) await registrarToma(id, datos.fecha, datos.hora);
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

/** Lista de ajustes del sistema que faltan para que la alarma suene con la app cerrada. */
export async function revisarPermisos(): Promise<ProblemaPermiso[]> {
  const problemas: ProblemaPermiso[] = [];
  const s = await notifee.getNotificationSettings();
  if (s.authorizationStatus < AuthorizationStatus.AUTHORIZED) {
    problemas.push({
      id: 'notificaciones',
      titulo: 'Notificaciones',
      texto: 'Sin este permiso la alarma no puede sonar.',
      corregir: () => notifee.openNotificationSettings(),
    });
  }
  if (s.android.alarm === AndroidNotificationSetting.DISABLED) {
    problemas.push({
      id: 'alarmas',
      titulo: 'Alarmas exactas',
      texto: 'Permite "Alarmas y recordatorios" para que suene a la hora exacta.',
      corregir: () => notifee.openAlarmPermissionSettings(),
    });
  }
  if (s.android.fullScreenIntent === AndroidNotificationSetting.DISABLED) {
    problemas.push({
      id: 'pantalla-completa',
      titulo: 'Pantalla completa',
      texto: 'Permite mostrar la alarma a pantalla completa con el teléfono bloqueado.',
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
      titulo: 'Ahorro de batería',
      texto: 'Algunos teléfonos (Xiaomi, Samsung, Huawei…) bloquean alarmas de apps optimizadas.',
      corregir: () => notifee.openBatteryOptimizationSettings(),
    });
  }
  return problemas;
}

