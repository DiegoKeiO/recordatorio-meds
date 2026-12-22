import type { Forma } from './formas';

export type Medicamento = {
  id: number;
  nombre: string;
  /** Texto libre: "1 tableta", "500 mg", "10 ml"... */
  dosis: string;
  /** Fecha de inicio del tratamiento, "YYYY-MM-DD" (hora local). */
  fechaInicio: string;
  /** Duración en días. null = uso continuo (sin fecha de fin). */
  duracionDias: number | null;
  /** Días de la semana en que se toma: 0 = domingo ... 6 = sábado. */
  diasSemana: number[];
  /** Horas del día en formato "HH:MM", ordenadas. */
  horarios: string[];
  notas: string;
  color: string;
  /** Presentación: pastilla, jarabe, gotas... */
  forma: Forma;
  /** Ruta local de la foto de la caja o pastilla (opcional). */
  foto: string | null;
  creadoEn: string;
};

export type MedicamentoInput = Omit<Medicamento, 'id' | 'creadoEn'>;

/** Una toma concreta (medicamento + fecha + hora). */
export type Toma = {
  medicamento: Medicamento;
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:MM
  cuando: Date;
};

/**
 * tomada: registrada por el usuario.
 * pendiente: todavía no llega la hora.
 * pasada: ya pasó la hora hace poco, aún se puede tomar.
 * omitida: pasó más de una hora y no se registró.
 */
export type EstadoToma = 'tomada' | 'pendiente' | 'pasada' | 'omitida';
