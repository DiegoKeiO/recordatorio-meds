import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { EstadoToma, Toma } from '../domain/tipos';
import { alpha, colors, font, radius, spacing } from '../theme';

/** Fila de una toma en la agenda del día (hora + medicamento + estado). */
export function FilaToma({
  toma,
  estado,
  onPress,
  onAlternar,
  ultima,
}: {
  toma: Toma;
  estado: EstadoToma;
  onPress?: () => void;
  onAlternar?: () => void;
  ultima?: boolean;
}) {
  const m = toma.medicamento;
  const icono = { tomada: 'checkmark-circle', pasada: 'alert-circle-outline', omitida: 'close-circle', pendiente: 'ellipse-outline' }[estado] as
    | 'checkmark-circle'
    | 'alert-circle-outline'
    | 'close-circle'
    | 'ellipse-outline';
  const colorIcono = { tomada: colors.success, pasada: colors.warning, omitida: colors.danger, pendiente: colors.textSoft }[estado];
  return (
    <View style={styles.fila}>
      <View style={styles.columnaHora}>
        <Text style={styles.hora}>{toma.hora}</Text>
        {!ultima ? <View style={styles.linea} /> : null}
      </View>
      <Pressable onPress={onPress} style={({ pressed }) => [styles.tarjeta, { backgroundColor: alpha(m.color, 0.08), borderLeftColor: m.color }, pressed && { opacity: 0.85 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[font.h3, estado === 'tomada' && styles.tachado]} numberOfLines={1}>
            {m.nombre}
          </Text>
          <Text style={font.small} numberOfLines={2}>
            {estado === 'omitida' ? 'No registrada · ' : ''}
            {[m.dosis, m.notas].filter(Boolean).join(' · ') || 'Sin indicaciones'}
          </Text>
        </View>
        <Pressable hitSlop={10} onPress={onAlternar} disabled={!onAlternar} accessibilityLabel={estado === 'tomada' ? 'Marcar como no tomada' : 'Marcar como tomada'}>
          <Ionicons name={icono} size={26} color={colorIcono} />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', gap: spacing.md },
  columnaHora: { width: 48, alignItems: 'center' },
  hora: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: spacing.md },
  linea: { flex: 1, width: 2, backgroundColor: colors.border, marginTop: 6, borderRadius: 1 },
  tarjeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  tachado: { textDecorationLine: 'line-through', color: colors.textMuted },
});
