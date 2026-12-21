// Pantalla de alarma.
// - Android: el sonido en bucle lo reproduce la notificación del sistema (suena aunque la app
//   esté cerrada); esta pantalla muestra la información y los botones.
// - iOS: la pantalla reproduce su propio sonido en bucle mientras está abierta.
import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, StyleSheet, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Boton } from '../src/components/ui';
import { obtenerMedicamento } from '../src/data/db';
import type { Medicamento } from '../src/domain/tipos';
import { aceptarAlarma, ALARMA_DURACION_MS, esAndroid, posponerAlarma, POSPONER_MIN, type DatosAlarma } from '../src/notificaciones/alarmas';
import { alpha, colors, radius, spacing } from '../src/theme';

const DURACION_SEG = ALARMA_DURACION_MS / 1000;

export default function Alarma() {
  const p = useLocalSearchParams<{ medicamentoId: string; fecha: string; hora: string; prueba: string; notifId?: string }>();
  const esPrueba = p.prueba === '1';
  const datos: DatosAlarma = {
    medicamentoId: Number(p.medicamentoId) || 0,
    fecha: p.fecha ?? '',
    hora: p.hora ?? '',
    prueba: esPrueba,
    notifId: p.notifId || undefined,
  };
  const [med, setMed] = useState<Medicamento | null>(null);
  const [restante, setRestante] = useState(DURACION_SEG);
  const player = useAudioPlayer(require('../assets/sounds/alarma.wav'));
  const pulso = useRef(new Animated.Value(0)).current;
  const cerrado = useRef(false);

  useEffect(() => {
    const id = Number(p.medicamentoId);
    if (id) obtenerMedicamento(id).then(setMed);
  }, [p.medicamentoId]);

  // Sonido en bucle + vibración + animación
  useEffect(() => {
    if (!esAndroid) {
      setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' }).catch(() => {});
      player.loop = true;
      player.volume = 1;
      player.play();
      Vibration.vibrate([0, 700, 500], true);
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 900, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    anim.start();
    const t = setInterval(() => setRestante((s) => s - 1), 1000);
    // En Android, el botón "atrás" no cierra la alarma sin decisión del usuario
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      clearInterval(t);
      anim.stop();
      Vibration.cancel();
      try {
        player.pause();
      } catch {}
      back.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cerrar = () => {
    if (cerrado.current) return;
    cerrado.current = true;
    Vibration.cancel();
    try {
      player.pause();
    } catch {}
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Se detiene sola al terminar el tiempo
  useEffect(() => {
    if (restante <= 0) cerrar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restante]);

  const aceptar = async () => {
    await aceptarAlarma(datos).catch(console.error); // detiene el sonido y registra la toma
    cerrar();
  };

  const posponer = async () => {
    await posponerAlarma(datos).catch(console.error);
    cerrar();
  };

  const escala = pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const opacidad = pulso.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });
  const titulo = med?.nombre ?? (esPrueba ? 'Alarma de prueba' : 'Tu medicamento');

  return (
    <SafeAreaView style={styles.pantalla}>
      <View style={styles.arriba}>
        <Text style={styles.hora}>{p.hora || ''}</Text>
        <Text style={styles.subtitulo}>Hora de tu medicamento</Text>
      </View>

      <View style={styles.centro}>
        <Animated.View style={[styles.onda, { transform: [{ scale: escala }], opacity: opacidad }]} />
        <View style={styles.icono}>
          <Ionicons name="medkit" size={56} color={colors.primary} />
        </View>
      </View>

      <View style={styles.info}>
        <Text style={styles.nombre}>{titulo}</Text>
        {med?.dosis ? <Text style={styles.dosis}>{med.dosis}</Text> : null}
        {med?.notas ? (
          <View style={styles.nota}>
            <Ionicons name="information-circle" size={18} color={colors.white} />
            <Text style={styles.notaTexto}>{med.notas}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.acciones}>
        <Boton titulo="Aceptar · ya la tomé" icono="checkmark-circle" onPress={aceptar} style={styles.aceptar} colorTexto={colors.primaryDark} />
        <Boton titulo={`Posponer ${POSPONER_MIN} min`} icono="time-outline" variante="fantasma" onPress={posponer} style={styles.posponer} colorTexto={colors.white} />
        <Text style={styles.cuenta}>La alarma se detendrá sola en {Math.max(restante, 0)} s</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.primaryDark, paddingHorizontal: spacing.xl },
  arriba: { alignItems: 'center', marginTop: spacing.xxl },
  hora: { color: colors.white, fontSize: 64, fontWeight: '200', letterSpacing: 2 },
  subtitulo: { color: alpha('#FFFFFF', 0.75), fontSize: 16, fontWeight: '600' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  onda: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: colors.white },
  icono: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  info: { alignItems: 'center', marginBottom: spacing.xxl },
  nombre: { color: colors.white, fontSize: 30, fontWeight: '800', textAlign: 'center' },
  dosis: { color: alpha('#FFFFFF', 0.85), fontSize: 17, marginTop: 4 },
  nota: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: alpha('#FFFFFF', 0.15),
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  notaTexto: { color: colors.white, fontSize: 15, flexShrink: 1 },
  acciones: { gap: spacing.sm, marginBottom: spacing.xl },
  aceptar: { backgroundColor: colors.white, minHeight: 60 },
  posponer: {},
  cuenta: { color: alpha('#FFFFFF', 0.6), textAlign: 'center', fontSize: 13, marginTop: spacing.xs },
});
