// Permisos necesarios para que la alarma suene con la app cerrada.
// - <AvisoPermisos />: aviso corto en Inicio, se puede descartar (vuelve solo si falta un permiso nuevo).
// - <ListaPermisos />: estado completo, en la pantalla de Ajustes.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAjustes } from '../hooks/useAjustes';
import { revisarPermisos, type ProblemaPermiso } from '../notificaciones/alarmas';
import { colors, radius, spacing } from '../theme';

function useProblemasPermisos() {
  const [problemas, setProblemas] = useState<ProblemaPermiso[] | null>(null);
  const revisar = useCallback(() => {
    revisarPermisos()
      .then(setProblemas)
      .catch(() => setProblemas([]));
  }, []);
  useEffect(() => {
    revisar();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && revisar());
    return () => sub.remove();
  }, [revisar]);
  return problemas;
}

export function AvisoPermisos() {
  const problemas = useProblemasPermisos();
  const { ajustes, cargado, guardar } = useAjustes();
  if (!problemas || !cargado) return null;
  const nuevos = problemas.filter((p) => !ajustes.avisosDescartados.includes(p.id));
  if (!nuevos.length) return null;

  const descartar = () => guardar({ avisosDescartados: Array.from(new Set([...ajustes.avisosDescartados, ...problemas.map((p) => p.id)])) });

  return (
    <View style={styles.aviso}>
      <Ionicons name="warning" size={20} color={colors.warning} />
      <Pressable style={{ flex: 1 }} onPress={() => router.push('/ajustes')}>
        <Text style={styles.avisoTitulo}>
          {nuevos.length === 1 ? 'Falta 1 permiso' : `Faltan ${nuevos.length} permisos`} para las alarmas
        </Text>
        <Text style={styles.avisoLink}>Revisar en Ajustes ›</Text>
      </Pressable>
      <Pressable onPress={descartar} hitSlop={10} accessibilityLabel="Descartar aviso" style={styles.descartar}>
        <Text style={styles.descartarTexto}>Descartar</Text>
      </Pressable>
    </View>
  );
}

const NOMBRES: Record<string, string> = {
  notificaciones: 'Notificaciones',
  alarmas: 'Alarmas exactas',
  'pantalla-completa': 'Pantalla completa',
  bateria: 'Sin restricción de batería',
};

export function ListaPermisos({ plataformaAndroid }: { plataformaAndroid: boolean }) {
  const problemas = useProblemasPermisos();
  if (!problemas) return null;
  const ids = plataformaAndroid ? Object.keys(NOMBRES) : ['notificaciones'];
  return (
    <View>
      {ids.map((id) => {
        const p = problemas.find((x) => x.id === id);
        return (
          <View key={id} style={styles.fila}>
            <Ionicons name={p ? 'close-circle' : 'checkmark-circle'} size={22} color={p ? colors.danger : colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={styles.filaTitulo}>{NOMBRES[id]}</Text>
              {p ? <Text style={styles.filaTexto}>{p.texto}</Text> : null}
            </View>
            {p ? (
              <Pressable style={styles.boton} onPress={() => p.corregir().catch(() => {})}>
                <Text style={styles.botonTexto}>Activar</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: '#F3DFAE',
  },
  avisoTitulo: { fontSize: 14, fontWeight: '700', color: colors.text },
  avisoLink: { fontSize: 13, color: colors.warning, fontWeight: '700', marginTop: 2 },
  descartar: { paddingHorizontal: 8, paddingVertical: 6 },
  descartarTexto: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  filaTitulo: { fontSize: 15, fontWeight: '600', color: colors.text },
  filaTexto: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  boton: { backgroundColor: colors.warning, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  botonTexto: { color: colors.white, fontWeight: '700', fontSize: 13 },
});
