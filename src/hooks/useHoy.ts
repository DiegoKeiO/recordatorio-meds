import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { hoyClave } from '../domain/fechas';

/**
 * Devuelve la fecha de hoy ("YYYY-MM-DD") y se actualiza sola:
 * a la medianoche y cada vez que la app vuelve a primer plano.
 */
export function useHoy(): string {
  const [hoy, setHoy] = useState(hoyClave());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const programarMedianoche = () => {
      const ahora = new Date();
      const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 0, 0, 5);
      timer = setTimeout(() => {
        setHoy(hoyClave());
        programarMedianoche();
      }, manana.getTime() - ahora.getTime());
    };
    programarMedianoche();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setHoy(hoyClave());
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return hoy;
}

/** Reloj que se actualiza cada minuto (para "próxima toma en 15 min"). */
export function useAhora(intervaloMs = 30000): Date {
  const [ahora, setAhora] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), intervaloMs);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setAhora(new Date());
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [intervaloMs]);
  return ahora;
}
