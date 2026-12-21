import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { FormularioMedicamento } from '../../../src/components/FormularioMedicamento';
import { EstadoVacio } from '../../../src/components/ui';
import { actualizarMedicamento, obtenerMedicamento } from '../../../src/data/db';
import type { Medicamento } from '../../../src/domain/tipos';
import { colors } from '../../../src/theme';

export default function EditarMedicamento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [med, setMed] = useState<Medicamento | null | undefined>(undefined);

  useEffect(() => {
    obtenerMedicamento(Number(id)).then(setMed);
  }, [id]);

  if (med === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (med === null) return <EstadoVacio icono="help-circle-outline" titulo="No encontrado" texto="Este medicamento ya no existe." />;

  const { id: _id, creadoEn: _c, ...inicial } = med;
  return (
    <FormularioMedicamento
      inicial={inicial}
      textoGuardar="Guardar cambios"
      onGuardar={async (m) => {
        try {
          await actualizarMedicamento(med.id, m);
          router.back();
        } catch (e) {
          console.error(e);
          Alert.alert('No se pudo guardar', 'Ocurrió un error al actualizar el medicamento.');
        }
      }}
    />
  );
}
