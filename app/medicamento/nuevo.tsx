import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { FormularioMedicamento, valoresIniciales } from '../../src/components/FormularioMedicamento';
import { crearMedicamento, listarMedicamentos } from '../../src/data/db';
import type { MedicamentoInput } from '../../src/domain/tipos';
import { MED_COLORS } from '../../src/theme';

export default function NuevoMedicamento() {
  const [valores, setValores] = useState<MedicamentoInput | null>(null);

  // Propone un color que aún no use otro medicamento.
  useEffect(() => {
    listarMedicamentos().then((meds) => {
      const usados = new Set(meds.map((m) => m.color));
      const libre = MED_COLORS.find((c) => !usados.has(c)) ?? MED_COLORS[meds.length % MED_COLORS.length];
      setValores({ ...valoresIniciales(), color: libre });
    });
  }, []);

  if (!valores) return null;

  return (
    <FormularioMedicamento
      inicial={valores}
      textoGuardar="Guardar medicamento"
      onGuardar={async (m) => {
        try {
          await crearMedicamento(m);
          router.back();
        } catch (e) {
          console.error(e);
          Alert.alert('No se pudo guardar', 'Ocurrió un error al guardar el medicamento. Inténtalo de nuevo.');
        }
      }}
    />
  );
}
