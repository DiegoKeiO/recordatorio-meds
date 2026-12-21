import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { getDB, suscribirCambios } from '../src/data/db';
import { configurarNotificaciones, escucharAlarmas, reprogramarAlarmas } from '../src/notificaciones/alarmas';
import { colors } from '../src/theme';

const tema = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.background, card: colors.surface, text: colors.text, border: colors.border },
};

export default function RootLayout() {
  const [listo, setListo] = useState(false);
  const ultimaAlarma = useRef<string | null>(null);

  // 1) Base de datos + permisos + alarmas
  useEffect(() => {
    (async () => {
      await getDB();
      setListo(true);
      await configurarNotificaciones();
      await reprogramarAlarmas();
    })().catch((e) => {
      console.error('Error al iniciar la app', e);
      setListo(true);
    });
  }, []);

  // 2) Reprogramar al volver a primer plano y cada vez que cambian los datos
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') reprogramarAlarmas().catch(console.error);
    });
    const off = suscribirCambios(() => reprogramarAlarmas().catch(console.error));
    return () => {
      sub.remove();
      off();
    };
  }, []);

  // 3) Abrir la pantalla de alarma cuando suena una (o al abrir la app desde ella)
  useEffect(() => {
    if (!listo) return;
    return escucharAlarmas((d) => {
      const clave = d.notifId ?? `${d.medicamentoId}|${d.fecha}|${d.hora}`;
      if (ultimaAlarma.current === clave) return;
      ultimaAlarma.current = clave;
      router.push({
        pathname: '/alarma',
        params: {
          medicamentoId: String(d.medicamentoId),
          fecha: d.fecha,
          hora: d.hora,
          prueba: d.prueba ? '1' : '0',
          notifId: d.notifId ?? '',
        },
      });
    });
  }, [listo]);

  if (!listo) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ThemeProvider value={tema}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerBackTitle: 'Atrás',
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="medicamento/nuevo" options={{ title: 'Nuevo medicamento', presentation: 'modal' }} />
        <Stack.Screen name="medicamento/[id]/index" options={{ title: 'Detalle' }} />
        <Stack.Screen name="medicamento/[id]/editar" options={{ title: 'Modificar medicamento' }} />
        <Stack.Screen name="alarma" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
      </Stack>
      <StatusBar style="dark" />
    </ThemeProvider>
  );
}
