// Cálculo del cumplimiento (adherencia) a partir de las tomas programadas
// y las que el usuario registró como tomadas.
import { aClave, desdeClave, sumarDias } from './fechas';
import { claveToma, tomasDelDia } from './horario';
import type { EstadoToma, Medicamento, Toma } from './tipos';

/** Minutos después de la hora programada a partir de los cuales una toma se considera omitida. */
export const MARGEN_OMISION_MIN = 60;

export function estadoDeToma(t: Toma, tomadas: Set<string>, ahora: Date): EstadoToma {
  if (tomadas.has(claveToma(t.medicamento.id, t.fecha, t.hora))) return 'tomada';
  const diff = ahora.getTime() - t.cuando.getTime();
  if (diff < 0) return 'pendiente';
  return diff > MARGEN_OMISION_MIN * 60_000 ? 'omitida' : 'pasada';
}

/**
 * Tomas programadas de un día que cuentan para el historial: se excluyen las anteriores
 * al momento en que se registró el medicamento (si se puso una fecha de inicio pasada).
 */
export function tomasQueCuentan(meds: Medicamento[], dia: Date): Toma[] {
  return tomasDelDia(meds, dia).filter((t) => {
    const creado = Date.parse(t.medicamento.creadoEn);
    return Number.isNaN(creado) || t.cuando.getTime() >= creado - 60_000;
  });
}

export type Resumen = {
  programadas: number;
  tomadas: number;
  omitidas: number;
  /** Tomadas / (tomadas + omitidas), entre 0 y 1. null si aún no hay nada que evaluar. */
  porcentaje: number | null;
};

export function resumir(tomas: Toma[], tomadas: Set<string>, ahora: Date): Resumen {
  let t = 0;
  let o = 0;
  for (const toma of tomas) {
    const e = estadoDeToma(toma, tomadas, ahora);
    if (e === 'tomada') t++;
    else if (e === 'omitida') o++;
  }
  return { programadas: tomas.length, tomadas: t, omitidas: o, porcentaje: t + o ? t / (t + o) : null };
}

export type EstadoDia = 'completo' | 'parcial' | 'omitido' | 'en-curso' | 'sin-tomas' | 'futuro';

export function estadoDelDia(meds: Medicamento[], dia: Date, tomadas: Set<string>, ahora: Date): EstadoDia {
  const tomas = tomasQueCuentan(meds, dia);
  if (!tomas.length) return 'sin-tomas';
  const estados = tomas.map((t) => estadoDeToma(t, tomadas, ahora));
  if (estados.every((e) => e === 'pendiente')) return 'futuro';
  const tomadasN = estados.filter((e) => e === 'tomada').length;
  const omitidasN = estados.filter((e) => e === 'omitida').length;
  if (omitidasN === 0) return estados.some((e) => e === 'pendiente' || e === 'pasada') ? 'en-curso' : 'completo';
  return tomadasN === 0 ? 'omitido' : 'parcial';
}

/** Días seguidos (hasta hoy) sin tomas omitidas. Los días sin tomas no cortan la racha. */
export function racha(meds: Medicamento[], tomadas: Set<string>, hoy: string, ahora: Date, maxDias = 365): number {
  let n = 0;
  const base = desdeClave(hoy);
  const hoyEstado = estadoDelDia(meds, base, tomadas, ahora);
  if (hoyEstado === 'completo') n++;
  else if (hoyEstado === 'parcial' || hoyEstado === 'omitido') return 0;
  const primera = primeraFecha(meds);
  for (let i = 1; i <= maxDias; i++) {
    const dia = sumarDias(base, -i);
    if (!primera || aClave(dia) < primera) break;
    const e = estadoDelDia(meds, dia, tomadas, ahora);
    if (e === 'completo') n++;
    else if (e === 'sin-tomas') continue;
    else break;
  }
  return n;
}

/** Fecha de la primera toma que cuenta (para no recorrer años vacíos). */
export function primeraFecha(meds: Medicamento[]): string | null {
  if (!meds.length) return null;
  return meds
    .map((m) => {
      const c = Date.parse(m.creadoEn);
      const desdeCreacion = Number.isNaN(c) ? m.fechaInicio : aClave(new Date(c));
      return m.fechaInicio > desdeCreacion ? m.fechaInicio : desdeCreacion;
    })
    .sort()[0];
}
