// Respaldo para iOS con expo-notifications: notificación normal + pantalla de alarma
// en la app. (iOS no permite que una app suene en bucle con la app cerrada salvo
// con AlarmKit en iOS 26+.)
import * as Notifications from 'expo-notifications';
import { listarMedicamentos, obtenerMedicamento, registrarToma } from '../data/db';
import { cuerpoAlarma, leerDatos, POSPONER_MIN, tituloAlarma, tomasAProgramar, type DatosAlarma, type ProblemaPermiso } from './comun';

const LIMITE = 60; // iOS admite 64 notificaciones pendientes
const DIAS_VENTANA = 7;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false, // la pantalla de alarma reproduce su propio sonido
    shouldSetBadge: false,
  }),
});

export async function configurar(): Promise<boolean> {
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  const r = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return r.granted;
}

let enCurso: Promise<number> | null = null;

export function reprogramar(): Promise<number> {
  const anterior = enCurso ?? Promise.resolve(0);
  enCurso = anterior.catch(() => 0).then(async () => {
    const pendientes = await Notifications.getAllScheduledNotificationsAsync();
    for (const p of pendientes) {
      if (String(p.identifier).startsWith('toma-')) await Notifications.cancelScheduledNotificationAsync(p.identifier);
    }
    const meds = await listarMedicamentos();
    const tomas = await tomasAProgramar(meds, DIAS_VENTANA, LIMITE);
    for (const t of tomas) {
      const m = t.medicamento;
      await Notifications.scheduleNotificationAsync({
        identifier: `toma-${m.id}-${t.fecha}-${t.hora}`,
        content: {
          title: tituloAlarma(t.hora),
          body: cuerpoAlarma(m),
          data: { tipo: 'alarma', medicamentoId: m.id, fecha: t.fecha, hora: t.hora },
          sound: 'alarma.wav',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: t.cuando },
      });
    }
    return tomas.length;
  });
  return enCurso;
}

async function programarEn(segundos: number, datos: DatosAlarma, titulo: string) {
  const med = datos.medicamentoId ? await obtenerMedicamento(datos.medicamentoId) : null;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: titulo,
      body: med ? cuerpoAlarma(med) : 'Si ves esto, las alarmas funcionan correctamente.',
      data: { tipo: 'alarma', medicamentoId: datos.medicamentoId, fecha: datos.fecha, hora: datos.hora, prueba: !!datos.prueba },
      sound: 'alarma.wav',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: segundos },
  });
}

export async function prueba(segundos: number, medicamentoId?: number) {
  const a = new Date();
  const hora = `${String(a.getHours()).padStart(2, '0')}:${String(a.getMinutes()).padStart(2, '0')}`;
  await programarEn(segundos, { medicamentoId: medicamentoId ?? 0, fecha: '', hora, prueba: true }, '🔔 Alarma de prueba');
}

export async function detener() {
  await Notifications.dismissAllNotificationsAsync();
}

export async function posponer(datos: DatosAlarma) {
  await detener();
  await programarEn(POSPONER_MIN * 60, datos, `⏰ Recordatorio pospuesto · ${datos.hora}`);
}

export async function aceptar(datos: DatosAlarma) {
  await detener();
  if (!datos.prueba && datos.medicamentoId && datos.fecha) await registrarToma(datos.medicamentoId, datos.fecha, datos.hora);
}

export function escuchar(abrir: (d: DatosAlarma) => void): () => void {
  const desde = (n: Notifications.Notification) => {
    const d = leerDatos(n.request.content.data as Record<string, unknown>, n.request.identifier);
    if (d) abrir(d);
  };
  const r1 = Notifications.addNotificationReceivedListener(desde);
  const r2 = Notifications.addNotificationResponseReceivedListener((r) => desde(r.notification));
  const ultima = Notifications.getLastNotificationResponse();
  if (ultima && Date.now() - ultima.notification.date < 15 * 60_000) desde(ultima.notification);
  Notifications.clearLastNotificationResponse();
  return () => {
    r1.remove();
    r2.remove();
  };
}

export async function revisarPermisos(): Promise<ProblemaPermiso[]> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return [];
  return [
    {
      id: 'notificaciones',
      titulo: 'Notificaciones desactivadas',
      texto: 'Sin este permiso no recibirás los avisos.',
      corregir: async () => {
        await Notifications.requestPermissionsAsync();
      },
    },
  ];
}
