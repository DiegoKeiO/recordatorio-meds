import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native';
import { getDB, suscribirCambios } from '../src/data/db';
import { configurarNotificaciones, escucharAlarmas, reprogramarAlarmas } from '../src/notificaciones/alarmas';
import { registrarTareaDiaria } from '../src/notificaciones/segundoPlano';
import { colors } from '../src/theme';

const tema = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.background, card: colors.surface, text: colors.text, border: colors.border },
};

export default function RootLayout() {
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const ultimaAlarma = useRef<string | null>(null);

  useEffect(() => {
    setError(null);
    getDB()
      .then(() => setListo(true))
      .catch((e) => {
        console.error('Error al abrir la base de datos', e);
        setError(String(e?.message ?? e));
      });
  }, [intento]);

  useEffect(() => {
    if (!listo) return;
    (async () => {
      console.log('[inicio] permisos…');
      await configurarNotificaciones();
      console.log('[inicio] reprogramando alarmas…');
      const n = await reprogramarAlarmas();
      console.log(`[inicio] ${n} alarmas programadas`);
      await registrarTareaDiaria();
      console.log('[inicio] tarea diaria registrada');
    })().catch((e) => console.error('Error al configurar las alarmas', e));
  }, [listo]);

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

  useEffect(() => {
    if (!listo) return;
    return escucharAlarmas((d) => {
      const clave = d.notifId ?? `${d.medicamentoIds.join(',')}|${d.fecha}|${d.hora}`;
      if (ultimaAlarma.current === clave) return;
      ultimaAlarma.current = clave;
      router.push({
        pathname: '/alarma',
        params: {
          medicamentoIds: d.medicamentoIds.join(','),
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
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: 24 }}>
        {error ? (
          <>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' }}>No se pudo iniciar la app</Text>
            <Text selectable style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', marginVertical: 12 }}>
              {error}
            </Text>
            <Pressable
              onPress={() => setIntento((n) => n + 1)}
              style={{ backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 }}>
              <Text style={{ color: colors.white, fontWeight: '700' }}>Reintentar</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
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
