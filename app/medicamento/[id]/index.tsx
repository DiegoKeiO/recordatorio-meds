import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconoMedicamento } from '../../../src/components/IconoMedicamento';
import { Boton, Card, EstadoVacio, Etiqueta, FilaInfo } from '../../../src/components/ui';
import { eliminarMedicamento, obtenerMedicamento, suscribirCambios } from '../../../src/data/db';
import { capitalizar, desdeClave, DIAS_LETRA, formatoCorto, formatoLargo, tiempoRestante } from '../../../src/domain/fechas';
import { estadoTratamiento, fechaFin, progreso, proximasTomas, resumenDias } from '../../../src/domain/horario';
import { infoForma } from '../../../src/domain/formas';
import type { Medicamento } from '../../../src/domain/tipos';
import { useAhora, useHoy } from '../../../src/hooks/useHoy';
import { alarmaDePrueba } from '../../../src/notificaciones/alarmas';
import { alpha, colors, font, radius, spacing } from '../../../src/theme';

export default function DetalleMedicamento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const hoy = useHoy();
  const ahora = useAhora();
  const [med, setMed] = useState<Medicamento | null | undefined>(undefined);

  const cargar = useCallback(() => {
    obtenerMedicamento(Number(id)).then(setMed);
  }, [id]);
  useEffect(() => {
    cargar();
    return suscribirCambios(cargar);
  }, [cargar]);

  if (med === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (med === null) return <EstadoVacio icono="help-circle-outline" titulo="No encontrado" texto="Este medicamento ya no existe." />;

  const fechaHoy = desdeClave(hoy);
  const estado = estadoTratamiento(med, fechaHoy);
  const prog = progreso(med, fechaHoy);
  const fin = fechaFin(med);
  const proximas = proximasTomas([med], ahora, 60, 5);

  const eliminar = () =>
    Alert.alert('Eliminar medicamento', `¿Seguro que quieres eliminar "${med.nombre}"? Se cancelarán sus alarmas.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await eliminarMedicamento(med.id);
          router.back();
        },
      },
    ]);

  const probar = async () => {
    await alarmaDePrueba(10, [med.id]);
    Alert.alert('Alarma de prueba', 'Sonará en 10 segundos. Cierra la app o bloquea el teléfono para comprobar que suena igual.');
  };

  return (
    <>
      <Stack.Screen options={{ title: med.nombre }} />
      <ScrollView contentContainerStyle={styles.contenido}>
        <View style={[styles.cabecera, { backgroundColor: med.color }]}>
          <IconoMedicamento med={med} tamano={med.foto ? 120 : 64} fondo={colors.white} style={styles.cabeceraIcono} />
          <Text style={styles.nombre}>{med.nombre}</Text>
          {med.dosis ? <Text style={styles.dosis}>{med.dosis}</Text> : null}
          <View style={styles.estado}>
            <Text style={styles.estadoTexto}>{estado.texto}</Text>
          </View>
          {prog !== null ? (
            <View style={styles.barra}>
              <View style={[styles.barraRelleno, { width: `${prog * 100}%` }]} />
            </View>
          ) : null}
        </View>

        <Card>
          <FilaInfo icono="medical-outline" titulo="Presentación" valor={infoForma(med.forma).nombre} />
          <View style={styles.separador} />
          <FilaInfo
            icono="calendar-outline"
            titulo="Periodo"
            valor={
              fin
                ? `Del ${formatoCorto(desdeClave(med.fechaInicio))} al ${formatoCorto(fin)} · ${med.duracionDias} días`
                : `Desde el ${formatoCorto(desdeClave(med.fechaInicio))} · uso continuo`
            }
          />
          <View style={styles.separador} />
          <FilaInfo
            icono="repeat-outline"
            titulo="Días de la semana"
            valor={
              <View style={styles.dias}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const activo = med.diasSemana.includes(d);
                  return (
                    <View key={d} style={[styles.dia, activo && { backgroundColor: med.color }]}>
                      <Text style={[styles.diaTexto, activo && { color: colors.white }]}>{DIAS_LETRA[d]}</Text>
                    </View>
                  );
                })}
                <Text style={[font.small, { marginLeft: 4 }]}>{resumenDias(med.diasSemana)}</Text>
              </View>
            }
          />
          <View style={styles.separador} />
          <FilaInfo
            icono="alarm-outline"
            titulo={`Horarios (${med.horarios.length} al día)`}
            valor={
              <View style={styles.horarios}>
                {med.horarios.map((h) => (
                  <Etiqueta key={h} texto={h} color={med.color} />
                ))}
              </View>
            }
          />
          <View style={styles.separador} />
          <FilaInfo icono="document-text-outline" titulo="Indicaciones" valor={med.notas || 'Sin indicaciones'} />
        </Card>

        <Card>
          <Text style={[font.h3, { marginBottom: spacing.sm }]}>Próximas tomas</Text>
          {proximas.length === 0 ? (
            <Text style={font.small}>No hay tomas próximas.</Text>
          ) : (
            proximas.map((t) => (
              <View key={`${t.fecha}-${t.hora}`} style={styles.proxima}>
                <Ionicons name="time-outline" size={16} color={colors.textMuted} />
                <Text style={[font.body, { flex: 1 }]}>
                  {capitalizar(formatoLargo(t.cuando))} · <Text style={{ fontWeight: '700' }}>{t.hora}</Text>
                </Text>
                <Text style={font.small}>{tiempoRestante(ahora, t.cuando)}</Text>
              </View>
            ))
          )}
        </Card>

        <View style={{ gap: spacing.sm }}>
          <Boton
            titulo="Modificar"
            icono="create-outline"
            onPress={() => router.push({ pathname: '/medicamento/[id]/editar', params: { id: String(med.id) } })}
          />
          <Boton titulo="Eliminar" icono="trash-outline" variante="peligro" onPress={eliminar} />
          <Boton titulo="Probar alarma (10 s)" icono="notifications-outline" variante="fantasma" onPress={probar} />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  cabecera: { borderRadius: radius.xl, padding: spacing.xl, alignItems: 'center' },
  cabeceraIcono: { marginBottom: spacing.md, borderWidth: 3, borderColor: colors.white },
  nombre: { color: colors.white, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  dosis: { color: alpha('#FFFFFF', 0.9), fontSize: 15, marginTop: 2 },
  estado: { backgroundColor: alpha('#FFFFFF', 0.22), paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, marginTop: spacing.md },
  estadoTexto: { color: colors.white, fontWeight: '700', fontSize: 13 },
  barra: { alignSelf: 'stretch', height: 6, backgroundColor: alpha('#FFFFFF', 0.25), borderRadius: 3, marginTop: spacing.md, overflow: 'hidden' },
  barraRelleno: { height: '100%', backgroundColor: colors.white },
  separador: { height: 1, backgroundColor: colors.border },
  dias: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, flexWrap: 'wrap' },
  dia: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  diaTexto: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  horarios: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  proxima: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 8 },
});
