// Respaldo para iOS con expo-notifications: notificación normal + pantalla de alarma
// en la app. (iOS no permite que una app suene en bucle con la app cerrada salvo
// con AlarmKit en iOS 26+.)
import * as Notifications from 'expo-notifications';
import { leerAjustes, listarMedicamentos, obtenerMedicamento, registrarToma } from '../data/db';
import type { Medicamento } from '../domain/tipos';
import { cuerpoAlarma, gruposAProgramar, leerDatos, tituloAlarma, type DatosAlarma, type ProblemaPermiso } from './comun';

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
    const { tono } = await leerAjustes();
    const meds = await listarMedicamentos();
    const grupos = await gruposAProgramar(meds, DIAS_VENTANA, LIMITE);
    for (const g of grupos) {
      await Notifications.scheduleNotificationAsync({
        identifier: `toma-${g.fecha}-${g.hora}`,
        content: {
          title: tituloAlarma(g.hora, g.medicamentos.length),
          body: cuerpoAlarma(g.medicamentos),
          data: { tipo: 'alarma', medicamentoIds: g.medicamentos.map((m) => m.id).join(','), fecha: g.fecha, hora: g.hora },
          sound: `${tono}.wav`,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: g.cuando },
      });
    }
    return grupos.length;
  });
  return enCurso;
}

export async function aplicarAjustes() {
  await reprogramar();
}

async function programarEn(segundos: number, datos: DatosAlarma, titulo: string) {
  const { tono } = await leerAjustes();
  const meds = (await Promise.all(datos.medicamentoIds.map(obtenerMedicamento))).filter((m): m is Medicamento => !!m);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: titulo,
      body: meds.length ? cuerpoAlarma(meds) : 'Si ves esto, las alarmas funcionan correctamente.',
      data: { tipo: 'alarma', medicamentoIds: datos.medicamentoIds.join(','), fecha: datos.fecha, hora: datos.hora, prueba: !!datos.prueba },
      sound: `${tono}.wav`,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: segundos },
  });
}

export async function prueba(segundos: number, medicamentoIds: number[] = []) {
  const a = new Date();
  const hora = `${String(a.getHours()).padStart(2, '0')}:${String(a.getMinutes()).padStart(2, '0')}`;
  await programarEn(segundos, { medicamentoIds, fecha: '', hora, prueba: true }, '🔔 Alarma de prueba');
}

export async function detener() {
  await Notifications.dismissAllNotificationsAsync();
}

export async function posponer(datos: DatosAlarma) {
  await detener();
  const { posponerMin } = await leerAjustes();
  await programarEn(posponerMin * 60, datos, `⏰ Recordatorio pospuesto · ${datos.hora}`);
}

export async function aceptar(datos: DatosAlarma) {
  await detener();
  if (datos.prueba || !datos.fecha) return;
  for (const id of datos.medicamentoIds) await registrarToma(id, datos.fecha, datos.hora);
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
      titulo: 'Notificaciones',
      texto: 'Sin este permiso no recibirás los avisos.',
      corregir: async () => {
        await Notifications.requestPermissionsAsync();
      },
    },
  ];
}
