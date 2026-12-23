# Pastillero — recordatorio de medicamentos

App móvil (Expo + React Native) para registrar medicamentos, verlos en un calendario semanal/mensual y recibir una alarma a la hora de cada toma.

## Funcionalidades

- **Inicio**: próxima toma con cuenta regresiva, progreso del día y lista de medicamentos con botones para **ver**, **modificar** y **eliminar**. Al final de la lista: **Agregar medicamento nuevo**.
- **Agregar / modificar**: nombre, dosis, color, fecha de inicio, duración en días o uso continuo, días de la semana, horarios del día (con selector de hora y opción "repartir cada X h") e indicaciones (con atajos como "En ayunas" o "Después de comer").
- **Detalle**: periodo, días, horarios, indicaciones y próximas tomas. Incluye "Probar alarma (5 s)".
- **Calendario**: vista **Semana** (horario por horas × días) y vista **Mes** (puntos de color por medicamento). La fecha de hoy se actualiza sola a medianoche y al volver a la app. Tocar ✓ en la agenda registra la toma.
- **Alarma (Android)**: suena en bucle **aunque la app esté cerrada o el teléfono bloqueado** (AlarmManager `setAlarmClock` + `react-native-notify-kit`). Con el teléfono bloqueado se abre la pantalla de alarma a pantalla completa. **Aceptar** detiene el sonido y registra la toma (también desde el botón de la notificación, sin abrir la app); si no se toca nada, se detiene sola a los 60 s. También permite posponer 10 min.
- **Alarma (iOS)**: notificación con sonido + pantalla de alarma al abrir la app (iOS no permite sonar en bucle con la app cerrada, salvo AlarmKit en iOS 26+).
- En Inicio aparece un aviso si falta algún permiso (notificaciones, alarmas exactas, pantalla completa, ahorro de batería) con un botón para activarlo.

## Cómo ejecutarla (development build, Android)

La app usa código nativo para las alarmas, así que **ya no funciona en Expo Go**. Se instala una versión propia en el teléfono (development build) y se sigue desarrollando igual, con recarga automática.

**Opción A — compilar en tu PC** (requiere Android Studio y JDK 17):

```bash
npm install
npx expo run:android      # con el teléfono conectado por USB y depuración USB activada
```

**Opción B — compilar en la nube con EAS** (no requiere Android Studio):

```bash
npm install
npm install -g eas-cli
eas login
eas build --profile development --platform android   # al final da un enlace/QR para instalar el APK
npx expo start --dev-client                          # luego abre la app instalada y escanea el QR
```

Solo hay que volver a compilar si se agregan librerías nativas o se cambia `app.json`; los cambios en el código JS/TS se ven al instante.

## Generar el APK (versión final, sin depender de la PC)

```bash
npx expo prebuild --clean --platform android
cd android
.\gradlew assembleRelease        # en PowerShell (en Linux/macOS: ./gradlew assembleRelease)
```

El APK queda en `android/app/build/outputs/apk/release/app-release.apk`. Se puede copiar al celular e instalar directamente.

Notas:
- Está firmado con la clave de depuración: sirve para uso personal o para compartirlo con familia, pero no para publicarlo en Google Play (para eso se necesita una clave propia; con `eas build --profile preview --platform android` EAS la crea y guarda automáticamente).
- Instalar el APK reemplaza la versión de desarrollo (mismo paquete). Para seguir desarrollando, vuelve a ejecutar `npx expo run:android`.
- Para una nueva versión, sube `version` y `android.versionCode` en `app.json`.

## Estructura

```
app/                       Pantallas (expo-router)
  (tabs)/index.tsx         Inicio
  (tabs)/calendario.tsx    Calendario semana / mes
  medicamento/nuevo.tsx    Formulario de alta
  medicamento/[id]/        Detalle y edición
  alarma.tsx               Pantalla de alarma
src/
  data/db.ts               SQLite (expo-sqlite) con migraciones
  domain/                  Lógica pura: fechas, horarios, tipos
  notificaciones/
    alarmas.ts             API única que usan las pantallas
    android.ts             Alarmas reales con react-native-notify-kit
    ios.ts                 Respaldo con expo-notifications
    segundoPlano.ts        Botones de la notificación con la app cerrada
  components/              UI reutilizable
  hooks/                   useHoy, useMedicamentos
  theme.ts                 Colores, espaciados, tipografía
plugins/withPantallaBloqueo.js   Muestra la alarma sobre la pantalla de bloqueo
index.js                   Entrada: registra el manejador en segundo plano y carga expo-router
eas.json                   Perfiles de compilación en la nube (EAS)
```

## Notas técnicas

- Las alarmas se **reprograman completas** al abrir la app, al volver a primer plano y al crear/editar/eliminar un medicamento (ventana de 14 días en Android, 7 en iOS). Si el usuario no abre la app en ese tiempo, dejan de programarse.
- Las fechas se manejan en **hora local** (no `toISOString()`, que en Perú devuelve el día siguiente a partir de las 19:00).
- En Xiaomi, Samsung, Huawei, Oppo, etc., el ahorro de batería puede retrasar o bloquear alarmas: quita la optimización de batería para la app (la app lo avisa en Inicio). Más info: https://dontkillmyapp.com
- El canal de notificación de Android no se puede modificar una vez creado: si cambias el sonido, cambia el id `CANAL` en `src/notificaciones/android.ts` o reinstala la app.
