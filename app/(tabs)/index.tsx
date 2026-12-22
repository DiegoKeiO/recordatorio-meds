import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvisoPermisos } from '../../src/components/AvisoPermisos';
import { TarjetaMedicamento } from '../../src/components/TarjetaMedicamento';
import { Boton, EstadoVacio } from '../../src/components/ui';
import { eliminarMedicamento } from '../../src/data/db';
import { resumir, tomasQueCuentan } from '../../src/domain/cumplimiento';
import { aClave, capitalizar, desdeClave, formatoLargo, sumarDias, tiempoRestante } from '../../src/domain/fechas';
import { claveToma, estadoTratamiento, proximasTomas, tomasDelDia } from '../../src/domain/horario';
import type { Medicamento } from '../../src/domain/tipos';
import { useAhora, useHoy } from '../../src/hooks/useHoy';
import { useMedicamentos, useTomasRegistradas } from '../../src/hooks/useMedicamentos';
import { alpha, colors, font, radius, shadow, spacing } from '../../src/theme';

export default function Inicio() {
  const hoy = useHoy();
  const ahora = useAhora();
  const { meds, cargando } = useMedicamentos();
  const tomadas = useTomasRegistradas(aClave(sumarDias(desdeClave(hoy), -6)), hoy);
  const fechaHoy = useMemo(() => desdeClave(hoy), [hoy]);

  const ordenados = useMemo(() => {
    const peso = (m: Medicamento) => (estadoTratamiento(m, fechaHoy).tipo === 'finalizado' ? 1 : 0);
    return [...meds].sort((a, b) => peso(a) - peso(b));
  }, [meds, fechaHoy]);

  const tomasHoy = useMemo(() => tomasDelDia(meds, fechaHoy), [meds, fechaHoy]);
  const hechasHoy = tomasHoy.filter((t) => tomadas.has(claveToma(t.medicamento.id, t.fecha, t.hora))).length;
  const semana = useMemo(() => {
    const base = desdeClave(hoy);
    const tomas = Array.from({ length: 7 }, (_, i) => tomasQueCuentan(meds, sumarDias(base, -i))).flat();
    return resumir(tomas, tomadas, ahora);
  }, [meds, tomadas, ahora, hoy]);
  const proxima = useMemo(() => proximasTomas(meds, ahora, 8, 1)[0], [meds, ahora]);

  const confirmarEliminar = (m: Medicamento) =>
    Alert.alert('Eliminar medicamento', `¿Seguro que quieres eliminar "${m.nombre}"? También se cancelarán sus alarmas.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => eliminarMedicamento(m.id) },
    ]);

  const irNuevo = () => router.push('/medicamento/nuevo');

  const cabecera = (
    <View>
      <Text style={styles.saludo}>Hola 👋</Text>
      <Text style={font.h1}>{capitalizar(formatoLargo(fechaHoy))}</Text>
      <AvisoPermisos />

      {meds.length > 0 ? (
        <>
          <View style={styles.hero}>
            <View style={styles.heroIcono}>
              <Ionicons name="alarm" size={26} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEtiqueta}>PRÓXIMA TOMA</Text>
              {proxima ? (
                <>
                  <Text style={styles.heroTitulo} numberOfLines={1}>
                    {proxima.medicamento.nombre}
                  </Text>
                  <Text style={styles.heroTexto}>
                    {proxima.hora} · {tiempoRestante(ahora, proxima.cuando)}
                    {proxima.medicamento.dosis ? ` · ${proxima.medicamento.dosis}` : ''}
                  </Text>
                </>
              ) : (
                <Text style={styles.heroTitulo}>Sin tomas próximas</Text>
              )}
            </View>
          </View>

          <Pressable style={styles.progreso} onPress={() => router.push('/calendario')}>
            <View style={{ flex: 1 }}>
              <Text style={font.h3}>Hoy</Text>
              <Text style={font.small}>
                {tomasHoy.length === 0 ? 'No tienes tomas programadas hoy' : `${hechasHoy} de ${tomasHoy.length} tomas registradas`}
              </Text>
              {tomasHoy.length > 0 ? (
                <View style={styles.barra}>
                  <View style={[styles.barraRelleno, { width: `${(hechasHoy / tomasHoy.length) * 100}%` }]} />
                </View>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSoft} />
          </Pressable>

          {semana.porcentaje !== null ? (
            <Pressable style={styles.cumplimiento} onPress={() => router.push('/historial')}>
              <Ionicons name="stats-chart" size={18} color={colors.primary} />
              <Text style={[font.small, { flex: 1 }]}>
                Últimos 7 días: <Text style={{ fontWeight: '800', color: colors.text }}>{Math.round(semana.porcentaje * 100)}%</Text> de cumplimiento
                {semana.omitidas ? ` · ${semana.omitidas} omitida${semana.omitidas > 1 ? 's' : ''}` : ''}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textSoft} />
            </Pressable>
          ) : null}

          <Text style={[font.h2, { marginTop: spacing.xl, marginBottom: spacing.md }]}>
            Mis medicamentos <Text style={{ color: colors.textSoft }}>({meds.length})</Text>
          </Text>
        </>
      ) : null}
    </View>
  );

  if (cargando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <FlatList
        data={ordenados}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={styles.lista}
        ListHeaderComponent={cabecera}
        renderItem={({ item }) => (
          <TarjetaMedicamento
            med={item}
            hoy={fechaHoy}
            onVer={() => router.push({ pathname: '/medicamento/[id]', params: { id: String(item.id) } })}
            onEditar={() => router.push({ pathname: '/medicamento/[id]/editar', params: { id: String(item.id) } })}
            onEliminar={() => confirmarEliminar(item)}
          />
        )}
        ListEmptyComponent={
          <EstadoVacio icono="medkit-outline" titulo="Aún no tienes medicamentos" texto="Agrega tu primer medicamento y te avisaremos a la hora de cada toma.">
            <Boton titulo="Agregar medicamento" icono="add-circle" onPress={irNuevo} />
          </EstadoVacio>
        }
        ListFooterComponent={
          meds.length > 0 ? (
            <Pressable style={({ pressed }) => [styles.agregar, pressed && { opacity: 0.7 }]} onPress={irNuevo}>
              <View style={styles.agregarIcono}>
                <Ionicons name="add" size={24} color={colors.primary} />
              </View>
              <View>
                <Text style={[font.h3, { color: colors.primaryDark }]}>Agregar medicamento nuevo</Text>
                <Text style={font.small}>Nombre, periodo, días y horarios</Text>
              </View>
            </Pressable>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.background },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  lista: { padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
  saludo: { fontSize: 15, color: colors.textMuted, marginTop: spacing.sm, marginBottom: 2 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginTop: spacing.xl,
    ...shadow,
    shadowOpacity: 0.18,
  },
  heroIcono: { width: 52, height: 52, borderRadius: 16, backgroundColor: alpha('#FFFFFF', 0.18), alignItems: 'center', justifyContent: 'center' },
  heroEtiqueta: { color: alpha('#FFFFFF', 0.75), fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  heroTitulo: { color: colors.white, fontSize: 20, fontWeight: '800', marginTop: 2 },
  heroTexto: { color: alpha('#FFFFFF', 0.9), fontSize: 14, marginTop: 2 },
  progreso: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.md,
    ...shadow,
  },
  cumplimiento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  barra: { height: 8, backgroundColor: colors.primarySoft, borderRadius: 4, marginTop: spacing.sm, overflow: 'hidden' },
  barraRelleno: { height: '100%', backgroundColor: colors.success, borderRadius: 4 },
  agregar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: alpha(colors.primary, 0.04),
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.xs,
  },
  agregarIcono: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
