// Tipos y utilidades compartidas por las implementaciones Android e iOS.
import { tomasRegistradas } from '../data/db';
import { aClave, sumarDias } from '../domain/fechas';
import { claveToma, proximasTomas } from '../domain/horario';
import type { Medicamento, Toma } from '../domain/tipos';

export type DatosAlarma = {
  /** Todos los medicamentos que tocan a esa hora (una sola alarma para todos). */
  medicamentoIds: number[];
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

/** Tomas que coinciden en fecha y hora: suenan juntas en una sola alarma. */
export type GrupoTomas = {
  fecha: string;
  hora: string;
  cuando: Date;
  medicamentos: Medicamento[];
};

export function tituloAlarma(hora: string, cantidad = 1) {
  return cantidad > 1 ? `💊 ${cantidad} medicamentos · ${hora}` : `💊 Hora de tu medicamento · ${hora}`;
}

export function lineaMedicamento(m: Pick<Medicamento, 'nombre' | 'dosis'>) {
  return [m.nombre, m.dosis].filter(Boolean).join(' — ');
}

export function cuerpoAlarma(meds: Pick<Medicamento, 'nombre' | 'dosis' | 'notas'>[]) {
  if (meds.length === 1) {
    const m = meds[0];
    return lineaMedicamento(m) + (m.notas ? `\n${m.notas}` : '');
  }
  return meds.map((m) => `• ${lineaMedicamento(m)}${m.notas ? ` (${m.notas})` : ''}`).join('\n');
}

/** Agrupa tomas por fecha y hora, en orden cronológico. */
export function agrupar(tomas: Toma[]): GrupoTomas[] {
  const mapa = new Map<string, GrupoTomas>();
  for (const t of tomas) {
    const k = `${t.fecha}|${t.hora}`;
    const g = mapa.get(k) ?? { fecha: t.fecha, hora: t.hora, cuando: t.cuando, medicamentos: [] };
    g.medicamentos.push(t.medicamento);
    mapa.set(k, g);
  }
  return [...mapa.values()].sort((a, b) => a.cuando.getTime() - b.cuando.getTime());
}

/** Próximas alarmas a programar (agrupadas), sin las tomas que el usuario ya marcó como tomadas. */
export async function gruposAProgramar(meds: Medicamento[], dias: number, limite: number): Promise<GrupoTomas[]> {
  const ahora = new Date();
  const tomas = proximasTomas(meds, ahora, dias);
  const hechas = await tomasRegistradas(aClave(ahora), aClave(sumarDias(ahora, dias)));
  const pendientes = tomas.filter((t) => !hechas.has(claveToma(t.medicamento.id, t.fecha, t.hora)));
  return agrupar(pendientes).slice(0, limite);
}

/** Convierte el campo `data` de una notificación en DatosAlarma. */
export function leerDatos(data: Record<string, unknown> | undefined, notifId?: string): DatosAlarma | null {
  if (!data) return null;
  const prueba = data.prueba === true || data.prueba === '1';
  const crudo = data.medicamentoIds ?? data.medicamentoId ?? '';
  const ids = (Array.isArray(crudo) ? crudo : String(crudo).split(','))
    .map(Number)
    .filter((n) => n > 0);
  if (!prueba && (!ids.length || !data.fecha || !data.hora)) return null;
  return { medicamentoIds: ids, fecha: String(data.fecha ?? ''), hora: String(data.hora ?? ''), prueba, notifId };
}
