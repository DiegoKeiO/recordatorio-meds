// Componentes base reutilizables.
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { alpha, colors, font, radius, shadow, spacing } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma';

export function Boton({
  titulo,
  onPress,
  icono,
  variante = 'primario',
  cargando,
  deshabilitado,
  style,
  colorTexto,
}: {
  titulo: string;
  onPress: () => void;
  icono?: IconName;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
  colorTexto?: string;
}) {
  const fondo = {
    primario: colors.primary,
    secundario: colors.primarySoft,
    peligro: colors.dangerSoft,
    fantasma: 'transparent',
  }[variante];
  const texto =
    colorTexto ??
    {
      primario: colors.white,
      secundario: colors.primaryDark,
      peligro: colors.danger,
      fantasma: colors.primary,
    }[variante];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        styles.boton,
        { backgroundColor: fondo, opacity: deshabilitado ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}>
      {cargando ? (
        <ActivityIndicator color={texto} />
      ) : (
        <>
          {icono ? <Ionicons name={icono} size={20} color={texto} /> : null}
          <Text style={[styles.botonTexto, { color: texto }]}>{titulo}</Text>
        </>
      )}
    </Pressable>
  );
}

export function BotonIcono({
  icono,
  onPress,
  color = colors.textMuted,
  fondo = colors.surfaceAlt,
  etiqueta,
  tamano = 38,
}: {
  icono: IconName;
  onPress: () => void;
  color?: string;
  fondo?: string;
  etiqueta: string;
  tamano?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: fondo, alignItems: 'center', justifyContent: 'center' },
        pressed && { opacity: 0.7 },
      ]}>
      <Ionicons name={icono} size={tamano * 0.5} color={color} />
    </Pressable>
  );
}

export function Chip({
  texto,
  activo,
  onPress,
  color = colors.primary,
  icono,
}: {
  texto: string;
  activo?: boolean;
  onPress?: () => void;
  color?: string;
  icono?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.chip,
        activo ? { backgroundColor: color, borderColor: color } : { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && { opacity: 0.8 },
      ]}>
      {icono ? <Ionicons name={icono} size={14} color={activo ? colors.white : colors.textMuted} /> : null}
      <Text style={[styles.chipTexto, { color: activo ? colors.white : colors.text }]}>{texto}</Text>
    </Pressable>
  );
}

export function Etiqueta({ texto, color }: { texto: string; color: string }) {
  return (
    <View style={[styles.etiqueta, { backgroundColor: alpha(color, 0.12) }]}>
      <Text style={[styles.etiquetaTexto, { color }]}>{texto}</Text>
    </View>
  );
}

export function TituloSeccion({ titulo, derecha }: { titulo: string; derecha?: ReactNode }) {
  return (
    <View style={styles.tituloSeccion}>
      <Text style={font.h3}>{titulo}</Text>
      {derecha}
    </View>
  );
}

export function EstadoVacio({ icono, titulo, texto, children }: { icono: IconName; titulo: string; texto: string; children?: ReactNode }) {
  return (
    <View style={styles.vacio}>
      <View style={styles.vacioIcono}>
        <Ionicons name={icono} size={34} color={colors.primary} />
      </View>
      <Text style={[font.h3, { textAlign: 'center' }]}>{titulo}</Text>
      <Text style={[font.small, { textAlign: 'center', marginTop: 4 }]}>{texto}</Text>
      {children ? <View style={{ marginTop: spacing.lg, alignSelf: 'stretch' }}>{children}</View> : null}
    </View>
  );
}

export function FilaInfo({ icono, titulo, valor }: { icono: IconName; titulo: string; valor: ReactNode }) {
  return (
    <View style={styles.filaInfo}>
      <View style={styles.filaInfoIcono}>
        <Ionicons name={icono} size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={font.tiny}>{titulo.toUpperCase()}</Text>
        {typeof valor === 'string' ? <Text style={[font.body, { marginTop: 2 }]}>{valor}</Text> : valor}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, ...shadow },
  boton: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  botonTexto: { fontSize: 16, fontWeight: '700' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipTexto: { fontSize: 14, fontWeight: '600' },
  etiqueta: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  etiquetaTexto: { fontSize: 12, fontWeight: '700' },
  tituloSeccion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  vacio: { alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
  vacioIcono: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  filaInfo: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, alignItems: 'flex-start' },
  filaInfoIcono: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
