// Selector de fecha u hora que funciona en Android (diálogo nativo) e iOS (hoja inferior).
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { Boton } from './ui';

type Modo = 'date' | 'time';

export function useSelectorFechaHora() {
  const [ios, setIos] = useState<{ modo: Modo; valor: Date; alElegir: (d: Date) => void } | null>(null);

  const abrir = (modo: Modo, valor: Date, alElegir: (d: Date) => void) => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: valor,
        mode: modo,
        is24Hour: true,
        onChange: (e: DateTimePickerEvent, d?: Date) => {
          if (e.type === 'set' && d) alElegir(d);
        },
      });
    } else {
      setIos({ modo, valor, alElegir });
    }
  };

  const elemento =
    Platform.OS === 'ios' && ios ? (
      <HojaIOS
        modo={ios.modo}
        valorInicial={ios.valor}
        onCancelar={() => setIos(null)}
        onAceptar={(d) => {
          ios.alElegir(d);
          setIos(null);
        }}
      />
    ) : null;

  return { abrir, elemento };
}

function HojaIOS({
  modo,
  valorInicial,
  onCancelar,
  onAceptar,
}: {
  modo: Modo;
  valorInicial: Date;
  onCancelar: () => void;
  onAceptar: (d: Date) => void;
}) {
  const [valor, setValor] = useState(valorInicial);
  return (
    <Modal transparent animationType="slide" onRequestClose={onCancelar}>
      <Pressable style={styles.fondo} onPress={onCancelar} />
      <View style={styles.hoja}>
        <Text style={styles.titulo}>{modo === 'time' ? 'Elige la hora' : 'Elige la fecha'}</Text>
        <DateTimePicker
          value={valor}
          mode={modo}
          display={modo === 'time' ? 'spinner' : 'inline'}
          locale="es-PE"
          is24Hour
          accentColor={colors.primary}
          onChange={(_, d) => d && setValor(d)}
        />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Boton titulo="Cancelar" variante="secundario" onPress={onCancelar} style={{ flex: 1 }} />
          <Boton titulo="Listo" onPress={() => onAceptar(valor)} style={{ flex: 1 }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(15,42,46,0.35)' },
  hoja: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    paddingBottom: spacing.xxl + 10,
    gap: spacing.md,
  },
  titulo: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
});
