// Acceso a datos con expo-sqlite (base local en el teléfono).
import * as SQLite from 'expo-sqlite';
import type { Medicamento, MedicamentoInput } from '../domain/tipos';

const DB_NAME = 'recordatorio-meds.db';
const VERSION_ACTUAL = 1;

let conexion: Promise<SQLite.SQLiteDatabase> | null = null;

/** Conexión única y migraciones (se ejecutan una sola vez). */
export function getDB(): Promise<SQLite.SQLiteDatabase> {
  if (!conexion) {
    conexion = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      await migrar(db);
      return db;
    })();
  }
  return conexion;
}

async function migrar(db: SQLite.SQLiteDatabase) {
  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = fila?.user_version ?? 0;
  if (version >= VERSION_ACTUAL) return;

  if (version < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS medicamentos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        dosis TEXT NOT NULL DEFAULT '',
        fecha_inicio TEXT NOT NULL,
        duracion_dias INTEGER,
        dias_semana TEXT NOT NULL,
        horarios TEXT NOT NULL,
        notas TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL,
        creado_en TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tomas_registradas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        medicamento_id INTEGER NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
        fecha TEXT NOT NULL,
        hora TEXT NOT NULL,
        registrado_en TEXT NOT NULL,
        UNIQUE (medicamento_id, fecha, hora)
      );
    `);
  }
  // Futuras migraciones: if (version < 2) { ALTER TABLE ... }
  await db.execAsync(`PRAGMA user_version = ${VERSION_ACTUAL}`);
}

type FilaMed = {
  id: number;
  nombre: string;
  dosis: string;
  fecha_inicio: string;
  duracion_dias: number | null;
  dias_semana: string;
  horarios: string;
  notas: string;
  color: string;
  creado_en: string;
};

function aMedicamento(f: FilaMed): Medicamento {
  return {
    id: f.id,
    nombre: f.nombre,
    dosis: f.dosis,
    fechaInicio: f.fecha_inicio,
    duracionDias: f.duracion_dias && f.duracion_dias > 0 ? f.duracion_dias : null,
    diasSemana: f.dias_semana ? f.dias_semana.split(',').map(Number) : [],
    horarios: f.horarios ? f.horarios.split(',') : [],
    notas: f.notas,
    color: f.color,
    creadoEn: f.creado_en,
  };
}

// ---- Eventos simples para que las pantallas se refresquen al cambiar datos ----
type Oyente = () => void;
const oyentes = new Set<Oyente>();
export function suscribirCambios(fn: Oyente) {
  oyentes.add(fn);
  return () => {
    oyentes.delete(fn);
  };
}
function notificarCambio() {
  oyentes.forEach((fn) => fn());
}

// ---- CRUD ----
export async function listarMedicamentos(): Promise<Medicamento[]> {
  const db = await getDB();
  const filas = await db.getAllAsync<FilaMed>('SELECT * FROM medicamentos ORDER BY nombre COLLATE NOCASE');
  return filas.map(aMedicamento);
}

export async function obtenerMedicamento(id: number): Promise<Medicamento | null> {
  const db = await getDB();
  const f = await db.getFirstAsync<FilaMed>('SELECT * FROM medicamentos WHERE id = ?', [id]);
  return f ? aMedicamento(f) : null;
}

export async function crearMedicamento(m: MedicamentoInput): Promise<number> {
  const db = await getDB();
  const r = await db.runAsync(
    `INSERT INTO medicamentos (nombre, dosis, fecha_inicio, duracion_dias, dias_semana, horarios, notas, color, creado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [m.nombre.trim(), m.dosis.trim(), m.fechaInicio, m.duracionDias, m.diasSemana.join(','), m.horarios.join(','), m.notas.trim(), m.color, new Date().toISOString()],
  );
  notificarCambio();
  return r.lastInsertRowId;
}

export async function actualizarMedicamento(id: number, m: MedicamentoInput): Promise<void> {
  const db = await getDB();
  await db.runAsync(
    `UPDATE medicamentos SET nombre = ?, dosis = ?, fecha_inicio = ?, duracion_dias = ?, dias_semana = ?, horarios = ?, notas = ?, color = ?
     WHERE id = ?`,
    [m.nombre.trim(), m.dosis.trim(), m.fechaInicio, m.duracionDias, m.diasSemana.join(','), m.horarios.join(','), m.notas.trim(), m.color, id],
  );
  notificarCambio();
}

export async function eliminarMedicamento(id: number): Promise<void> {
  const db = await getDB();
  await db.runAsync('DELETE FROM tomas_registradas WHERE medicamento_id = ?', [id]);
  await db.runAsync('DELETE FROM medicamentos WHERE id = ?', [id]);
  notificarCambio();
}

// ---- Registro de tomas (cuando el usuario acepta la alarma) ----
export async function registrarToma(medicamentoId: number, fecha: string, hora: string) {
  const db = await getDB();
  await db.runAsync(
    `INSERT OR IGNORE INTO tomas_registradas (medicamento_id, fecha, hora, registrado_en) VALUES (?, ?, ?, ?)`,
    [medicamentoId, fecha, hora, new Date().toISOString()],
  );
  notificarCambio();
}

export async function desmarcarToma(medicamentoId: number, fecha: string, hora: string) {
  const db = await getDB();
  await db.runAsync('DELETE FROM tomas_registradas WHERE medicamento_id = ? AND fecha = ? AND hora = ?', [medicamentoId, fecha, hora]);
  notificarCambio();
}

/** Devuelve un Set con claves "medId|fecha|hora" de tomas registradas en el rango. */
export async function tomasRegistradas(desde: string, hasta: string): Promise<Set<string>> {
  const db = await getDB();
  const filas = await db.getAllAsync<{ medicamento_id: number; fecha: string; hora: string }>(
    'SELECT medicamento_id, fecha, hora FROM tomas_registradas WHERE fecha BETWEEN ? AND ?',
    [desde, hasta],
  );
  return new Set(filas.map((f) => `${f.medicamento_id}|${f.fecha}|${f.hora}`));
}
