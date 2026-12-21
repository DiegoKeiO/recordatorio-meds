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

export type EstadoToma = 'tomada' | 'pendiente' | 'pasada';
