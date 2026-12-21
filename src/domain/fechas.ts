// Utilidades de fechas en HORA LOCAL.
// Importante: nunca usar toISOString() para obtener "la fecha de hoy",
// porque devuelve la fecha en UTC (en Lima, después de las 19:00 ya sería "mañana").

export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const DIAS_LETRA = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

const pad = (n: number) => String(n).padStart(2, '0');

/** Date -> "YYYY-MM-DD" (local) */
export function aClave(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" -> Date a las 00:00 local */
export function desdeClave(clave: string): Date {
  const [y, m, d] = clave.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function hoyClave(): string {
  return aClave(new Date());
}

export function sumarDias(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function diferenciaDias(a: Date, b: Date): number {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ua - ub) / 86400000);
}

/** Lunes de la semana que contiene a `d`. */
export function inicioSemana(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = r.getDay(); // 0 = domingo
  const desplazamiento = dow === 0 ? -6 : 1 - dow;
  return sumarDias(r, desplazamiento);
}

/** "HH:MM" -> minutos desde medianoche */
export function hhmmAMinutos(h: string): number {
  const [hh, mm] = h.split(':').map(Number);
  return hh * 60 + mm;
}

export function minutosAHhmm(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** Combina una fecha (clave) y una hora "HH:MM" en un Date local. */
export function fechaHora(clave: string, hhmm: string): Date {
  const d = desdeClave(clave);
  const [hh, mm] = hhmm.split(':').map(Number);
  d.setHours(hh, mm, 0, 0);
  return d;
}

/** "sábado, 19 de diciembre" */
export function formatoLargo(d: Date): string {
  return `${DIAS_LARGOS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** "19 dic 2026" */
export function formatoCorto(d: Date, conAnio = true): string {
  const base = `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
  return conAnio ? `${base} ${d.getFullYear()}` : base;
}

export function capitalizar(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "en 2 h 15 min" / "en 5 min" / "ahora" */
export function tiempoRestante(desde: Date, hasta: Date): string {
  const min = Math.round((hasta.getTime() - desde.getTime()) / 60000);
  if (min <= 0) return 'ahora';
  if (min < 60) return `en ${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  if (h < 24) return r ? `en ${h} h ${r} min` : `en ${h} h`;
  const dd = Math.floor(h / 24);
  return dd === 1 ? 'mañana' : `en ${dd} días`;
}
