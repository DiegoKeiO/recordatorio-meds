// Lógica pura (sin UI ni base de datos) para saber qué toca y cuándo.
import { aClave, desdeClave, diferenciaDias, fechaHora, hhmmAMinutos, minutosAHhmm, sumarDias, DIAS_LETRA } from './fechas';
import type { Medicamento, Toma } from './tipos';

/** Fecha de fin (inclusive) o null si es de uso continuo. */
export function fechaFin(med: Medicamento): Date | null {
  if (!med.duracionDias || med.duracionDias <= 0) return null;
  return sumarDias(desdeClave(med.fechaInicio), med.duracionDias - 1);
}

/** ¿El tratamiento cubre ese día (por vigencia y por día de la semana)? */
export function tocaEnFecha(med: Medicamento, dia: Date): boolean {
  const inicio = desdeClave(med.fechaInicio);
  if (diferenciaDias(dia, inicio) < 0) return false;
  const fin = fechaFin(med);
  if (fin && diferenciaDias(dia, fin) > 0) return false;
  return med.diasSemana.includes(dia.getDay());
}

export function tomasDelDia(meds: Medicamento[], dia: Date): Toma[] {
  const clave = aClave(dia);
  const tomas: Toma[] = [];
  for (const med of meds) {
    if (!tocaEnFecha(med, dia)) continue;
    for (const hora of med.horarios) {
      tomas.push({ medicamento: med, fecha: clave, hora, cuando: fechaHora(clave, hora) });
    }
  }
  return tomas.sort((a, b) => a.cuando.getTime() - b.cuando.getTime());
}

/** Tomas futuras (a partir de `desde`) dentro de los próximos `dias` días. */
export function proximasTomas(meds: Medicamento[], desde: Date, dias: number, limite = Infinity): Toma[] {
  const res: Toma[] = [];
  const base = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  for (let i = 0; i < dias && res.length < limite; i++) {
    for (const t of tomasDelDia(meds, sumarDias(base, i))) {
      if (t.cuando.getTime() > desde.getTime()) res.push(t);
    }
  }
  return res.slice(0, limite);
}

export type EstadoTratamiento = { tipo: 'por-iniciar' | 'activo' | 'finalizado' | 'continuo'; texto: string };

export function estadoTratamiento(med: Medicamento, hoy: Date): EstadoTratamiento {
  const inicio = desdeClave(med.fechaInicio);
  if (diferenciaDias(inicio, hoy) > 0) {
    const n = diferenciaDias(inicio, hoy);
    return { tipo: 'por-iniciar', texto: n === 1 ? 'Empieza mañana' : `Empieza en ${n} días` };
  }
  const fin = fechaFin(med);
  if (!fin) return { tipo: 'continuo', texto: 'Uso continuo' };
  const restantes = diferenciaDias(fin, hoy);
  if (restantes < 0) return { tipo: 'finalizado', texto: 'Finalizado' };
  if (restantes === 0) return { tipo: 'activo', texto: 'Último día' };
  return { tipo: 'activo', texto: `Quedan ${restantes + 1} días` };
}

/** Progreso del tratamiento entre 0 y 1 (null si es continuo). */
export function progreso(med: Medicamento, hoy: Date): number | null {
  if (!med.duracionDias) return null;
  const transcurridos = diferenciaDias(hoy, desdeClave(med.fechaInicio)) + 1;
  return Math.max(0, Math.min(1, transcurridos / med.duracionDias));
}

/** "L M X J V" o "Todos los días" o "Lun a Vie" */
export function resumenDias(dias: number[]): string {
  const s = [...dias].sort();
  if (s.length === 7) return 'Todos los días';
  if (s.length === 5 && [1, 2, 3, 4, 5].every((d) => s.includes(d))) return 'Lunes a viernes';
  if (s.length === 2 && s.includes(0) && s.includes(6)) return 'Fines de semana';
  // Orden lunes→domingo
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => s.includes(d)).map((d) => DIAS_LETRA[d]).join(' · ');
}

/**
 * Genera horarios repartidos en 24 h a partir de una hora inicial.
 * Ej.: inicio 06:00 cada 8 h -> 06:00, 14:00, 22:00 (cruza correctamente la medianoche).
 */
export function generarHorarios(inicio: string, cadaHoras: number): string[] {
  if (cadaHoras <= 0 || cadaHoras > 24) return [inicio];
  const veces = Math.max(1, Math.floor(24 / cadaHoras));
  const base = hhmmAMinutos(inicio);
  const lista = Array.from({ length: veces }, (_, i) => minutosAHhmm(base + i * cadaHoras * 60));
  return ordenarHorarios(lista);
}

export function ordenarHorarios(h: string[]): string[] {
  return Array.from(new Set(h)).sort((a, b) => hhmmAMinutos(a) - hhmmAMinutos(b));
}

export function claveToma(medId: number, fecha: string, hora: string) {
  return `${medId}|${fecha}|${hora}`;
}
