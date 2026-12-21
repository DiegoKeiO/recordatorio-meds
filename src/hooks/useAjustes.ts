import { useCallback, useEffect, useState } from 'react';
import { guardarAjustes, leerAjustes, suscribirAjustes } from '../data/db';
import { AJUSTES_POR_DEFECTO, type Ajustes } from '../domain/ajustes';

export function useAjustes() {
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_POR_DEFECTO);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    const cargar = () =>
      leerAjustes().then((a) => {
        setAjustes(a);
        setCargado(true);
      });
    cargar();
    return suscribirAjustes(cargar);
  }, []);

  const guardar = useCallback((cambios: Partial<Ajustes>) => guardarAjustes(cambios), []);

  return { ajustes, cargado, guardar };
}
