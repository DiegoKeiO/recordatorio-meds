// Tema visual de la app: colores, espaciados, radios y tipografía.
export const colors = {
  primary: '#0F766E',
  primaryDark: '#0B5A54',
  primarySoft: '#E0F2EF',
  background: '#F3F6F7',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFB',
  border: '#E3E9EC',
  text: '#0F2A2E',
  textMuted: '#5E7176',
  textSoft: '#93A3A8',
  danger: '#D64545',
  dangerSoft: '#FCE8E8',
  warning: '#C98A0B',
  warningSoft: '#FDF3DC',
  success: '#2E9E6A',
  successSoft: '#E2F5EB',
  white: '#FFFFFF',
};

// Colores para identificar cada medicamento en la lista y el calendario.
export const MED_COLORS = [
  '#0F766E', // verde azulado
  '#2563EB', // azul
  '#7C3AED', // violeta
  '#DB2777', // rosa
  '#EA580C', // naranja
  '#CA8A04', // mostaza
  '#16A34A', // verde
  '#475569', // pizarra
];

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };

export const font = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: colors.text, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '700' as const, color: colors.text },
  h3: { fontSize: 16, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  small: { fontSize: 13, color: colors.textMuted },
  tiny: { fontSize: 11, color: colors.textSoft, fontWeight: '600' as const },
};

export const shadow = {
  shadowColor: '#0F2A2E',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.06,
  shadowRadius: 10,
  elevation: 2,
};

// Color con transparencia a partir de un hex (#RRGGBB).
export function alpha(hex: string, a: number) {
  const n = Math.round(a * 255).toString(16).padStart(2, '0');
  return `${hex}${n}`;
}
