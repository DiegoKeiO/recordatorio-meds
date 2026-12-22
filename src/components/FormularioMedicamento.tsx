import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { aClave, desdeClave, formatoCorto, formatoLargo, hoyClave, sumarDias, capitalizar } from '../domain/fechas';
import { generarHorarios, ordenarHorarios } from '../domain/horario';
import { guardarFoto } from '../data/fotos';
import { FORMAS, infoForma } from '../domain/formas';
import type { MedicamentoInput } from '../domain/tipos';
import { MED_COLORS, colors, font, radius, shadow, spacing } from '../theme';
import { useSelectorFechaHora } from './SelectorFechaHora';
import { Boton, Chip } from './ui';

const DIAS = [
  { n: 1, l: 'L' }, { n: 2, l: 'M' }, { n: 3, l: 'X' }, { n: 4, l: 'J' },
  { n: 5, l: 'V' }, { n: 6, l: 'S' }, { n: 0, l: 'D' },
];
const DURACIONES = [5, 7, 10, 14, 30];
const INTERVALOS = [4, 6, 8, 12, 24];
const NOTAS_RAPIDAS = ['En ayunas', 'Después de comer', 'Con un vaso de agua', 'Antes de dormir', 'No tomar con leche'];

export const valoresIniciales = (): MedicamentoInput => ({
  nombre: '',
  dosis: '',
  fechaInicio: hoyClave(),
  duracionDias: 7,
  diasSemana: [0, 1, 2, 3, 4, 5, 6],
  horarios: ['08:00'],
  notas: '',
  color: MED_COLORS[0],
  forma: 'pastilla',
  foto: null,
});

type Errores = Partial<Record<'nombre' | 'duracion' | 'dias' | 'horarios', string>>;

export function FormularioMedicamento({
  inicial,
  textoGuardar,
  onGuardar,
}: {
  inicial: MedicamentoInput;
  textoGuardar: string;
  onGuardar: (m: MedicamentoInput) => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const selector = useSelectorFechaHora();
  const [m, setM] = useState<MedicamentoInput>(inicial);
  const [continuo, setContinuo] = useState(inicial.duracionDias === null);
  const [duracionTexto, setDuracionTexto] = useState(String(inicial.duracionDias ?? 7));
  const [errores, setErrores] = useState<Errores>({});
  const [guardando, setGuardando] = useState(false);

  const set = <K extends keyof MedicamentoInput>(k: K, v: MedicamentoInput[K]) => setM((p) => ({ ...p, [k]: v }));

  const duracion = continuo ? null : parseInt(duracionTexto, 10) || 0;
  const fin = useMemo(() => (duracion && duracion > 0 ? sumarDias(desdeClave(m.fechaInicio), duracion - 1) : null), [duracion, m.fechaInicio]);

  const alternarDia = (n: number) =>
    set('diasSemana', m.diasSemana.includes(n) ? m.diasSemana.filter((d) => d !== n) : [...m.diasSemana, n]);

  const agregarHora = () => {
    const base = new Date();
    base.setMinutes(0, 0, 0);
    selector.abrir('time', base, (d) => {
      const h = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      set('horarios', ordenarHorarios([...m.horarios, h]));
    });
  };

  const cambiarHora = (anterior: string) => {
    const [hh, mm] = anterior.split(':').map(Number);
    const base = new Date();
    base.setHours(hh, mm, 0, 0);
    selector.abrir('time', base, (d) => {
      const h = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      set('horarios', ordenarHorarios(m.horarios.map((x) => (x === anterior ? h : x))));
    });
  };

  const repartir = (cada: number) => set('horarios', generarHorarios(m.horarios[0] ?? '08:00', cada));

  const agregarNota = (n: string) => {
    if (m.notas.toLowerCase().includes(n.toLowerCase())) return;
    set('notas', m.notas.trim() ? `${m.notas.trim()}. ${n}` : n);
  };

  const elegirFoto = async (origen: 'camara' | 'galeria') => {
    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 };
    if (origen === 'camara') {
      const permiso = await ImagePicker.requestCameraPermissionsAsync();
      if (!permiso.granted) {
        Alert.alert('Sin permiso de cámara', 'Activa el permiso de cámara para la app en los ajustes del teléfono.');
        return;
      }
    }
    const r = origen === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
    if (!r.canceled && r.assets[0]) set('foto', r.assets[0].uri);
  };

  const guardar = async () => {
    const e: Errores = {};
    if (!m.nombre.trim()) e.nombre = 'Escribe el nombre del medicamento.';
    if (!continuo && (!duracion || duracion < 1 || duracion > 3650)) e.duracion = 'Indica una duración entre 1 y 3650 días.';
    if (m.diasSemana.length === 0) e.dias = 'Elige al menos un día de la semana.';
    if (m.horarios.length === 0) e.horarios = 'Agrega al menos un horario.';
    setErrores(e);
    if (Object.keys(e).length) return;
    setGuardando(true);
    try {
      const foto = m.foto ? guardarFoto(m.foto) : null; // copia la foto a la carpeta de la app
      await onGuardar({ ...m, foto, duracionDias: duracion, horarios: ordenarHorarios(m.horarios) });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        {/* --- Medicamento --- */}
        <Seccion icono="medkit-outline" titulo="Medicamento">
          <Campo etiqueta="Nombre *" error={errores.nombre}>
            <TextInput
              style={[styles.input, errores.nombre && styles.inputError]}
              value={m.nombre}
              onChangeText={(t) => set('nombre', t)}
              placeholder="Ej. Amoxicilina"
              placeholderTextColor={colors.textSoft}
              maxLength={60}
            />
          </Campo>
          <Campo etiqueta="Presentación">
            <View style={styles.formas}>
              {FORMAS.map((f) => {
                const activa = m.forma === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => set('forma', f.id)}
                    style={[styles.forma, activa && { borderColor: m.color, backgroundColor: `${m.color}14` }]}>
                    <MaterialCommunityIcons name={f.icono} size={24} color={activa ? m.color : colors.textMuted} />
                    <Text style={[styles.formaTexto, activa && { color: m.color, fontWeight: '700' }]}>{f.nombre}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Campo>
          <Campo etiqueta="Dosis">
            <TextInput
              style={styles.input}
              value={m.dosis}
              onChangeText={(t) => set('dosis', t)}
              placeholder={infoForma(m.forma).ejemploDosis}
              placeholderTextColor={colors.textSoft}
              maxLength={60}
            />
          </Campo>
          <Campo etiqueta="Foto de la caja o pastilla (opcional)">
            {m.foto ? (
              <View style={styles.fotoFila}>
                <Image source={{ uri: m.foto }} style={styles.foto} contentFit="cover" />
                <View style={{ flex: 1, gap: spacing.sm }}>
                  <Boton
                    titulo="Cambiar"
                    icono="camera-outline"
                    variante="secundario"
                    onPress={() =>
                      Alert.alert('Cambiar foto', undefined, [
                        { text: 'Tomar foto', onPress: () => elegirFoto('camara') },
                        { text: 'Elegir de la galería', onPress: () => elegirFoto('galeria') },
                        { text: 'Cancelar', style: 'cancel' },
                      ])
                    }
                  />
                  <Boton titulo="Quitar" icono="trash-outline" variante="peligro" onPress={() => set('foto', null)} />
                </View>
              </View>
            ) : (
              <View style={styles.fotoBotones}>
                <Pressable style={styles.fotoBoton} onPress={() => elegirFoto('camara')}>
                  <Ionicons name="camera-outline" size={22} color={colors.primary} />
                  <Text style={styles.fotoBotonTexto}>Tomar foto</Text>
                </Pressable>
                <Pressable style={styles.fotoBoton} onPress={() => elegirFoto('galeria')}>
                  <Ionicons name="images-outline" size={22} color={colors.primary} />
                  <Text style={styles.fotoBotonTexto}>Galería</Text>
                </Pressable>
              </View>
            )}
            <Text style={styles.ayuda}>Ayuda a reconocer el medicamento cuando suena la alarma.</Text>
          </Campo>
          <Campo etiqueta="Color">
            <View style={styles.colores}>
              {MED_COLORS.map((c) => (
                <Pressable key={c} onPress={() => set('color', c)} accessibilityLabel={`Color ${c}`} style={[styles.color, { backgroundColor: c }, m.color === c && styles.colorActivo]}>
                  {m.color === c ? <Ionicons name="checkmark" size={18} color={colors.white} /> : null}
                </Pressable>
              ))}
            </View>
          </Campo>
        </Seccion>

        {/* --- Periodo --- */}
        <Seccion icono="calendar-outline" titulo="Periodo de consumo">
          <Campo etiqueta="Fecha de inicio">
            <Pressable style={styles.selector} onPress={() => selector.abrir('date', desdeClave(m.fechaInicio), (d) => set('fechaInicio', aClave(d)))}>
              <Ionicons name="calendar" size={18} color={colors.primary} />
              <Text style={font.body}>{capitalizar(formatoLargo(desdeClave(m.fechaInicio)))}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.textSoft} style={{ marginLeft: 'auto' }} />
            </Pressable>
          </Campo>

          <View style={styles.segmento}>
            {[
              { v: false, t: 'Número de días' },
              { v: true, t: 'Uso continuo' },
            ].map((o) => (
              <Pressable key={o.t} onPress={() => setContinuo(o.v)} style={[styles.segmentoOpcion, continuo === o.v && styles.segmentoActivo]}>
                <Text style={[styles.segmentoTexto, continuo === o.v && { color: colors.primaryDark }]}>{o.t}</Text>
              </Pressable>
            ))}
          </View>

          {!continuo ? (
            <Campo etiqueta="Duración (días)" error={errores.duracion}>
              <View style={styles.stepper}>
                <Pressable style={styles.stepperBtn} onPress={() => setDuracionTexto(String(Math.max(1, (duracion || 1) - 1)))}>
                  <Ionicons name="remove" size={20} color={colors.primary} />
                </Pressable>
                <TextInput
                  style={[styles.input, styles.stepperInput, errores.duracion && styles.inputError]}
                  value={duracionTexto}
                  onChangeText={(t) => setDuracionTexto(t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  maxLength={4}
                />
                <Pressable style={styles.stepperBtn} onPress={() => setDuracionTexto(String((duracion || 0) + 1))}>
                  <Ionicons name="add" size={20} color={colors.primary} />
                </Pressable>
              </View>
              <View style={styles.filaChips}>
                {DURACIONES.map((d) => (
                  <Chip key={d} texto={`${d} días`} activo={duracion === d} onPress={() => setDuracionTexto(String(d))} />
                ))}
              </View>
              {fin ? <Text style={styles.ayuda}>Termina el {formatoLargo(fin)} ({formatoCorto(fin)})</Text> : null}
            </Campo>
          ) : (
            <Text style={styles.ayuda}>Sin fecha de fin. Podrás eliminarlo o editarlo cuando quieras.</Text>
          )}
        </Seccion>

        {/* --- Frecuencia semanal --- */}
        <Seccion icono="repeat-outline" titulo="Frecuencia semanal" error={errores.dias}>
          <View style={styles.dias}>
            {DIAS.map((d) => {
              const activo = m.diasSemana.includes(d.n);
              return (
                <Pressable key={d.n} onPress={() => alternarDia(d.n)} style={[styles.dia, activo && { backgroundColor: m.color, borderColor: m.color }]}>
                  <Text style={[styles.diaTexto, activo && { color: colors.white }]}>{d.l}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.filaChips}>
            <Chip texto="Todos los días" onPress={() => set('diasSemana', [0, 1, 2, 3, 4, 5, 6])} activo={m.diasSemana.length === 7} />
            <Chip texto="Lun a Vie" onPress={() => set('diasSemana', [1, 2, 3, 4, 5])} activo={m.diasSemana.length === 5 && !m.diasSemana.includes(0) && !m.diasSemana.includes(6)} />
            <Chip texto="Fines de semana" onPress={() => set('diasSemana', [0, 6])} activo={m.diasSemana.length === 2 && m.diasSemana.includes(0) && m.diasSemana.includes(6)} />
          </View>
        </Seccion>

        {/* --- Frecuencia diaria --- */}
        <Seccion icono="alarm-outline" titulo="Horarios del día" error={errores.horarios}>
          <View style={styles.filaChips}>
            {m.horarios.map((h) => (
              <View key={h} style={styles.hora}>
                <Pressable onPress={() => cambiarHora(h)} hitSlop={4}>
                  <Text style={styles.horaTexto}>{h}</Text>
                </Pressable>
                <Pressable onPress={() => set('horarios', m.horarios.filter((x) => x !== h))} hitSlop={8} accessibilityLabel={`Quitar ${h}`}>
                  <Ionicons name="close-circle" size={18} color={colors.textSoft} />
                </Pressable>
              </View>
            ))}
            <Pressable style={styles.horaAgregar} onPress={agregarHora}>
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Agregar hora</Text>
            </Pressable>
          </View>
          <Text style={[styles.ayuda, { marginTop: spacing.md }]}>
            Repartir automáticamente desde {m.horarios[0] ?? '08:00'}:
          </Text>
          <View style={styles.filaChips}>
            {INTERVALOS.map((c) => (
              <Chip key={c} texto={c === 24 ? '1 vez al día' : `Cada ${c} h`} onPress={() => repartir(c)} icono="git-commit-outline" />
            ))}
          </View>
        </Seccion>

        {/* --- Notas --- */}
        <Seccion icono="document-text-outline" titulo="Indicaciones / notas">
          <TextInput
            style={[styles.input, styles.textarea]}
            value={m.notas}
            onChangeText={(t) => set('notas', t)}
            placeholder="Ej. Tomar en ayunas, 30 minutos antes del desayuno"
            placeholderTextColor={colors.textSoft}
            multiline
            maxLength={300}
          />
          <View style={styles.filaChips}>
            {NOTAS_RAPIDAS.map((n) => (
              <Chip key={n} texto={n} icono="add" onPress={() => agregarNota(n)} />
            ))}
          </View>
        </Seccion>
      </ScrollView>

      <View style={[styles.pie, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        {Object.keys(errores).length ? <Text style={styles.errorPie}>Revisa los campos marcados.</Text> : null}
        <Boton titulo={textoGuardar} icono="checkmark-circle" onPress={guardar} cargando={guardando} />
      </View>
      {selector.elemento}
    </KeyboardAvoidingView>
  );
}

function Seccion({ icono, titulo, error, children }: { icono: ComponentProps<typeof Ionicons>['name']; titulo: string; error?: string; children: ReactNode }) {
  return (
    <View style={[styles.seccion, error && { borderColor: colors.danger, borderWidth: 1 }]}>
      <View style={styles.seccionTitulo}>
        <Ionicons name={icono} size={18} color={colors.primary} />
        <Text style={font.h3}>{titulo}</Text>
      </View>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function Campo({ etiqueta, error, children }: { etiqueta: string; error?: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenido: { padding: spacing.lg, paddingBottom: 140, gap: spacing.md },
  seccion: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, ...shadow },
  seccionTitulo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  etiqueta: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  textarea: { minHeight: 90, textAlignVertical: 'top', marginBottom: spacing.md },
  error: { color: colors.danger, fontSize: 13, marginTop: 6 },
  ayuda: { fontSize: 13, color: colors.textMuted, marginTop: spacing.sm },
  colores: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  forma: {
    width: '23.5%',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  formaTexto: { fontSize: 12, color: colors.textMuted },
  fotoFila: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  foto: { width: 112, height: 112, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  fotoBotones: { flexDirection: 'row', gap: spacing.sm },
  fotoBoton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
  },
  fotoBotonTexto: { color: colors.primary, fontWeight: '700' },
  color: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  colorActivo: { borderWidth: 3, borderColor: colors.white, ...shadow, elevation: 4 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  segmento: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border },
  segmentoOpcion: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.sm },
  segmentoActivo: { backgroundColor: colors.primarySoft },
  segmentoTexto: { fontWeight: '700', color: colors.textMuted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  stepperBtn: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stepperInput: { flex: 1, minWidth: 0, width: 0, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  filaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dias: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  dia: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diaTexto: { fontWeight: '700', color: colors.text },
  hora: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 8,
  },
  horaTexto: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  horaAgregar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pie: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  errorPie: { color: colors.danger, textAlign: 'center', marginBottom: spacing.sm, fontSize: 13 },
});
