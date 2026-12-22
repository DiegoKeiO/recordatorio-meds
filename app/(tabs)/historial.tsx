import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconoMedicamento } from '../../src/components/IconoMedicamento';
import { EstadoVacio } from '../../src/components/ui';
import { registrarToma } from '../../src/data/db';
import { estadoDelDia, estadoDeToma, racha, resumir, tomasQueCuentan, type EstadoDia } from '../../src/domain/cumplimiento';
import { aClave, capitalizar, desdeClave, DIAS_LETRA, formatoLargo, sumarDias } from '../../src/domain/fechas';
import type { Toma } from '../../src/domain/tipos';
import { useAhora, useHoy } from '../../src/hooks/useHoy';
import { useMedicamentos, useTomasRegistradas } from '../../src/hooks/useMedicamentos';
import { colors, font, radius, shadow, spacing } from '../../src/theme';

const PERIODOS = [7, 30];

const COLOR_DIA: Record<EstadoDia, string> = {
  completo: colors.success,
  parcial: colors.warning,
  omitido: colors.danger,
  'en-curso': colors.primary,
  'sin-tomas': colors.border,
  futuro: colors.border,
};

function colorPorcentaje(p: number | null) {
  if (p === null) return colors.textSoft;
  return p >= 0.9 ? colors.success : p >= 0.7 ? colors.warning : colors.danger;
}

function mensaje(p: number | null) {
  if (p === null) return 'Aún no hay tomas para evaluar en este periodo.';
  if (p >= 0.95) return '¡Excelente! Casi no has olvidado ninguna toma.';
  if (p >= 0.8) return 'Vas muy bien, sigue así.';
  if (p >= 0.6) return 'Se te pasaron algunas tomas. Revisa los horarios si te cuesta cumplirlos.';
  return 'Se están olvidando muchas tomas. Activa todos los permisos en Ajustes y revisa los horarios.';
}

const pct = (p: number | null) => (p === null ? '—' : `${Math.round(p * 100)}%`);

export default function HistorialPantalla() {
  const hoy = useHoy();
  const ahora = useAhora();
  const { meds } = useMedicamentos();
  const [dias, setDias] = useState(7);

  const fechaHoy = desdeClave(hoy);
  const desde = aClave(sumarDias(fechaHoy, -(dias - 1)));
  // Para la racha se consulta un rango más amplio
  const tomadas = useTomasRegistradas(aClave(sumarDias(fechaHoy, -365)), hoy);

  const datos = useMemo(() => {
    const base = desdeClave(hoy);
    const listaDias = Array.from({ length: dias }, (_, i) => sumarDias(base, i - (dias - 1)));
    const tomas: Toma[] = listaDias.flatMap((d) => tomasQueCuentan(meds, d));
    const general = resumir(tomas, tomadas, ahora);
    const porDia = listaDias.map((d) => {
      const r = resumir(tomasQueCuentan(meds, d), tomadas, ahora);
      return { dia: d, resumen: r, estado: estadoDelDia(meds, d, tomadas, ahora) };
    });
    const porMed = meds
      .map((m) => ({ med: m, resumen: resumir(tomas.filter((t) => t.medicamento.id === m.id), tomadas, ahora) }))
      .filter((x) => x.resumen.tomadas + x.resumen.omitidas > 0);
    const omitidas = tomas
      .filter((t) => estadoDeToma(t, tomadas, ahora) === 'omitida')
      .sort((a, b) => b.cuando.getTime() - a.cuando.getTime());
    return { general, porDia, porMed, omitidas, racha: racha(meds, tomadas, hoy, ahora) };
  }, [meds, tomadas, ahora, hoy, dias]);

  if (!meds.length) {
    return (
      <SafeAreaView style={styles.pantalla} edges={['top']}>
        <Text style={[font.h1, styles.titulo]}>Historial</Text>
        <EstadoVacio icono="stats-chart-outline" titulo="Sin historial todavía" texto="Cuando registres medicamentos y aceptes sus alarmas, aquí verás tu cumplimiento." />
      </SafeAreaView>
    );
  }

  const g = datos.general;
  const colorG = colorPorcentaje(g.porcentaje);

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScrollView contentContainerStyle={styles.contenido}>
        <Text style={[font.h1, styles.titulo]}>Historial</Text>

        <View style={styles.segmento}>
          {PERIODOS.map((p) => (
            <Pressable key={p} style={[styles.segmentoOpcion, dias === p && styles.segmentoActivo]} onPress={() => setDias(p)}>
              <Text style={[styles.segmentoTexto, dias === p && { color: colors.primaryDark }]}>Últimos {p} días</Text>
            </Pressable>
          ))}
        </View>

        {/* Resumen general */}
        <View style={styles.tarjeta}>
          <Text style={font.tiny}>CUMPLIMIENTO</Text>
          <View style={styles.filaGrande}>
            <Text style={[styles.porcentaje, { color: colorG }]}>{pct(g.porcentaje)}</Text>
            <Text style={[font.small, { flex: 1 }]}>{mensaje(g.porcentaje)}</Text>
          </View>
          <View style={styles.barra}>
            <View style={[styles.barraRelleno, { width: `${(g.porcentaje ?? 0) * 100}%`, backgroundColor: colorG }]} />
          </View>
          <View style={styles.stats}>
            <Stat icono="checkmark-circle" color={colors.success} valor={g.tomadas} texto="Tomadas" />
            <Stat icono="close-circle" color={colors.danger} valor={g.omitidas} texto="Omitidas" />
            <Stat icono="flame" color={colors.warning} valor={datos.racha} texto={datos.racha === 1 ? 'Día seguido' : 'Días seguidos'} />
          </View>
        </View>

        {/* Gráfico por día */}
        <View style={styles.tarjeta}>
          <Text style={[font.h3, { marginBottom: spacing.md }]}>Día a día</Text>
          <View style={styles.grafico}>
            {datos.porDia.map(({ dia, resumen, estado }, i) => {
              const p = resumen.porcentaje;
              const alto = estado === 'sin-tomas' || p === null ? 4 : Math.max(8, p * 100);
              const etiqueta = dias === 7 ? DIAS_LETRA[dia.getDay()] : i % 5 === 0 || i === dias - 1 ? String(dia.getDate()) : '';
              return (
                <View key={aClave(dia)} style={styles.columna}>
                  <View style={styles.columnaArea}>
                    <View style={[styles.columnaBarra, { height: `${alto}%`, backgroundColor: COLOR_DIA[estado] }]} />
                  </View>
                  <Text style={[styles.columnaEtiqueta, aClave(dia) === hoy && { color: colors.primary, fontWeight: '800' }]}>{etiqueta}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Por medicamento */}
        {datos.porMed.length > 0 ? (
          <View style={styles.tarjeta}>
            <Text style={[font.h3, { marginBottom: spacing.sm }]}>Por medicamento</Text>
            {datos.porMed.map(({ med, resumen }) => (
              <View key={med.id} style={styles.medFila}>
                <IconoMedicamento med={med} tamano={40} />
                <View style={{ flex: 1 }}>
                  <View style={styles.medCabecera}>
                    <Text style={[font.body, { fontWeight: '700', flex: 1 }]} numberOfLines={1}>
                      {med.nombre}
                    </Text>
                    <Text style={[styles.medPct, { color: colorPorcentaje(resumen.porcentaje) }]}>{pct(resumen.porcentaje)}</Text>
                  </View>
                  <View style={styles.barraFina}>
                    <View style={[styles.barraRelleno, { width: `${(resumen.porcentaje ?? 0) * 100}%`, backgroundColor: med.color }]} />
                  </View>
                  <Text style={font.small}>
                    {resumen.tomadas} de {resumen.tomadas + resumen.omitidas} tomas
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* Omitidas */}
        <View style={styles.tarjeta}>
          <Text style={font.h3}>Tomas omitidas</Text>
          <Text style={[font.small, { marginBottom: spacing.sm }]}>Si sí la tomaste pero no aceptaste la alarma, puedes corregirlo aquí.</Text>
          {datos.omitidas.length === 0 ? (
            <View style={styles.sinOmitidas}>
              <Ionicons name="happy-outline" size={22} color={colors.success} />
              <Text style={[font.body, { color: colors.success, fontWeight: '600' }]}>Ninguna en este periodo</Text>
            </View>
          ) : (
            datos.omitidas.slice(0, 15).map((t) => (
              <View key={`${t.medicamento.id}-${t.fecha}-${t.hora}`} style={styles.omitida}>
                <View style={[styles.omitidaFranja, { backgroundColor: t.medicamento.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[font.body, { fontWeight: '700' }]}>{t.medicamento.nombre}</Text>
                  <Text style={font.small}>
                    {capitalizar(formatoLargo(t.cuando))} · {t.hora}
                  </Text>
                </View>
                <Pressable style={styles.botonCorregir} onPress={() => registrarToma(t.medicamento.id, t.fecha, t.hora)}>
                  <Ionicons name="checkmark" size={16} color={colors.primaryDark} />
                  <Text style={styles.botonCorregirTexto}>Sí la tomé</Text>
                </Pressable>
              </View>
            ))
          )}
          {datos.omitidas.length > 15 ? <Text style={[font.small, { marginTop: spacing.sm }]}>Y {datos.omitidas.length - 15} más…</Text> : null}
        </View>

        <Text style={styles.nota}>
          Una toma cuenta como omitida si pasa más de una hora sin aceptar su alarma. Desde: {formatoLargo(desdeClave(desde))}.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ icono, color, valor, texto }: { icono: 'checkmark-circle' | 'close-circle' | 'flame'; color: string; valor: number; texto: string }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icono} size={20} color={color} />
      <Text style={styles.statValor}>{valor}</Text>
      <Text style={styles.statTexto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.background },
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.md },
  titulo: { marginTop: spacing.sm, paddingHorizontal: 0 },
  segmento: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.border },
  segmentoOpcion: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.sm },
  segmentoActivo: { backgroundColor: colors.primarySoft },
  segmentoTexto: { fontWeight: '700', color: colors.textMuted },
  tarjeta: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, ...shadow },
  filaGrande: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xs },
  porcentaje: { fontSize: 48, fontWeight: '800', letterSpacing: -1 },
  barra: { height: 10, backgroundColor: colors.surfaceAlt, borderRadius: 5, overflow: 'hidden', marginTop: spacing.sm },
  barraFina: { height: 6, backgroundColor: colors.surfaceAlt, borderRadius: 3, overflow: 'hidden', marginVertical: 4 },
  barraRelleno: { height: '100%', borderRadius: 5 },
  stats: { flexDirection: 'row', marginTop: spacing.lg },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValor: { fontSize: 22, fontWeight: '800', color: colors.text },
  statTexto: { fontSize: 12, color: colors.textMuted },
  grafico: { flexDirection: 'row', height: 130, alignItems: 'flex-end', gap: 3 },
  columna: { flex: 1, alignItems: 'center', height: '100%' },
  columnaArea: { flex: 1, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  columnaBarra: { width: '70%', maxWidth: 28, borderRadius: 4, minHeight: 3 },
  columnaEtiqueta: { fontSize: 10, color: colors.textSoft, marginTop: 4, height: 13 },
  medFila: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', paddingVertical: spacing.sm },
  medCabecera: { flexDirection: 'row', alignItems: 'center' },
  medPct: { fontSize: 15, fontWeight: '800' },
  sinOmitidas: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  omitida: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  omitidaFranja: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  botonCorregir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  botonCorregirTexto: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
  nota: { fontSize: 12, color: colors.textSoft, textAlign: 'center', marginTop: spacing.xs, paddingHorizontal: spacing.lg },
});

