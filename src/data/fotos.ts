// Fotos de los medicamentos: se copian a la carpeta privada de la app para que no
// se pierdan si el usuario borra la imagen de su galería o se limpia la caché.
import { Directory, File, Paths } from 'expo-file-system';

const carpeta = () => new Directory(Paths.document, 'fotos');

/** Copia la imagen elegida a la carpeta de la app y devuelve su nueva ruta. */
export function guardarFoto(uri: string): string {
  const dir = carpeta();
  if (uri.startsWith(dir.uri)) return uri; // ya está guardada
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase() || 'jpg';
  const destino = new File(dir, `med-${Date.now()}.${ext}`);
  new File(uri).copy(destino);
  return destino.uri;
}

export function borrarFoto(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists && uri.startsWith(carpeta().uri)) f.delete();
  } catch (e) {
    console.warn('No se pudo borrar la foto', e);
  }
}
