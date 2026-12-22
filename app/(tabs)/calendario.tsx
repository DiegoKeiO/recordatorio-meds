import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Calendar, LocaleConfig } from 'react-native-calendars';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FilaToma } from '../../src/components/FilaToma';
import { EstadoVacio } from '../../src/components/ui';
import { desmarcarToma, registrarToma } from '../../src/data/db';
import {
  aClave, capitalizar, desdeClave, DIAS_CORTOS, formatoCorto, formatoLargo, hhmmAMinutos, inicioSemana, MESES, sumarDias,
} from '../../src/domain/fechas';
import { estadoDelDia, estadoDeToma, type EstadoDia } from '../../src/domain/cumplimiento';
import { tomasDelDia } from '../../src/domain/horario';
import type { EstadoToma, Toma } from '../../src/domain/tipos';
import { useAhora, useHoy } from '../../src/hooks/useHoy';
import { useMedicamentos, useTomasRegistradas } from '../../src/hooks/useMedicamentos';
import { alpha, colors, font, radius, shadow, spacing } from '../../src/theme';

LocaleConfig.locales.es = {
  monthNames: MESES.map(capitalizar),
  monthNamesShort: MESES.map((m) => capitalizar(m.slice(0, 3))),
  dayNames: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
  dayNamesShort: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
  today: 'Hoy',
};
LocaleConfig.defaultLocale = 'es';

type Vista = 'semana' | 'mes';

const COLOR_DIA: Partial<Record<EstadoDia, string>> = {
  completo: colors.success,
  parcial: colors.warning,
  omitido: colors.danger,
};

type MarcaDia = { dots?: { key: string; color: string }[]; estado?: EstadoDia; selected?: boolean };

/** Celda del calendario mensual: número del día coloreado según el cumplimiento + puntos por medicamento. */
function DiaMes({ date, state, marking, onPress }: { date?: { dateString: string; day: number }; state?: string; marking?: MarcaDia; onPress?: (d: any) => void }) {
  if (!date) return <View style={styles.diaMes} />;
  const colorEstado = marking?.estado ? COLOR_DIA[marking.estado] : undefined;
  const esHoy = state === 'today';
  const fuera = state === 'disabled';
  return (
    <Pressable onPress={() => onPress?.(date)} style={styles.diaMes}>
      <View
        style={[
          styles.diaMesCirculo,
          colorEstado && { backgroundColor: alpha(colorEstado, 0.16) },
          esHoy && { borderWidth: 2, borderColor: colors.primary },
          marking?.selected && { backgroundColor: colors.primary },
        ]}>
        <Text
          style={[
            styles.diaMesTexto,
            fuera && { color: colors.border },
            colorEstado && { color: colorEstado },
            esHoy && { color: colors.primary },
            marking?.selected && { color: colors.white },
          ]}>
          {date.day}
        </Text>
      </View>
      <View style={styles.diaMesPuntos}>
        {(marking?.dots ?? []).slice(0, 4).map((d) => (
          <View key={d.key} style={[styles.punto, { backgroundColor: d.color }]} />
        ))}
      </View>
    </Pressable>
  );
}

function Leyenda() {
  return (
    <View style={styles.leyenda}>
      {[
        { c: colors.success, t: 'Todo tomado' },
        { c: colors.warning, t: 'Parcial' },
        { c: colors.danger, t: 'Omitido' },
      ].map((l) => (
        <View key={l.t} style={styles.leyendaItem}>
          <View style={[styles.punto, { backgroundColor: l.c, width: 8, height: 8, borderRadius: 4 }]} />
          <Text style={styles.leyendaTexto}>{l.t}</Text>
        </View>
      ))}
    </View>
  );
}

export default function CalendarioPantalla() {
  const hoy = useHoy();
  const ahora = useAhora();
  const { meds } = useMedicamentos();

  const [vista, setVista] = useState<Vista>('semana');
  const [seleccion, setSeleccion] = useState(hoy);
  const [semana, setSemana] = useState(() => inicioSemana(desdeClave(hoy)));
  const [mes, setMes] = useState(() => hoy.slice(0, 8) + '01');
  const [reinicioMes, setReinicioMes] = useState(0);

  // Si cambia el día (medianoche) y estábamos viendo "hoy", avanzar a la nueva fecha.
  const hoyAnterior = useRef(hoy);
  useEffect(() => {
    if (hoyAnterior.current !== hoy) {
      setSeleccion((s) => (s === hoyAnterior.current ? hoy : s));
      setSemana((w) => (aClave(w) === aClave(inicioSemana(desdeClave(hoyAnterior.current))) ? inicioSemana(desdeClave(hoy)) : w));
      hoyAnterior.current = hoy;
    }
  }, [hoy]);

  const irAHoy = () => {
    setSeleccion(hoy);
    setSemana(inicioSemana(desdeClave(hoy)));
    setMes(hoy.slice(0, 8) + '01');
    setReinicioMes((n) => n + 1);
  };

  const seleccionar = (clave: string) => {
    setSeleccion(clave);
    setSemana(inicioSemana(desdeClave(clave)));
  };

  // ---- Datos de la semana visible ----
  const diasSemana = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(semana, i)), [semana]);
  const tomasSemana = useMemo(() => diasSemana.map((d) => tomasDelDia(meds, d)), [diasSemana, meds]);
  const horasSemana = useMemo(() => {
    const set = new Set<string>();
    tomasSemana.forEach((l) => l.forEach((t) => set.add(t.hora)));
    return [...set].sort((a, b) => hhmmAMinutos(a) - hhmmAMinutos(b));
  }, [tomasSemana]);

  // ---- Rango para consultar tomas registradas (cubre semana y mes visibles) ----
  const finMes = useMemo(() => {
    const d = desdeClave(mes);
    return aClave(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  }, [mes]);
  const desde = [aClave(diasSemana[0]), mes, seleccion].sort()[0];
  const hasta = [aClave(diasSemana[6]), finMes, seleccion].sort()[2];
  const tomadas = useTomasRegistradas(desde, hasta);

  // ---- Marcas del calendario mensual ----
  const marcas = useMemo(() => {
    const res: Record<string, MarcaDia> = {};
    const d0 = desdeClave(mes);
    const ultimo = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
    for (let i = 0; i < ultimo; i++) {
      const dia = sumarDias(d0, i);
      const tomas = tomasDelDia(meds, dia);
      if (!tomas.length) continue;
      const colores = Array.from(new Set(tomas.map((t) => t.medicamento.color))).slice(0, 4);
      res[aClave(dia)] = {
        dots: colores.map((c, k) => ({ key: `${c}-${k}`, color: c })),
        estado: estadoDelDia(meds, dia, tomadas, ahora),
      };
    }
    res[seleccion] = { ...(res[seleccion] ?? {}), selected: true };
    return res;
  }, [mes, meds, seleccion, tomadas, ahora]);

  // ---- Agenda del día seleccionado ----
  const diaSel = desdeClave(seleccion);
  const agenda = useMemo(() => tomasDelDia(meds, desdeClave(seleccion)), [meds, seleccion]);
  const estadoDe = (t: Toma): EstadoToma => {
    const e = estadoDeToma(t, tomadas, ahora);
    // Tomas anteriores a registrar el medicamento no se cuentan como omitidas
    return e === 'omitida' && t.cuando.getTime() < Date.parse(t.medicamento.creadoEn) ? 'pasada' : e;
  };
  const alternar = (t: Toma) => {
    const e = estadoDe(t);
    if (e === 'tomada') desmarcarToma(t.medicamento.id, t.fecha, t.hora);
    else if (t.cuando.getTime() - ahora.getTime() < 60 * 60000) registrarToma(t.medicamento.id, t.fecha, t.hora);
  };

  const rangoSemana = `${formatoCorto(diasSemana[0], false)} – ${formatoCorto(diasSemana[6])}`;

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScrollView contentContainerStyle={styles.contenido}>
        <View style={styles.cabecera}>
          <Text style={font.h1}>Calendario</Text>
          <Pressable style={styles.botonHoy} onPress={irAHoy}>
            <Ionicons name="today-outline" size={16} color={colors.primaryDark} />
            <Text style={styles.botonHoyTexto}>Hoy</Text>
          </Pressable>
        </View>

        <View style={styles.segmento}>
          {(['semana', 'mes'] as Vista[]).map((v) => (
            <Pressable key={v} style={[styles.segmentoOpcion, vista === v && styles.segmentoActivo]} onPress={() => setVista(v)}>
              <Text style={[styles.segmentoTexto, vista === v && { color: colors.primaryDark }]}>{v === 'semana' ? 'Semana' : 'Mes'}</Text>
            </Pressable>
          ))}
        </View>

        {vista === 'semana' ? (
          <View style={styles.tarjeta}>
            <View style={styles.navSemana}>
              <Pressable hitSlop={10} onPress={() => setSemana(sumarDias(semana, -7))}>
                <Ionicons name="chevron-back" size={22} color={colors.primary} />
              </Pressable>
              <Text style={font.h3}>{rangoSemana}</Text>
              <Pressable hitSlop={10} onPress={() => setSemana(sumarDias(semana, 7))}>
                <Ionicons name="chevron-forward" size={22} color={colors.primary} />
              </Pressable>
            </View>

            {/* Tira de días */}
            <View style={styles.fila}>
              <View style={styles.colHora} />
              {diasSemana.map((d) => {
                const clave = aClave(d);
                const esHoy = clave === hoy;
                const sel = clave === seleccion;
                const colorEstado = COLOR_DIA[estadoDelDia(meds, d, tomadas, ahora)];
                return (
                  <Pressable key={clave} style={styles.colDia} onPress={() => seleccionar(clave)}>
                    <Text style={[styles.diaNombre, esHoy && { color: colors.primary }]}>{DIAS_CORTOS[d.getDay()]}</Text>
                    <View
                      style={[
                        styles.diaNumero,
                        colorEstado && { backgroundColor: alpha(colorEstado, 0.16) },
                        esHoy && styles.diaHoy,
                        sel && styles.diaSel,
                      ]}>
                      <Text
                        style={[
                          styles.diaNumeroTexto,
                          colorEstado && { color: colorEstado },
                          esHoy && { color: colors.primary },
                          sel && { color: colors.white },
                        ]}>
                        {d.getDate()}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Horario semanal */}
            {horasSemana.length === 0 ? (
              <Text style={[font.small, { textAlign: 'center', paddingVertical: spacing.lg }]}>Sin tomas esta semana</Text>
            ) : (
              horasSemana.map((h) => (
                <View key={h} style={[styles.fila, styles.filaHorario]}>
                  <Text style={[styles.colHora, styles.textoHora]}>{h}</Text>
                  {diasSemana.map((d, i) => {
                    const clave = aClave(d);
                    const aqui = tomasSemana[i].filter((t) => t.hora === h);
                    return (
                      <Pressable key={clave} style={[styles.colDia, styles.celda, clave === seleccion && styles.celdaSel]} onPress={() => seleccionar(clave)}>
                        {aqui.slice(0, 3).map((t) => {
                          const e = estadoDe(t);
                          return (
                            <View
                              key={t.medicamento.id}
                              style={[
                                styles.pastilla,
                                { backgroundColor: e === 'tomada' ? alpha(t.medicamento.color, 0.3) : t.medicamento.color },
                                e === 'omitida' && { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger },
                              ]}>
                              <Text style={[styles.pastillaTexto, e === 'omitida' && { color: colors.danger }]}>
                                {e === 'tomada' ? '✓' : e === 'omitida' ? '✕' : t.medicamento.nombre.charAt(0).toUpperCase()}
                              </Text>
                            </View>
                          );
                        })}
                        {aqui.length > 3 ? <Text style={styles.mas}>+{aqui.length - 3}</Text> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))
            )}
            <Leyenda />
          </View>
        ) : (
          <View style={[styles.tarjeta, { paddingHorizontal: spacing.sm }]}>
            <Calendar
              key={reinicioMes}
              current={mes}
              firstDay={1}
              markedDates={marcas as any}
              dayComponent={DiaMes as any}
              onDayPress={(d) => setSeleccion(d.dateString)}
              onMonthChange={(m) => setMes(m.dateString.slice(0, 8) + '01')}
              enableSwipeMonths
              renderArrow={(dir: 'left' | 'right') => (
                <Ionicons name={dir === 'left' ? 'chevron-back' : 'chevron-forward'} size={22} color={colors.primary} />
              )}
              theme={{
                calendarBackground: colors.surface,
                todayTextColor: colors.primary,
                todayBackgroundColor: colors.primarySoft,
                selectedDayBackgroundColor: colors.primary,
                arrowColor: colors.primary,
                monthTextColor: colors.text,
                textMonthFontWeight: '700',
                textMonthFontSize: 17,
                textDayFontWeight: '600',
                textSectionTitleColor: colors.textSoft,
                dayTextColor: colors.text,
                textDisabledColor: colors.border,
              }}
            />
            <Leyenda />
          </View>
        )}

        {/* Agenda del día */}
        <View style={styles.agendaCabecera}>
          <View>
            <Text style={font.h2}>{seleccion === hoy ? 'Hoy' : capitalizar(formatoLargo(diaSel))}</Text>
            <Text style={font.small}>
              {agenda.length === 0 ? 'Sin tomas programadas' : `${agenda.length} ${agenda.length === 1 ? 'toma' : 'tomas'} · toca ✓ para registrar`}
            </Text>
          </View>
        </View>

        {agenda.length === 0 ? (
          <EstadoVacio icono="sunny-outline" titulo="Día libre" texto="No hay medicamentos programados para este día." />
        ) : (
          agenda.map((t, i) => (
            <FilaToma
              key={`${t.medicamento.id}-${t.hora}`}
              toma={t}
              estado={estadoDe(t)}
              ultima={i === agenda.length - 1}
              onPress={() => router.push({ pathname: '/medicamento/[id]', params: { id: String(t.medicamento.id) } })}
              onAlternar={() => alternar(t)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.background },
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  botonHoy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  botonHoyTexto: { color: colors.primaryDark, fontWeight: '700' },
  segmento: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 4,
    marginVertical: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentoOpcion: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.sm },
  segmentoActivo: { backgroundColor: colors.primarySoft },
  segmentoTexto: { fontWeight: '700', color: colors.textMuted },
  tarjeta: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, ...shadow },
  navSemana: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xs, marginBottom: spacing.md },
  fila: { flexDirection: 'row', alignItems: 'center' },
  filaHorario: { borderTopWidth: 1, borderTopColor: colors.border, minHeight: 40 },
  colHora: { width: 44 },
  textoHora: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  colDia: { flex: 1, alignItems: 'center' },
  diaNombre: { fontSize: 11, fontWeight: '700', color: colors.textSoft },
  diaNumero: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 4, marginBottom: spacing.sm },
  diaHoy: { borderWidth: 2, borderColor: colors.primary },
  diaMes: { alignItems: 'center', width: 40, paddingVertical: 2 },
  diaMesCirculo: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  diaMesTexto: { fontSize: 15, fontWeight: '600', color: colors.text },
  diaMesPuntos: { flexDirection: 'row', gap: 2, height: 6, marginTop: 2 },
  punto: { width: 5, height: 5, borderRadius: 3 },
  leyenda: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs },
  leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leyendaTexto: { fontSize: 12, color: colors.textMuted },
  diaSel: { backgroundColor: colors.primary },
  diaNumeroTexto: { fontSize: 15, fontWeight: '700', color: colors.text },
  celda: { alignSelf: 'stretch', justifyContent: 'center', gap: 2, paddingVertical: 4 },
  celdaSel: { backgroundColor: alpha(colors.primary, 0.06) },
  pastilla: { width: 22, height: 16, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  pastillaTexto: { color: colors.white, fontSize: 10, fontWeight: '800' },
  mas: { fontSize: 9, color: colors.textMuted, fontWeight: '700' },
  agendaCabecera: { marginTop: spacing.xl, marginBottom: spacing.md },
});
