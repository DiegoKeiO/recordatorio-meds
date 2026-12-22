// Muestra la foto del medicamento o, si no tiene, el ícono de su presentación.
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { infoForma } from '../domain/formas';
import type { Medicamento } from '../domain/tipos';
import { alpha } from '../theme';

export function IconoMedicamento({
  med,
  tamano = 44,
  fondo,
  colorIcono,
  style,
}: {
  med: Pick<Medicamento, 'forma' | 'foto' | 'color'>;
  tamano?: number;
  /** Color de fondo cuando no hay foto (por defecto, el color del medicamento suavizado). */
  fondo?: string;
  colorIcono?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const radio = Math.round(tamano * 0.3);
  if (med.foto) {
    return <Image source={{ uri: med.foto }} style={[{ width: tamano, height: tamano, borderRadius: radio }, style as object]} contentFit="cover" />;
  }
  return (
    <View
      style={[
        { width: tamano, height: tamano, borderRadius: radio, backgroundColor: fondo ?? alpha(med.color, 0.12), alignItems: 'center', justifyContent: 'center' },
        style,
      ]}>
      <MaterialCommunityIcons name={infoForma(med.forma).icono} size={tamano * 0.52} color={colorIcono ?? med.color} />
    </View>
  );
}
