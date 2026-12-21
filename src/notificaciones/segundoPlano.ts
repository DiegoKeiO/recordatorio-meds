// Código que debe registrarse ANTES de cargar la app (se importa desde index.js).
// Android puede arrancar la app "sin pantalla" para ejecutar estas funciones,
// incluso si el usuario la cerró.
//
// 1) Botones de la notificación (Aceptar / Posponer) con la app cerrada.
//    Además, cada vez que se usan se renuevan las alarmas de los próximos 14 días.
// 2) Tarea diaria que renueva las alarmas aunque nadie abra la app ni toque la notificación.
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import notifee, { EventType } from 'react-native-notify-kit';
import { manejarEvento, reprogramar } from './android';

export const TAREA_RENOVAR_ALARMAS = 'renovar-alarmas';

if (Platform.OS === 'android') {
  // 1) Botones de la notificación con la app cerrada
  notifee.onBackgroundEvent(async (evento) => {
    try {
      await manejarEvento(evento);
      if (evento.type === EventType.ACTION_PRESS) await reprogramar();
    } catch (e) {
      console.error('Error al manejar la alarma en segundo plano', e);
    }
  });

  // 2) Tarea periódica: Android la ejecuta aproximadamente una vez al día
  TaskManager.defineTask(TAREA_RENOVAR_ALARMAS, async () => {
    try {
      await reprogramar();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (e) {
      console.error('Error al renovar alarmas en segundo plano', e);
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/** Registra la tarea diaria (si ya estaba registrada, no hace nada). */
export async function registrarTareaDiaria() {
  if (Platform.OS !== 'android') return;
  const estado = await BackgroundTask.getStatusAsync();
  if (estado !== BackgroundTask.BackgroundTaskStatus.Available) return;
  const yaRegistrada = await TaskManager.isTaskRegisteredAsync(TAREA_RENOVAR_ALARMAS);
  if (!yaRegistrada) {
    await BackgroundTask.registerTaskAsync(TAREA_RENOVAR_ALARMAS, { minimumInterval: 12 * 60 }); // minutos
  }
}
