export type Tono = 'alarma' | 'alarma_clasica' | 'alarma_suave' | 'alarma_intensa';

export type Ajustes = {
  tono: Tono;
  /** Cuánto suena la alarma antes de detenerse sola, en segundos. */
  duracionSeg: number;
  /** Minutos que se pospone la alarma. */
  posponerMin: number;
  vibracion: boolean;
  /** Ids de avisos de permisos que el usuario descartó en Inicio. */
  avisosDescartados: string[];
};

export const AJUSTES_POR_DEFECTO: Ajustes = {
  tono: 'alarma',
  duracionSeg: 60,
  posponerMin: 10,
  vibracion: true,
  avisosDescartados: [],
};

export const TONOS: { id: Tono; nombre: string; descripcion: string }[] = [
  { id: 'alarma', nombre: 'Campanitas', descripcion: 'Tres notas ascendentes' },
  { id: 'alarma_clasica', nombre: 'Clásica', descripcion: 'Bip-bip de despertador' },
  { id: 'alarma_suave', nombre: 'Suave', descripcion: 'Melodía de marimba' },
  { id: 'alarma_intensa', nombre: 'Intensa', descripcion: 'Sirena, la más fuerte' },
];

export const DURACIONES_SEG = [30, 60, 120, 300];
export const POSPONER_OPCIONES = [5, 10, 15, 30];

export function textoDuracion(seg: number) {
  return seg < 60 ? `${seg} s` : `${seg / 60} min`;
}
