import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import Constants from 'expo-constants';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ListaPermisos } from '../../src/components/AvisoPermisos';
import { Boton, Chip } from '../../src/components/ui';
import { DURACIONES_SEG, POSPONER_OPCIONES, textoDuracion, TONOS, type Ajustes, type Tono } from '../../src/domain/ajustes';
import { SONIDOS } from '../../src/domain/sonidos';
import { useAjustes } from '../../src/hooks/useAjustes';
import { alarmaDePrueba, aplicarAjustesAlarma, esAndroid } from '../../src/notificaciones/alarmas';
import { colors, font, radius, shadow, spacing } from '../../src/theme';

export default function AjustesPantalla() {
  const { ajustes, guardar } = useAjustes();
  const [escuchando, setEscuchando] = useState<Tono | null>(null);
  const reproductores: Record<Tono, AudioPlayer> = {
    alarma: useAudioPlayer(SONIDOS.alarma),
    alarma_clasica: useAudioPlayer(SONIDOS.alarma_clasica),
    alarma_suave: useAudioPlayer(SONIDOS.alarma_suave),
    alarma_intensa: useAudioPlayer(SONIDOS.alarma_intensa),
  };
  const actual = escuchando ? reproductores[escuchando] : reproductores.alarma;
  const estado = useAudioPlayerStatus(actual);
  useEffect(() => {
    if (escuchando && estado.didJustFinish) setEscuchando(null);
  }, [escuchando, estado.didJustFinish]);

  const cambiar = async (c: Partial<Ajustes>) => {
    await guardar(c);
    aplicarAjustesAlarma().catch(console.error); // reprograma las alarmas con la nueva configuración
  };

  const escuchar = (t: Tono) => {
    if (escuchando) reproductores[escuchando].pause();
    if (escuchando === t) {
      setEscuchando(null);
      return;
    }
    const r = reproductores[t];
    r.seekTo(0);
    r.play();
    setEscuchando(t);
  };

  const probar = async () => {
    await alarmaDePrueba(10);
    Alert.alert('Alarma de prueba', 'Sonará en 10 segundos con la configuración actual. Puedes cerrar la app o bloquear el teléfono.');
  };

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScrollView contentContainerStyle={styles.contenido}>
        <Text style={[font.h1, { marginTop: spacing.sm, marginBottom: spacing.lg }]}>Ajustes</Text>

        <Seccion icono="musical-notes-outline" titulo="Tono de alarma">
          {TONOS.map((t) => {
            const activo = ajustes.tono === t.id;
            return (
              <Pressable key={t.id} style={styles.opcion} onPress={() => cambiar({ tono: t.id })}>
                <Ionicons name={activo ? 'radio-button-on' : 'radio-button-off'} size={22} color={activo ? colors.primary : colors.textSoft} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.opcionTitulo, activo && { color: colors.primaryDark }]}>{t.nombre}</Text>
                  <Text style={font.small}>{t.descripcion}</Text>
                </View>
                <Pressable onPress={() => escuchar(t.id)} hitSlop={8} style={styles.botonEscuchar} accessibilityLabel={`Escuchar ${t.nombre}`}>
                  <Ionicons name={escuchando === t.id ? 'stop' : 'play'} size={16} color={colors.primary} />
                </Pressable>
              </Pressable>
            );
          })}
        </Seccion>

        <Seccion icono="timer-outline" titulo="Duración de la alarma">
          <Text style={[font.small, { marginBottom: spacing.sm }]}>Tiempo que suena antes de detenerse sola.</Text>
          <View style={styles.chips}>
            {DURACIONES_SEG.map((s) => (
              <Chip key={s} texto={textoDuracion(s)} activo={ajustes.duracionSeg === s} onPress={() => cambiar({ duracionSeg: s })} />
            ))}
          </View>
        </Seccion>

        <Seccion icono="time-outline" titulo="Posponer">
          <View style={styles.chips}>
            {POSPONER_OPCIONES.map((m) => (
              <Chip key={m} texto={`${m} min`} activo={ajustes.posponerMin === m} onPress={() => cambiar({ posponerMin: m })} />
            ))}
          </View>
        </Seccion>

        <Seccion icono="phone-portrait-outline" titulo="Vibración">
          <View style={styles.opcion}>
            <Text style={[styles.opcionTitulo, { flex: 1 }]}>Vibrar al sonar la alarma</Text>
            <Switch
              value={ajustes.vibracion}
              onValueChange={(v) => cambiar({ vibracion: v })}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.white}
            />
          </View>
        </Seccion>

        <Boton titulo="Probar alarma (10 s)" icono="notifications-outline" variante="secundario" onPress={probar} style={{ marginBottom: spacing.md }} />

        <Seccion icono="shield-checkmark-outline" titulo="Permisos">
          <Text style={[font.small, { marginBottom: spacing.sm }]}>Necesarios para que la alarma suene con la app cerrada.</Text>
          <ListaPermisos plataformaAndroid={esAndroid} />
        </Seccion>

        <Text style={styles.version}>Recordatorio de medicamentos · versión {Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Seccion({ icono, titulo, children }: { icono: ComponentProps<typeof Ionicons>['name']; titulo: string; children: ReactNode }) {
  return (
    <View style={styles.seccion}>
      <View style={styles.seccionTitulo}>
        <Ionicons name={icono} size={18} color={colors.primary} />
        <Text style={font.h3}>{titulo}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.background },
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
  seccion: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, ...shadow },
  seccionTitulo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  opcionTitulo: { fontSize: 15, fontWeight: '600', color: colors.text },
  botonEscuchar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  version: { textAlign: 'center', color: colors.textSoft, fontSize: 12, marginTop: spacing.lg },
});
