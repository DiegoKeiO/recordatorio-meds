import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { estadoTratamiento, resumenDias } from '../domain/horario';
import type { Medicamento } from '../domain/tipos';
import { alpha, colors, font, radius, shadow, spacing } from '../theme';
import { BotonIcono, Etiqueta } from './ui';

const COLOR_ESTADO = {
  activo: colors.success,
  continuo: colors.primary,
  'por-iniciar': colors.warning,
  finalizado: colors.textSoft,
};

export function TarjetaMedicamento({
  med,
  hoy,
  onVer,
  onEditar,
  onEliminar,
}: {
  med: Medicamento;
  hoy: Date;
  onVer: () => void;
  onEditar: () => void;
  onEliminar: () => void;
}) {
  const estado = estadoTratamiento(med, hoy);
  const finalizado = estado.tipo === 'finalizado';
  return (
    <Pressable onPress={onVer} style={({ pressed }) => [styles.tarjeta, finalizado && { opacity: 0.65 }, pressed && { opacity: 0.9 }]}>
      <View style={[styles.franja, { backgroundColor: med.color }]} />
      <View style={[styles.icono, { backgroundColor: alpha(med.color, 0.12) }]}>
        <Ionicons name="medkit" size={22} color={med.color} />
      </View>

      <View style={styles.cuerpo}>
        <Text style={font.h3} numberOfLines={1}>
          {med.nombre}
        </Text>
        {med.dosis ? (
          <Text style={font.small} numberOfLines={1}>
            {med.dosis}
          </Text>
        ) : null}
        <View style={styles.linea}>
          <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
          <Text style={styles.lineaTexto} numberOfLines={1}>
            {resumenDias(med.diasSemana)}
          </Text>
        </View>
        <View style={styles.linea}>
          <Ionicons name="time-outline" size={13} color={colors.textMuted} />
          <Text style={styles.lineaTexto} numberOfLines={1}>
            {med.horarios.join(' · ')}
          </Text>
        </View>
        <View style={{ marginTop: spacing.sm }}>
          <Etiqueta texto={estado.texto} color={COLOR_ESTADO[estado.tipo]} />
        </View>
      </View>

      <View style={styles.acciones}>
        <BotonIcono icono="eye-outline" etiqueta={`Ver ${med.nombre}`} onPress={onVer} color={colors.primary} fondo={colors.primarySoft} tamano={34} />
        <BotonIcono icono="create-outline" etiqueta={`Modificar ${med.nombre}`} onPress={onEditar} color={colors.warning} fondo={colors.warningSoft} tamano={34} />
        <BotonIcono icono="trash-outline" etiqueta={`Eliminar ${med.nombre}`} onPress={onEliminar} color={colors.danger} fondo={colors.dangerSoft} tamano={34} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    paddingLeft: spacing.lg + 4,
    marginBottom: spacing.md,
    gap: spacing.md,
    overflow: 'hidden',
    ...shadow,
  },
  franja: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  icono: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cuerpo: { flex: 1, minWidth: 0 },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  lineaTexto: { fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  acciones: { justifyContent: 'center', gap: 6 },
});
