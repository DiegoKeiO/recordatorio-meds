// Tarjeta que avisa si falta algún ajuste para que la alarma suene con la app cerrada.
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { revisarPermisos, type ProblemaPermiso } from '../notificaciones/alarmas';
import { colors, radius, spacing } from '../theme';

export function AvisoPermisos() {
  const [problemas, setProblemas] = useState<ProblemaPermiso[]>([]);

  const revisar = useCallback(() => {
    revisarPermisos().then(setProblemas).catch(() => setProblemas([]));
  }, []);

  useEffect(() => {
    revisar();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && revisar());
    return () => sub.remove();
  }, [revisar]);

  if (!problemas.length) return null;

  return (
    <View style={styles.caja}>
      <View style={styles.cabecera}>
        <Ionicons name="warning" size={20} color={colors.warning} />
        <Text style={styles.titulo}>Para que la alarma suene con la app cerrada</Text>
      </View>
      {problemas.map((p) => (
        <View key={p.id} style={styles.fila}>
          <View style={{ flex: 1 }}>
            <Text style={styles.problema}>{p.titulo}</Text>
            <Text style={styles.texto}>{p.texto}</Text>
          </View>
          <Pressable style={styles.boton} onPress={() => p.corregir().catch(() => {})}>
            <Text style={styles.botonTexto}>Activar</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: '#F3DFAE',
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  titulo: { fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  problema: { fontSize: 14, fontWeight: '700', color: colors.text },
  texto: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  boton: { backgroundColor: colors.warning, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  botonTexto: { color: colors.white, fontWeight: '700', fontSize: 13 },
});
