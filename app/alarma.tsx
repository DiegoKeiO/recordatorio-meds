// Pantalla de alarma.
// - Android: el sonido en bucle lo reproduce la notificación del sistema (suena aunque la app
//   esté cerrada); esta pantalla muestra la información y los botones.
// - iOS: la pantalla reproduce su propio sonido en bucle mientras está abierta.
// Si varios medicamentos tocan a la misma hora, se muestran todos juntos.
import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconoMedicamento } from '../src/components/IconoMedicamento';
import { Boton } from '../src/components/ui';
import { leerAjustes, obtenerMedicamento } from '../src/data/db';
import { AJUSTES_POR_DEFECTO, type Ajustes } from '../src/domain/ajustes';
import { SONIDOS } from '../src/domain/sonidos';
import type { Medicamento } from '../src/domain/tipos';
import { aceptarAlarma, esAndroid, posponerAlarma, type DatosAlarma } from '../src/notificaciones/alarmas';
import { alpha, colors, radius, spacing } from '../src/theme';

export default function Alarma() {
  const p = useLocalSearchParams<{ medicamentoIds: string; fecha: string; hora: string; prueba: string; notifId?: string }>();
  const esPrueba = p.prueba === '1';
  const ids = (p.medicamentoIds ?? '').split(',').map(Number).filter((n) => n > 0);
  const datos: DatosAlarma = { medicamentoIds: ids, fecha: p.fecha ?? '', hora: p.hora ?? '', prueba: esPrueba, notifId: p.notifId || undefined };

  const [meds, setMeds] = useState<Medicamento[]>([]);
  const [ajustes, setAjustes] = useState<Ajustes | null>(null);
  const [restante, setRestante] = useState(AJUSTES_POR_DEFECTO.duracionSeg);
  const player = useAudioPlayer(SONIDOS[ajustes?.tono ?? 'alarma']);
  const pulso = useRef(new Animated.Value(0)).current;
  const cerrado = useRef(false);

  useEffect(() => {
    Promise.all(ids.map(obtenerMedicamento)).then((l) => setMeds(l.filter((m): m is Medicamento => !!m)));
    leerAjustes().then((a) => {
      setAjustes(a);
      setRestante(a.duracionSeg);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.medicamentoIds]);

  // Animación, cuenta regresiva y bloqueo del botón "atrás"
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 900, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    anim.start();
    const t = setInterval(() => setRestante((s) => s - 1), 1000);
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      clearInterval(t);
      anim.stop();
      back.remove();
    };
  }, [pulso]);

  // iOS: sonido y vibración dentro de la app (en Android los pone la notificación)
  useEffect(() => {
    if (esAndroid || !ajustes) return;
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' }).catch(() => {});
    player.loop = true;
    player.volume = 1;
    player.play();
    if (ajustes.vibracion) Vibration.vibrate([0, 700, 500], true);
    return () => {
      Vibration.cancel();
      try {
        player.pause();
      } catch {}
    };
  }, [ajustes, player]);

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

  useEffect(() => {
    if (restante <= 0) cerrar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restante]);

  const aceptar = async () => {
    await aceptarAlarma(datos).catch(console.error); // detiene el sonido y registra las tomas
    cerrar();
  };

  const posponer = async () => {
    await posponerAlarma(datos).catch(console.error);
    cerrar();
  };

  const escala = pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const opacidad = pulso.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });
  const varios = meds.length > 1;

  return (
    <SafeAreaView style={styles.pantalla}>
      <View style={styles.arriba}>
        <Text style={styles.hora}>{p.hora || ''}</Text>
        <Text style={styles.subtitulo}>
          {esPrueba && !meds.length ? 'Alarma de prueba' : varios ? `Hora de tus ${meds.length} medicamentos` : 'Hora de tu medicamento'}
        </Text>
      </View>

      {varios ? (
        <ScrollView style={styles.lista} contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.lg }}>
          {meds.map((m) => (
            <View key={m.id} style={styles.tarjeta}>
              <IconoMedicamento med={m} tamano={m.foto ? 72 : 48} fondo={m.color} colorIcono={colors.white} />
              <View style={{ flex: 1 }}>
                <Text style={styles.tarjetaNombre}>{m.nombre}</Text>
                {m.dosis ? <Text style={styles.tarjetaTexto}>{m.dosis}</Text> : null}
                {m.notas ? <Text style={styles.tarjetaNota}>ⓘ {m.notas}</Text> : null}
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <>
          <View style={styles.centro}>
            <Animated.View style={[styles.onda, { transform: [{ scale: escala }], opacity: opacidad }]} />
            {meds[0] ? (
              <IconoMedicamento med={meds[0]} tamano={meds[0].foto ? 180 : 120} fondo={colors.white} colorIcono={meds[0].color} style={styles.iconoMed} />
            ) : (
              <View style={styles.icono}>
                <Ionicons name="medkit" size={56} color={colors.primary} />
              </View>
            )}
          </View>
          <View style={styles.info}>
            <Text style={styles.nombre}>{meds[0]?.nombre ?? (esPrueba ? 'Prueba' : 'Tu medicamento')}</Text>
            {meds[0]?.dosis ? <Text style={styles.dosis}>{meds[0].dosis}</Text> : null}
            {meds[0]?.notas ? (
              <View style={styles.nota}>
                <Ionicons name="information-circle" size={18} color={colors.white} />
                <Text style={styles.notaTexto}>{meds[0].notas}</Text>
              </View>
            ) : null}
          </View>
        </>
      )}

      <View style={styles.acciones}>
        <Boton
          titulo={varios ? 'Aceptar · ya las tomé' : 'Aceptar · ya la tomé'}
          icono="checkmark-circle"
          onPress={aceptar}
          style={styles.aceptar}
          colorTexto={colors.primaryDark}
        />
        <Boton
          titulo={`Posponer ${ajustes?.posponerMin ?? AJUSTES_POR_DEFECTO.posponerMin} min`}
          icono="time-outline"
          variante="fantasma"
          onPress={posponer}
          colorTexto={colors.white}
        />
        <Text style={styles.cuenta}>La alarma se detendrá sola en {Math.max(restante, 0)} s</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.primaryDark, paddingHorizontal: spacing.xl },
  arriba: { alignItems: 'center', marginTop: spacing.xxl },
  hora: { color: colors.white, fontSize: 64, fontWeight: '200', letterSpacing: 2 },
  subtitulo: { color: alpha('#FFFFFF', 0.8), fontSize: 17, fontWeight: '600' },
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
  lista: { flex: 1, marginVertical: spacing.lg },
  tarjeta: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: alpha('#FFFFFF', 0.12),
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  iconoMed: { borderWidth: 4, borderColor: colors.white },
  tarjetaNombre: { color: colors.white, fontSize: 22, fontWeight: '800' },
  tarjetaTexto: { color: alpha('#FFFFFF', 0.9), fontSize: 16, marginTop: 2 },
  tarjetaNota: { color: alpha('#FFFFFF', 0.8), fontSize: 14, marginTop: 4 },
  acciones: { gap: spacing.sm, marginBottom: spacing.xl },
  aceptar: { backgroundColor: colors.white, minHeight: 60 },
  cuenta: { color: alpha('#FFFFFF', 0.6), textAlign: 'center', fontSize: 13, marginTop: spacing.xs },
});
