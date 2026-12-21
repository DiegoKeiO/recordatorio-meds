// Tipos y utilidades compartidas por las implementaciones Android e iOS.
import { tomasRegistradas } from '../data/db';
import { aClave, sumarDias } from '../domain/fechas';
import { claveToma, proximasTomas } from '../domain/horario';
import type { Medicamento, Toma } from '../domain/tipos';

export type DatosAlarma = {
  medicamentoId: number;
  fecha: string;
  hora: string;
  prueba?: boolean;
  /** Id de la notificación que está sonando (Android), para poder detenerla. */
  notifId?: string;
};

export type ProblemaPermiso = {
  id: string;
  titulo: string;
  texto: string;
  corregir: () => Promise<void>;
};

export const ALARMA_DURACION_MS = 60_000;
export const POSPONER_MIN = 10;

export function tituloAlarma(hora: string) {
  return `💊 Hora de tu medicamento · ${hora}`;
}

export function cuerpoAlarma(m: Pick<Medicamento, 'nombre' | 'dosis' | 'notas'>) {
  return [m.nombre, m.dosis].filter(Boolean).join(' — ') + (m.notas ? `\n${m.notas}` : '');
}

/** Próximas tomas a programar, sin las que el usuario ya marcó como tomadas. */
export async function tomasAProgramar(meds: Medicamento[], dias: number, limite: number): Promise<Toma[]> {
  const ahora = new Date();
  const tomas = proximasTomas(meds, ahora, dias, limite + 20);
  const hechas = await tomasRegistradas(aClave(ahora), aClave(sumarDias(ahora, dias)));
  return tomas.filter((t) => !hechas.has(claveToma(t.medicamento.id, t.fecha, t.hora))).slice(0, limite);
}

/** Convierte el campo `data` de una notificación (valores string) en DatosAlarma. */
export function leerDatos(data: Record<string, unknown> | undefined, notifId?: string): DatosAlarma | null {
  if (!data) return null;
  const prueba = data.prueba === true || data.prueba === '1';
  const id = Number(data.medicamentoId);
  if (!prueba && (!id || !data.fecha || !data.hora)) return null;
  return {
    medicamentoId: id || 0,
    fecha: String(data.fecha ?? ''),
    hora: String(data.hora ?? ''),
    prueba,
    notifId,
  };
}
